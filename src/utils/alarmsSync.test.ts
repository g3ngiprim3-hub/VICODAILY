import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySnoozeToAlarm,
  applySnoozeToReminder,
  computeNextOccurrenceIso,
  evaluateAlarmCloudEligibility,
  isDateMatchingRecurrence,
  matchesAlarmScheduleNow,
  normalizeCustomDays,
  resolveAlarmsByUpdatedAt,
} from './alarmsSync';
import type { AlarmItem, ReminderItem } from '../types';

test('normalizeCustomDays deduplicates, sorts and filters weekdays 0..6', () => {
  assert.deepEqual(normalizeCustomDays([5, 1, 5, -1, 7, 3, 0]), [0, 1, 3, 5]);
  assert.deepEqual(normalizeCustomDays(undefined), []);
});

test('recurrence matching covers once, daily, weekdays, weekly, and custom', () => {
  const monMorning = new Date(2026, 11, 7, 8, 30, 0, 0); // Monday Dec 7, 2026
  const sunMorning = new Date(2026, 11, 6, 8, 30, 0, 0); // Sunday Dec 6, 2026

  assert.equal(isDateMatchingRecurrence(monMorning, '2026-12-07T08:30', 'once'), true);
  assert.equal(isDateMatchingRecurrence(sunMorning, '2026-12-07T08:30', 'once'), false);
  assert.equal(isDateMatchingRecurrence(sunMorning, '2026-12-01T08:30', 'daily'), true);
  assert.equal(isDateMatchingRecurrence(monMorning, '2026-12-01T08:30', 'weekdays'), true);
  assert.equal(isDateMatchingRecurrence(sunMorning, '2026-12-01T08:30', 'weekdays'), false);
  assert.equal(isDateMatchingRecurrence(monMorning, '2026-11-30T08:30', 'weekly'), true); // both Mondays
  assert.equal(isDateMatchingRecurrence(sunMorning, '2026-11-30T08:30', 'weekly'), false);
  assert.equal(isDateMatchingRecurrence(monMorning, '2026-12-01T08:30', 'custom', [1, 3, 5]), true);
  assert.equal(isDateMatchingRecurrence(sunMorning, '2026-12-01T08:30', 'custom', [1, 3, 5]), false);
});

test('matchesAlarmScheduleNow & computeNextOccurrenceIso handle recurring schedules', () => {
  const alarm: AlarmItem = {
    id: 'alm_custom',
    title: 'Standup',
    description: '',
    dateTime: '2026-12-01T09:15',
    toneId: 'crystal_chime',
    enabled: true,
    repeat: 'custom',
    customDays: [1, 4], // Mon & Thu
    createdAt: 1000,
    updatedAt: 1000,
  };
  const thuMatch = new Date(2026, 11, 10, 9, 15, 0, 0); // Thursday
  const friMiss = new Date(2026, 11, 11, 9, 15, 0, 0); // Friday

  assert.equal(matchesAlarmScheduleNow(alarm, thuMatch), true);
  assert.equal(matchesAlarmScheduleNow(alarm, friMiss), false);

  const nextIso = computeNextOccurrenceIso(
    alarm.dateTime,
    'custom',
    [1, 4],
    thuMatch.getTime() + 60_000
  );
  assert.equal(nextIso, '2026-12-14T09:15'); // Next Monday
});

test('applySnoozeToAlarm & applySnoozeToReminder snooze 5/10/15 minutes cleanly', () => {
  const baseMs = new Date(2026, 11, 7, 10, 0, 0, 0).getTime();
  const alarm: AlarmItem = {
    id: 'alm_1',
    title: 'Focus',
    description: '',
    dateTime: '2026-12-07T10:00',
    toneId: 'crystal_chime',
    enabled: false,
    repeat: 'once',
    lastTriggeredKey: '2026-12-07T10:00',
    createdAt: baseMs,
    updatedAt: baseMs,
  };
  const snoozed5 = applySnoozeToAlarm(alarm, 5, baseMs);
  assert.equal(snoozed5.enabled, true);
  assert.equal(snoozed5.snoozedUntil, baseMs + 5 * 60_000);
  assert.equal(snoozed5.dateTime, '2026-12-07T10:05');
  assert.equal(snoozed5.lastTriggeredKey, undefined);

  const rem: ReminderItem = {
    id: 'rem_1',
    title: 'Water',
    description: '',
    dateTime: '2026-12-07T10:00',
    toneId: 'ambient_harp',
    completed: true,
    triggered: true,
    repeat: 'daily',
    createdAt: baseMs,
    updatedAt: baseMs,
  };
  const snoozed15 = applySnoozeToReminder(rem, 15, baseMs);
  assert.equal(snoozed15.completed, false);
  assert.equal(snoozed15.triggered, false);
  assert.equal(snoozed15.snoozedUntil, baseMs + 15 * 60_000);
  assert.equal(snoozed15.dateTime, '2026-12-07T10:00');
});

