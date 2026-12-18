import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  AlarmItem,
  AlarmRepeatType,
  AlarmSyncState,
  AuthSession,
  ReminderItem,
} from '../types';
import { getAirGapState } from './airgap';
import { formatLocalDateTimeInput } from './core';
import { dbPut, dbDelete } from './db';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { parseLocalDateTimeMs } from './notifications';

export const ALARMS_LOCAL_BACKUP_KEY = 'vico_alarms_backup_v1';
export const ALARMS_PENDING_QUEUE_KEY = 'vico_alarms_pending_v1';

export interface AlarmLocalBackupPayload {
  alarms: AlarmItem[];
  reminders: ReminderItem[];
  updatedAt: number;
}

export interface PendingAlarmSyncOp {
  id: string;
  kind: 'alarm' | 'reminder';
  op: 'upsert' | 'delete';
  updatedAt: number;
  item?: AlarmItem | ReminderItem;
}

export interface ParsedCloudAlarmEntry {
  docId: string;
  kind: 'alarm' | 'reminder';
  updatedAt: number;
  item: AlarmItem | ReminderItem;
}

export interface AlarmEdgeValidationResult {
  allowed: boolean;
  state: AlarmSyncState;
  reason: 'ok' | 'airgap' | 'guest' | 'unauthenticated' | 'offline' | 'unverified';
}

