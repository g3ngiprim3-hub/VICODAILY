import type { AlarmItem, LangCode, ReminderItem } from '../types';
import { I18N } from '../data/i18n';

export interface LockScreenNotificationPayload {
  id: string;
  kind: 'alarm' | 'reminder';
  title: string;
  body: string;
  tag?: string;
  turnOffLabel: string;
}

export function resolveBaseAssetUrl(relPath: string): string {
  const clean = relPath.startsWith('/') ? relPath.slice(1) : relPath;
  const base =
    typeof import.meta !== 'undefined' && import.meta.env && typeof import.meta.env.BASE_URL === 'string'
      ? import.meta.env.BASE_URL
      : './';
  try {
    if (typeof window !== 'undefined') {
      const originBase = new URL(base, window.location.origin + (base.startsWith('/') ? '' : '/'));
      return new URL(clean, originBase).href;
    }
  } catch {
    // ignore fallback below
  }
  return `${base.endsWith('/') ? base : `${base}/`}${clean}`;
}

export function parseLocalDateTimeMs(dateTime: string): number | null {
  if (!dateTime || !dateTime.includes('T')) return null;
  const [datePart, timePart] = dateTime.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = (timePart || '').split(':').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d) || !Number.isFinite(hh) || !Number.isFinite(mm)) {
    return null;
  }
  return new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
}

export async function dispatchLockScreenNotification(
  payload: LockScreenNotificationPayload
): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }

  const iconUrl = resolveBaseAssetUrl('pwa-192x192.png');
  const launchUrl = resolveBaseAssetUrl('?autostart=1&section=alarms');
  const tag = payload.tag || `vico-${payload.kind}-${payload.id}`;

  const extendedOptions = {
    body: payload.body,
    icon: iconUrl,
    badge: iconUrl,
    tag,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [240, 120, 240, 120, 360],
    data: { alarmId: payload.id, kind: payload.kind, url: launchUrl },
    actions: [
      { action: 'snooze-5', title: '+5 min' },
      { action: 'snooze-10', title: '+10 min' },
      { action: 'dismiss', title: payload.turnOffLabel },
    ],
  } as NotificationOptions;

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(payload.title, extendedOptions);
      return true;
    } catch {
      // fall through to window Notification API
    }
  }

  try {
    new Notification(payload.title, {
      body: payload.body,
      icon: iconUrl,
      tag,
      requireInteraction: true,
    });
    return true;
  } catch {
    return false;
  }
}

export interface SwScheduledEntry {
  id: string;
  kind: 'alarm' | 'reminder';
  title: string;
  body: string;
  fireAtMs: number;
  tag: string;
}

function resolveNextScheduleMs(
  item: { dateTime: string; repeat?: string; customDays?: number[]; snoozedUntil?: number },
  nowMs: number
): number | null {
  if (typeof item.snoozedUntil === 'number' && item.snoozedUntil > nowMs) {
    return item.snoozedUntil;
  }
  const baseMs = parseLocalDateTimeMs(item.dateTime);
  if (!baseMs) return null;
  const repeat = item.repeat || 'once';
  if (repeat === 'once' || baseMs > nowMs) return baseMs;

  const baseDate = new Date(baseMs);
  const hh = baseDate.getHours();
  const mm = baseDate.getMinutes();
  const baseDow = baseDate.getDay();
  const customSet = new Set(Array.isArray(item.customDays) ? item.customDays : []);

  for (let offset = 0; offset <= 14; offset++) {
    const ref = new Date(nowMs);
    const candidate = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + offset, hh, mm, 0, 0);
    if (candidate.getTime() <= nowMs) continue;
    const dow = candidate.getDay();
    const matches =
      repeat === 'daily' ||
      (repeat === 'weekdays' && dow >= 1 && dow <= 5) ||
      (repeat === 'weekly' && dow === baseDow) ||
      (repeat === 'custom' && (customSet.size > 0 ? customSet.has(dow) : dow === baseDow));
    if (matches) return candidate.getTime();
  }
  return baseMs;
}