test('resolveAlarmsByUpdatedAt merges deterministically by updatedAt and honors delete tombstones', () => {
  const localAlarms: AlarmItem[] = [
    {
      id: 'alm_local_newer',
      title: 'Local Updated',
      description: '',
      dateTime: '2026-12-07T07:00',
      toneId: 'crystal_chime',
      enabled: true,
      repeat: 'daily',
      createdAt: 100,
      updatedAt: 500,
    },
    {
      id: 'alm_remote_newer',
      title: 'Stale Local',
      description: '',
      dateTime: '2026-12-07T08:00',
      toneId: 'crystal_chime',
      enabled: true,
      repeat: 'once',
      createdAt: 100,
      updatedAt: 200,
    },
    {
      id: 'alm_local_only',
      title: 'Offline Created',
      description: '',
      dateTime: '2026-12-07T09:00',
      toneId: 'crystal_chime',
      enabled: true,
      repeat: 'weekdays',
      createdAt: 300,
      updatedAt: 300,
    },
  ];

  const resolved = resolveAlarmsByUpdatedAt({
    localAlarms,
    localReminders: [],
    remoteEntries: [
      {
        docId: 'alm_local_newer',
        kind: 'alarm',
        updatedAt: 350,
        item: { ...localAlarms[0], title: 'Remote Stale', updatedAt: 350 },
      },
      {
        docId: 'alm_remote_newer',
        kind: 'alarm',
        updatedAt: 900,
        item: { ...localAlarms[1], title: 'Remote Fresh', updatedAt: 900 },
      },
      {
        docId: 'alm_deleted_offline',
        kind: 'alarm',
        updatedAt: 400,
        item: { ...localAlarms[0], id: 'alm_deleted_offline', title: 'Deleted Offline', updatedAt: 400 },
      },
    ],
    pendingOps: [
      { id: 'alm_deleted_offline', kind: 'alarm', op: 'delete', updatedAt: 600 },
    ],
    isFullSnapshot: true,
  });

  assert.equal(resolved.changedLocal, true);
  assert.equal(resolved.alarms.find((a) => a.id === 'alm_local_newer')?.title, 'Local Updated');
  assert.equal(resolved.alarms.find((a) => a.id === 'alm_remote_newer')?.title, 'Remote Fresh');
  assert.equal(resolved.alarms.some((a) => a.id === 'alm_deleted_offline'), false);
  assert.ok(resolved.alarmsToPush.some((a) => a.id === 'alm_local_newer'));
  assert.ok(resolved.alarmsToPush.some((a) => a.id === 'alm_local_only'));
});

test('evaluateAlarmCloudEligibility handles airgap, guest, offline, unauthenticated, unverified, and ok states', () => {
  assert.deepEqual(
    evaluateAlarmCloudEligibility({
      uid: 'u1',
      authMode: 'google',
      airGap: true,
      online: true,
      currentUser: { uid: 'u1', emailVerified: true },
    }),
    { allowed: false, state: 'airgap', reason: 'airgap' }
  );

  assert.deepEqual(
    evaluateAlarmCloudEligibility({
      uid: null,
      authMode: 'guest',
      airGap: false,
      online: true,
      currentUser: null,
    }),
    { allowed: false, state: 'guest', reason: 'guest' }
  );

  assert.deepEqual(
    evaluateAlarmCloudEligibility({
      uid: 'u1',
      authMode: 'google',
      airGap: false,
      online: false,
      currentUser: { uid: 'u1', emailVerified: true },
    }),
    { allowed: false, state: 'offline', reason: 'offline' }
  );

  assert.deepEqual(
    evaluateAlarmCloudEligibility({
      uid: 'u1',
      authMode: 'google',
      airGap: false,
      online: true,
      currentUser: null,
    }),
    { allowed: false, state: 'unauthenticated', reason: 'unauthenticated' }
  );

  assert.deepEqual(
    evaluateAlarmCloudEligibility({
      uid: 'u1',
      authMode: 'google',
      airGap: false,
      online: true,
      currentUser: { uid: 'u1', emailVerified: false },
    }),
    { allowed: false, state: 'unauthenticated', reason: 'unverified' }
  );

  assert.deepEqual(
    evaluateAlarmCloudEligibility({
      uid: 'u1',
      authMode: 'google',
      airGap: false,
      online: true,
      currentUser: { uid: 'u1', emailVerified: true },
    }),
    { allowed: true, state: 'synced', reason: 'ok' }
  );
});