export function normalizeCustomDays(days?: number[]): number[] {
  if (!Array.isArray(days)) return [];
  const valid = new Set<number>();
  for (const d of days) {
    if (typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6) {
      valid.add(d);
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

export function toSafeAlarmDocId(rawId: string): string {
  const clean = rawId.replace(/[^a-zA-Z0-9_-]/g, '_');
  if (clean.length >= 1 && clean.length <= 128) return clean;
  if (!clean) return 'alarm_default';
  let hash = 2166136261;
  for (let i = 0; i < rawId.length; i++) {
    hash ^= rawId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = `_${(hash >>> 0).toString(36)}`;
  return clean.slice(0, 128 - suffix.length) + suffix;
}

export function getAlarmUpdatedAt(item: { updatedAt?: number; createdAt?: number } | undefined | null): number {
  if (!item) return 0;
  if (typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) && item.updatedAt > 0) {
    return item.updatedAt;
  }
  if (typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) && item.createdAt > 0) {
    return item.createdAt;
  }
  return 0;
}

export function isDateMatchingRecurrence(
  date: Date,
  baseDateTime: string,
  repeat: AlarmRepeatType,
  customDays?: number[]
): boolean {
  const dow = date.getDay(); // 0=Sun .. 6=Sat
  if (repeat === 'daily') return true;
  if (repeat === 'weekdays') return dow >= 1 && dow <= 5;
  if (repeat === 'weekly') {
    const baseMs = parseLocalDateTimeMs(baseDateTime);
    if (!baseMs) return false;
    return new Date(baseMs).getDay() === dow;
  }
  if (repeat === 'custom') {
    const days = normalizeCustomDays(customDays);
    if (days.length > 0) return days.includes(dow);
    const baseMs = parseLocalDateTimeMs(baseDateTime);
    return baseMs ? new Date(baseMs).getDay() === dow : false;
  }
  // 'once'
  const [baseDate] = (baseDateTime || '').split('T');
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return baseDate === `${y}-${m}-${d}`;
}

export function getNextTriggerMs(
  item: Pick<AlarmItem, 'dateTime' | 'repeat' | 'customDays' | 'snoozedUntil'>,
  nowMs = Date.now()
): number | null {
  if (typeof item.snoozedUntil === 'number' && item.snoozedUntil > nowMs) {
    return item.snoozedUntil;
  }
  const baseMs = parseLocalDateTimeMs(item.dateTime);
  if (!baseMs) return null;
  if (item.repeat === 'once') {
    return baseMs;
  }
  if (baseMs > nowMs) return baseMs;

  const baseDate = new Date(baseMs);
  const hh = baseDate.getHours();
  const mm = baseDate.getMinutes();

  for (let offset = 0; offset <= 14; offset++) {
    const ref = new Date(nowMs);
    const candidate = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + offset, hh, mm, 0, 0);
    if (candidate.getTime() <= nowMs) continue;
    if (isDateMatchingRecurrence(candidate, item.dateTime, item.repeat, item.customDays)) {
      return candidate.getTime();
    }
  }
  return baseMs;
}

export function computeNextOccurrenceIso(
  dateTime: string,
  repeat: AlarmRepeatType,
  customDays?: number[],
  afterMs = Date.now()
): string {
  const nextMs = getNextTriggerMs({ dateTime, repeat, customDays }, afterMs);
  if (!nextMs) return dateTime;
  return formatLocalDateTimeInput(new Date(nextMs));
}

export function matchesAlarmScheduleNow(
  alarm: AlarmItem,
  now: Date,
  wakeGraceMs = 5 * 60 * 1000
): boolean {
  if (!alarm.enabled) return false;
  const nowMs = now.getTime();
  const nowKey = formatLocalDateTimeInput(now);

  if (alarm.snoozedUntil && nowMs >= alarm.snoozedUntil) {
    return true;
  }

  if (alarm.lastTriggeredKey === nowKey) {
    return false;
  }

  const [, alarmTime] = (alarm.dateTime || '').split('T');
  const [, nowTime] = nowKey.split('T');

  if (alarm.repeat === 'once') {
    if (alarm.dateTime === nowKey) return true;
    const targetMs = parseLocalDateTimeMs(alarm.dateTime);
    return Boolean(
      targetMs &&
        nowMs >= targetMs &&
        nowMs - targetMs <= wakeGraceMs &&
        !alarm.lastTriggeredKey
    );
  }

  if (!alarmTime || !nowTime) return false;
  if (alarmTime !== nowTime) return false;
  return isDateMatchingRecurrence(now, alarm.dateTime, alarm.repeat, alarm.customDays);
}

export function matchesReminderScheduleNow(
  rem: ReminderItem,
  now: Date,
  wakeGraceMs = 5 * 60 * 1000
): boolean {
  if (rem.completed) return false;
  const nowMs = now.getTime();
  const nowKey = formatLocalDateTimeInput(now);

  if (rem.snoozedUntil && nowMs >= rem.snoozedUntil) {
    return true;
  }

  if (rem.repeat && rem.repeat !== 'once') {
    const [, remTime] = (rem.dateTime || '').split('T');
    const [, nowTime] = nowKey.split('T');
    if (remTime === nowTime && isDateMatchingRecurrence(now, rem.dateTime, rem.repeat, rem.customDays)) {
      return !rem.triggered || Math.floor((rem.updatedAt || 0) / 60_000) !== Math.floor(nowMs / 60_000);
    }
    return false;
  }

  if (rem.dateTime === nowKey && !rem.triggered) return true;
  const targetMs = parseLocalDateTimeMs(rem.dateTime);
  return Boolean(targetMs && nowMs >= targetMs && nowMs - targetMs <= wakeGraceMs && !rem.triggered);
}

export function applySnoozeToAlarm(
  alarm: AlarmItem,
  minutes: 5 | 10 | 15,
  nowMs = Date.now()
): AlarmItem {
  const until = nowMs + minutes * 60_000;
  return {
    ...alarm,
    enabled: true,
    snoozedUntil: until,
    dateTime: alarm.repeat === 'once' ? formatLocalDateTimeInput(new Date(until)) : alarm.dateTime,
    lastTriggeredKey: undefined,
    updatedAt: nowMs,
  };
}

export function applySnoozeToReminder(
  rem: ReminderItem,
  minutes: 5 | 10 | 15,
  nowMs = Date.now()
): ReminderItem {
  const until = nowMs + minutes * 60_000;
  return {
    ...rem,
    completed: false,
    triggered: false,
    snoozedUntil: until,
    dateTime: !rem.repeat || rem.repeat === 'once' ? formatLocalDateTimeInput(new Date(until)) : rem.dateTime,
    updatedAt: nowMs,
  };
}

export function formatSnoozedTime(snoozedUntil: number): string {
  const dt = formatLocalDateTimeInput(new Date(snoozedUntil));
  return dt.split('T')[1] || dt;
}

export function loadAlarmsLocalBackup(): AlarmLocalBackupPayload {
  if (typeof localStorage === 'undefined') {
    return { alarms: [], reminders: [], updatedAt: 0 };
  }
  try {
    const raw = localStorage.getItem(ALARMS_LOCAL_BACKUP_KEY);
    if (!raw) return { alarms: [], reminders: [], updatedAt: 0 };
    const parsed = JSON.parse(raw) as Partial<AlarmLocalBackupPayload>;
    return {
      alarms: Array.isArray(parsed.alarms) ? parsed.alarms : [],
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return { alarms: [], reminders: [], updatedAt: 0 };
  }
}

export function saveAlarmsLocalBackup(alarms: AlarmItem[], reminders: ReminderItem[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const stripAtts = <T extends { attachments?: unknown }>(item: T): T => {
      if (!item.attachments) return item;
      const { attachments: _omitted, ...rest } = item;
      return rest as T;
    };
    const payload: AlarmLocalBackupPayload = {
      alarms: alarms.map(stripAtts),
      reminders: reminders.map(stripAtts),
      updatedAt: Date.now(),
    };
    localStorage.setItem(ALARMS_LOCAL_BACKUP_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors in restricted environments
  }
}

export function loadPendingAlarmOps(): PendingAlarmSyncOp[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ALARMS_PENDING_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingAlarmSyncOp[]) : [];
  } catch {
    return [];
  }
}

function savePendingAlarmOps(ops: PendingAlarmSyncOp[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (ops.length === 0) {
      localStorage.removeItem(ALARMS_PENDING_QUEUE_KEY);
    } else {
      localStorage.setItem(ALARMS_PENDING_QUEUE_KEY, JSON.stringify(ops.slice(-100)));
    }
  } catch {
    // ignore storage errors
  }
}

export function enqueuePendingAlarmOp(op: PendingAlarmSyncOp): void {
  let cleanOp = op;
  if (op.item && 'attachments' in op.item && op.item.attachments) {
    const { attachments: _omitted, ...rest } = op.item;
    cleanOp = { ...op, item: rest as AlarmItem | ReminderItem };
  }
  const current = loadPendingAlarmOps().filter((entry) => !(entry.id === cleanOp.id && entry.kind === cleanOp.kind));
  current.push(cleanOp);
  savePendingAlarmOps(current);
}

export function removePendingAlarmOp(id: string, kind: 'alarm' | 'reminder'): void {
  const next = loadPendingAlarmOps().filter((entry) => !(entry.id === id && entry.kind === kind));
  savePendingAlarmOps(next);
}

export function reconcileLocalAlarmSources(
  idbAlarms: AlarmItem[],
  idbReminders: ReminderItem[]
): { alarms: AlarmItem[]; reminders: ReminderItem[]; changedFromBackup: boolean } {
  const backup = loadAlarmsLocalBackup();
  const pendingDeletes = new Set(
    loadPendingAlarmOps()
      .filter((o) => o.op === 'delete')
      .map((o) => `${o.kind}:${o.id}`)
  );

  let changedFromBackup = false;
  const alarmMap = new Map<string, AlarmItem>();
  for (const a of idbAlarms) {
    if (a?.id && !pendingDeletes.has(`alarm:${a.id}`)) alarmMap.set(a.id, a);
  }
  for (const b of backup.alarms) {
    if (!b?.id || pendingDeletes.has(`alarm:${b.id}`)) continue;
    const existing = alarmMap.get(b.id);
    if (!existing || getAlarmUpdatedAt(b) > getAlarmUpdatedAt(existing)) {
      alarmMap.set(b.id, {
        ...b,
        ...(existing?.attachments && !b.attachments ? { attachments: existing.attachments } : {}),
      });
      changedFromBackup = true;
    }
  }

  const reminderMap = new Map<string, ReminderItem>();
  for (const r of idbReminders) {
    if (r?.id && !pendingDeletes.has(`reminder:${r.id}`)) reminderMap.set(r.id, r);
  }
  for (const b of backup.reminders) {
    if (!b?.id || pendingDeletes.has(`reminder:${b.id}`)) continue;
    const existing = reminderMap.get(b.id);
    if (!existing || getAlarmUpdatedAt(b) > getAlarmUpdatedAt(existing)) {
      reminderMap.set(b.id, {
        ...b,
        ...(existing?.attachments && !b.attachments ? { attachments: existing.attachments } : {}),
      });
      changedFromBackup = true;
    }
  }

  return {
    alarms: Array.from(alarmMap.values()).sort((a, b) => getAlarmUpdatedAt(b) - getAlarmUpdatedAt(a)),
    reminders: Array.from(reminderMap.values()).sort((a, b) => getAlarmUpdatedAt(b) - getAlarmUpdatedAt(a)),
    changedFromBackup,
  };
}

export function evaluateAlarmCloudEligibility(params: {
  uid?: string | null;
  authMode: AuthSession['mode'];
  airGap: boolean;
  online?: boolean;
  currentUser?: { uid: string; emailVerified?: boolean } | null;
}): AlarmEdgeValidationResult {
  if (params.airGap || getAirGapState().enabled) {
    return { allowed: false, state: 'airgap', reason: 'airgap' };
  }
  if (params.authMode !== 'google') {
    return { allowed: false, state: 'guest', reason: 'guest' };
  }
  const resolvedOnline =
    typeof params.online === 'boolean'
      ? params.online
      : typeof navigator !== 'undefined'
        ? navigator.onLine
        : true;
  if (!resolvedOnline) {
    return { allowed: false, state: 'offline', reason: 'offline' };
  }
  const currentUser = params.currentUser !== undefined ? params.currentUser : auth.currentUser;
  if (!params.uid || !currentUser || currentUser.uid !== params.uid) {
    return { allowed: false, state: 'unauthenticated', reason: 'unauthenticated' };
  }
  if (currentUser.emailVerified === false) {
    return { allowed: false, state: 'unauthenticated', reason: 'unverified' };
  }
  return { allowed: true, state: 'synced', reason: 'ok' };
}

export function resolveAlarmsByUpdatedAt(params: {
  localAlarms: AlarmItem[];
  localReminders: ReminderItem[];
  remoteEntries: ParsedCloudAlarmEntry[];
  pendingOps?: PendingAlarmSyncOp[];
  isFullSnapshot?: boolean;
}): {
  alarms: AlarmItem[];
  reminders: ReminderItem[];
  alarmsToPush: AlarmItem[];
  remindersToPush: ReminderItem[];
  changedLocal: boolean;
} {
  const pendingMap = new Map<string, PendingAlarmSyncOp>();
  for (const op of params.pendingOps || []) {
    pendingMap.set(`${op.kind}:${op.id}`, op);
  }

  const alarmMap = new Map<string, AlarmItem>();
  for (const a of params.localAlarms) {
    alarmMap.set(a.id, a);
  }
  const reminderMap = new Map<string, ReminderItem>();
  for (const r of params.localReminders) {
    reminderMap.set(r.id, r);
  }

  const seenRemoteKeys = new Set<string>();
  const alarmsToPush: AlarmItem[] = [];
  const remindersToPush: ReminderItem[] = [];
  let changedLocal = false;

  for (const remote of params.remoteEntries) {
    const key = `${remote.kind}:${remote.item.id}`;
    seenRemoteKeys.add(key);

    const pending = pendingMap.get(key);
    if (pending && pending.op === 'delete' && pending.updatedAt >= remote.updatedAt) {
      continue;
    }

    if (remote.kind === 'alarm') {
      const remoteAlarm = remote.item as AlarmItem;
      const localAlarm = alarmMap.get(remoteAlarm.id);
      const localTs = getAlarmUpdatedAt(localAlarm);
      if (!localAlarm || remote.updatedAt > localTs) {
        alarmMap.set(remoteAlarm.id, {
          ...remoteAlarm,
          ...(localAlarm?.emoji ? { emoji: localAlarm.emoji } : {}),
          ...(localAlarm?.attachments?.length && !remoteAlarm.attachments?.length
            ? { attachments: localAlarm.attachments }
            : {}),
        });
        changedLocal = true;
      } else if (localTs > remote.updatedAt) {
        alarmsToPush.push(localAlarm);
      }
    } else {
      const remoteRem = remote.item as ReminderItem;
      const localRem = reminderMap.get(remoteRem.id);
      const localTs = getAlarmUpdatedAt(localRem);
      if (!localRem || remote.updatedAt > localTs) {
        reminderMap.set(remoteRem.id, {
          ...remoteRem,
          ...(localRem?.emoji ? { emoji: localRem.emoji } : {}),
          ...(localRem?.attachments?.length && !remoteRem.attachments?.length
            ? { attachments: localRem.attachments }
            : {}),
        });
        changedLocal = true;
      } else if (localTs > remote.updatedAt) {
        remindersToPush.push(localRem);
      }
    }
  }

  if (params.isFullSnapshot) {
    for (const a of params.localAlarms) {
      if (!seenRemoteKeys.has(`alarm:${a.id}`)) {
        alarmsToPush.push(a);
      }
    }
    for (const r of params.localReminders) {
      if (!seenRemoteKeys.has(`reminder:${r.id}`)) {
        remindersToPush.push(r);
      }
    }
  }

  return {
    alarms: Array.from(alarmMap.values()).sort((a, b) => getAlarmUpdatedAt(b) - getAlarmUpdatedAt(a)),
    reminders: Array.from(reminderMap.values()).sort((a, b) => getAlarmUpdatedAt(b) - getAlarmUpdatedAt(a)),
    alarmsToPush,
    remindersToPush,
    changedLocal,
  };
}

function buildCloudAlarmFields(
  uid: string,
  kind: 'alarm' | 'reminder',
  raw: AlarmItem | ReminderItem
) {
  const safeId = toSafeAlarmDocId(raw.id);
  const createdAtMs = typeof raw.createdAt === 'number' && raw.createdAt > 0 ? raw.createdAt : Date.now();
  const updatedAtMs = getAlarmUpdatedAt(raw) || Date.now();

  if (kind === 'alarm') {
    const a = raw as AlarmItem;
    const repeat: AlarmRepeatType =
      a.repeat === 'daily' ||
      a.repeat === 'weekdays' ||
      a.repeat === 'weekly' ||
      a.repeat === 'custom'
        ? a.repeat
        : 'once';
    const customDays = repeat === 'custom' ? normalizeCustomDays(a.customDays) : undefined;
    return {
      safeId,
      base: {
        ownerId: uid,
        id: safeId,
        kind: 'alarm' as const,
        title: (a.title || 'Alarm').slice(0, 200),
        description: (a.description || '').slice(0, 1000),
        dateTime: (a.dateTime || formatLocalDateTimeInput(new Date())).slice(0, 32),
        toneId: (a.toneId || 'crystal_chime').slice(0, 64),
        enabled: Boolean(a.enabled),
        completed: false,
        triggered: false,
        repeat,
        customDays,
        lastTriggeredKey: a.lastTriggeredKey ? a.lastTriggeredKey.slice(0, 32) : undefined,
        snoozedUntil:
          typeof a.snoozedUntil === 'number' && Number.isFinite(a.snoozedUntil) && a.snoozedUntil >= 0
            ? a.snoozedUntil
            : undefined,
        clientCreatedAt: createdAtMs,
        clientUpdatedAt: updatedAtMs,
      },
    };
  }

  const r = raw as ReminderItem;
  const repeat: AlarmRepeatType =
    r.repeat === 'daily' ||
    r.repeat === 'weekdays' ||
    r.repeat === 'weekly' ||
    r.repeat === 'custom'
      ? r.repeat
      : 'once';
  const customDays = repeat === 'custom' ? normalizeCustomDays(r.customDays) : undefined;
  return {
    safeId,
    base: {
      ownerId: uid,
      id: safeId,
      kind: 'reminder' as const,
      title: (r.title || 'Reminder').slice(0, 200),
      description: (r.description || '').slice(0, 1000),
      dateTime: (r.dateTime || formatLocalDateTimeInput(new Date())).slice(0, 32),
      toneId: (r.toneId || 'crystal_chime').slice(0, 64),
      enabled: !r.completed,
      completed: Boolean(r.completed),
      triggered: Boolean(r.triggered),
      repeat,
      customDays,
      lastTriggeredKey: undefined,
      snoozedUntil:
        typeof r.snoozedUntil === 'number' && Number.isFinite(r.snoozedUntil) && r.snoozedUntil >= 0
          ? r.snoozedUntil
          : undefined,
      clientCreatedAt: createdAtMs,
      clientUpdatedAt: updatedAtMs,
    },
  };
}

export function cloudDocToLocalEntry(
  docId: string,
  data: Record<string, unknown>
): ParsedCloudAlarmEntry | null {
  if (!data || typeof data.title !== 'string' || typeof data.dateTime !== 'string') {
    return null;
  }
  const kind: 'alarm' | 'reminder' = data.kind === 'reminder' ? 'reminder' : 'alarm';
  const id = typeof data.id === 'string' && data.id ? data.id : docId;
  const serverUpdatedMs =
    typeof (data.updatedAt as { toMillis?: () => number } | undefined)?.toMillis === 'function'
      ? (data.updatedAt as { toMillis: () => number }).toMillis()
      : 0;
  const updatedAt =
    typeof data.clientUpdatedAt === 'number' && data.clientUpdatedAt > 0
      ? data.clientUpdatedAt
      : serverUpdatedMs || Date.now();
  const createdAt =
    typeof data.clientCreatedAt === 'number' && data.clientCreatedAt > 0
      ? data.clientCreatedAt
      : updatedAt;

  const repeat: AlarmRepeatType =
    data.repeat === 'daily' ||
    data.repeat === 'weekdays' ||
    data.repeat === 'weekly' ||
    data.repeat === 'custom'
      ? data.repeat
      : 'once';
  const customDays = Array.isArray(data.customDays) ? normalizeCustomDays(data.customDays as number[]) : undefined;
  const snoozedUntil =
    typeof data.snoozedUntil === 'number' && Number.isFinite(data.snoozedUntil)
      ? data.snoozedUntil
      : undefined;

  if (kind === 'reminder') {
    const rem: ReminderItem = {
      id,
      title: String(data.title),
      description: String(data.description || ''),
      dateTime: String(data.dateTime),
      toneId: String(data.toneId || 'crystal_chime'),
      completed: Boolean(data.completed),
      triggered: Boolean(data.triggered),
      repeat,
      ...(customDays && customDays.length > 0 ? { customDays } : {}),
      ...(snoozedUntil !== undefined ? { snoozedUntil } : {}),
      createdAt,
      updatedAt,
    };
    return { docId, kind: 'reminder', updatedAt, item: rem };
  }

  const alarm: AlarmItem = {
    id,
    title: String(data.title),
    description: String(data.description || ''),
    dateTime: String(data.dateTime),
    toneId: String(data.toneId || 'crystal_chime'),
    enabled: data.enabled !== false,
    repeat,
    ...(customDays && customDays.length > 0 ? { customDays } : {}),
    ...(typeof data.lastTriggeredKey === 'string' && data.lastTriggeredKey
      ? { lastTriggeredKey: data.lastTriggeredKey }
      : {}),
    ...(snoozedUntil !== undefined ? { snoozedUntil } : {}),
    createdAt,
    updatedAt,
  };
  return { docId, kind: 'alarm', updatedAt, item: alarm };
}

export async function upsertUserAlarmCloud(
  uid: string,
  kind: 'alarm' | 'reminder',
  item: AlarmItem | ReminderItem
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const { safeId, base } = buildCloudAlarmFields(uid, kind, item);
  const path = `users/${uid}/alarms/${safeId}`;
  const ref = doc(db, 'users', uid, 'alarms', safeId);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const createPayload: Record<string, unknown> = {
        ownerId: base.ownerId,
        id: base.id,
        kind: base.kind,
        title: base.title,
        description: base.description,
        dateTime: base.dateTime,
        toneId: base.toneId,
        enabled: base.enabled,
        completed: base.completed,
        triggered: base.triggered,
        repeat: base.repeat,
        clientCreatedAt: base.clientCreatedAt,
        clientUpdatedAt: base.clientUpdatedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (base.customDays && base.customDays.length > 0) createPayload.customDays = base.customDays;
      if (base.lastTriggeredKey) createPayload.lastTriggeredKey = base.lastTriggeredKey;
      if (base.snoozedUntil !== undefined) createPayload.snoozedUntil = base.snoozedUntil;
      await setDoc(ref, createPayload);
    } else {
      const updatePayload: Record<string, unknown> = {
        title: base.title,
        description: base.description,
        dateTime: base.dateTime,
        toneId: base.toneId,
        enabled: base.enabled,
        completed: base.completed,
        triggered: base.triggered,
        repeat: base.repeat,
        customDays: base.customDays && base.customDays.length > 0 ? base.customDays : deleteField(),
        lastTriggeredKey: base.lastTriggeredKey ? base.lastTriggeredKey : deleteField(),
        snoozedUntil: base.snoozedUntil !== undefined ? base.snoozedUntil : deleteField(),
        clientUpdatedAt: base.clientUpdatedAt,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(ref, updatePayload);
    }
    removePendingAlarmOp(item.id, kind);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserAlarmCloud(
  uid: string,
  kind: 'alarm' | 'reminder',
  rawId: string
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeId = toSafeAlarmDocId(rawId);
  const path = `users/${uid}/alarms/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'alarms', safeId));
    removePendingAlarmOp(rawId, kind);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function pullUserAlarmsCloud(uid: string): Promise<ParsedCloudAlarmEntry[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  const path = `users/${uid}/alarms`;
  try {
    const q = query(
      collection(db, 'users', uid, 'alarms'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    const entries: ParsedCloudAlarmEntry[] = [];
    snap.forEach((d) => {
      const parsed = cloudDocToLocalEntry(d.id, d.data() as Record<string, unknown>);
      if (parsed) entries.push(parsed);
    });
    return entries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeUserAlarmsCloud(
  uid: string,
  onSnapshotEntries: (
    entries: ParsedCloudAlarmEntry[],
    removedIds: Array<{ docId: string; kind: 'alarm' | 'reminder' }>,
    hasPendingWrites: boolean
  ) => void,
  onError: (error: unknown) => void
): () => void {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return () => {};
  const path = `users/${uid}/alarms`;
  const q = query(
    collection(db, 'users', uid, 'alarms'),
    where('ownerId', '==', uid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const entries: ParsedCloudAlarmEntry[] = [];
      const removedIds: Array<{ docId: string; kind: 'alarm' | 'reminder' }> = [];

      snapshot.forEach((d) => {
        const parsed = cloudDocToLocalEntry(d.id, d.data() as Record<string, unknown>);
        if (parsed) entries.push(parsed);
      });

      snapshot.docChanges().forEach((change) => {
        if (change.type === 'removed') {
          const raw = change.doc.data() as Record<string, unknown>;
          const kind: 'alarm' | 'reminder' = raw?.kind === 'reminder' ? 'reminder' : 'alarm';
          removedIds.push({
            docId: typeof raw?.id === 'string' && raw.id ? raw.id : change.doc.id,
            kind,
          });
        }
      });

      onSnapshotEntries(entries, removedIds, snapshot.metadata.hasPendingWrites);
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error already reported to onError callback for UI display
      }
    }
  );
}

export async function flushPendingAlarmOpsCloud(uid: string): Promise<void> {
  const ops = loadPendingAlarmOps();
  if (ops.length === 0) return;
  for (const op of ops) {
    if (op.op === 'delete') {
      await deleteUserAlarmCloud(uid, op.kind, op.id);
    } else if (op.item) {
      await upsertUserAlarmCloud(uid, op.kind, op.item);
    }
  }
}

export async function persistLocalAlarm(alarm: AlarmItem, nextAlarms: AlarmItem[], currentReminders: ReminderItem[]): Promise<void> {
  saveAlarmsLocalBackup(nextAlarms, currentReminders);
  await dbPut('alarms', alarm);
}

export async function persistLocalAlarmDelete(id: string, nextAlarms: AlarmItem[], currentReminders: ReminderItem[]): Promise<void> {
  saveAlarmsLocalBackup(nextAlarms, currentReminders);
  await dbDelete('alarms', id);
}

export async function persistLocalReminder(rem: ReminderItem, currentAlarms: AlarmItem[], nextReminders: ReminderItem[]): Promise<void> {
  saveAlarmsLocalBackup(currentAlarms, nextReminders);
  await dbPut('reminders', rem);
}

export async function persistLocalReminderDelete(id: string, currentAlarms: AlarmItem[], nextReminders: ReminderItem[]): Promise<void> {
  saveAlarmsLocalBackup(currentAlarms, nextReminders);
  await dbDelete('reminders', id);
}