export async function syncAlarmsToServiceWorker(
  alarms: AlarmItem[],
  reminders: ReminderItem[],
  lang: LangCode
): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  const nowMs = Date.now();
  const entries: SwScheduledEntry[] = [];

  for (const a of alarms) {
    if (!a.enabled) continue;
    const ms = resolveNextScheduleMs(a, nowMs);
    if (!ms || ms <= nowMs) continue;
    entries.push({
      id: a.id,
      kind: 'alarm',
      title: a.title,
      body: a.description || `${a.dateTime.replace('T', ' ')} · VICO DAILY`,
      fireAtMs: ms,
      tag: `vico-alarm-${a.id}`,
    });
  }

  for (const r of reminders) {
    if (r.completed || r.triggered) continue;
    const ms = resolveNextScheduleMs(r, nowMs);
    if (!ms || ms <= nowMs) continue;
    entries.push({
      id: r.id,
      kind: 'reminder',
      title: r.title,
      body: r.description || `${r.dateTime.replace('T', ' ')} · VICO DAILY`,
      fireAtMs: ms,
      tag: `vico-reminder-${r.id}`,
    });
  }

  const turnOffLabel = I18N[lang].alarms.turnOff;

  try {
    const reg = await navigator.serviceWorker.ready;
    const targetWorker = navigator.serviceWorker.controller || reg.active;
    targetWorker?.postMessage({
      type: 'SYNC_SCHEDULED_ALARMS',
      turnOffLabel,
      entries: entries.slice(0, 24),
    });

    // Optional Android Chrome Notification Triggers API (TimestampTrigger)
    const winWithTrigger = window as unknown as {
      TimestampTrigger?: new (timestamp: number) => unknown;
    };
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      typeof winWithTrigger.TimestampTrigger === 'function'
    ) {
      const TriggerCtor = winWithTrigger.TimestampTrigger;
      const iconUrl = resolveBaseAssetUrl('pwa-192x192.png');
      const existing = await reg.getNotifications({ includeTriggered: true } as GetNotificationOptions).catch(() => []);
      for (const n of existing) {
        if (n.tag?.startsWith('vico-trigger-')) n.close();
      }
      const horizonMs = nowMs + 7 * 24 * 60 * 60 * 1000;
      for (const item of entries.slice(0, 12)) {
        if (item.fireAtMs > horizonMs) continue;
        await reg
          .showNotification(item.title, {
            body: item.body,
            icon: iconUrl,
            badge: iconUrl,
            tag: `vico-trigger-${item.id}`,
            renotify: true,
            requireInteraction: true,
            showTrigger: new TriggerCtor(item.fireAtMs),
            data: { alarmId: item.id, kind: item.kind },
            actions: [
              { action: 'snooze-5', title: '+5 min' },
              { action: 'dismiss', title: turnOffLabel },
            ],
          } as NotificationOptions)
          .catch(() => undefined);
      }
    }
  } catch {
    // ignore SW availability errors
  }
}

export function getMobileLockScreenHint(lang: LangCode): {
  isIosBrowser: boolean;
  isStandalone: boolean;
  message: string;
} {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isIosBrowser: false, isStandalone: false, message: '' };
  }
  const ua = navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as unknown as { standalone?: boolean }).standalone);

  if (isIos && !isStandalone) {
    return {
      isIosBrowser: true,
      isStandalone: false,
      message:
        lang === 'zh'
          ? 'iPhone / iPad 需先在 Safari 点击“分享 → 添加到主屏幕”安装后打开，才能在锁屏接收系统通知。'
          : lang === 'en'
          ? 'On iPhone/iPad, tap Share → Add to Home Screen first so iOS delivers alerts to your Lock Screen.'
          : 'En iPhone/iPad, añade primero la app a Pantalla de inicio (Compartir → Añadir a pantalla de inicio) y ábrela desde el icono para recibir notificaciones en pantalla bloqueada.',
    };
  }

  return {
    isIosBrowser: isIos,
    isStandalone,
    message:
      lang === 'zh'
        ? '已启用锁屏通知引擎：授权系统通知后，Android 与已安装的主屏幕 iPhone PWA 均会在锁屏弹出提醒。'
        : lang === 'en'
        ? 'Lock-screen notification engine ready: once permission is granted, alerts appear on Android & installed iOS PWA lock screens.'
        : 'Notificaciones preparadas para pantalla de bloqueo: al conceder permiso, los avisos se muestran en Android y en iPhone instalado en Pantalla de inicio.',
  };
}
