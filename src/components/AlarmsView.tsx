import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Circle,
  Clock,
  Cloud,
  CloudOff,
  Filter,
  Loader2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ActiveAlarmPopupData,
  AlarmItem,
  AlarmRepeatType,
  AlarmSyncState,
  AttachmentSyncStatus,
  LangCode,
  NoteAttachment,
  ReminderItem,
} from '../types';
import type { Translations } from '../data/i18n';
import { ALARM_TONES, playAlarmTone, stopAlarmTone } from '../utils/audio';
import { formatLocalDateTimeInput, generateId } from '../utils/core';
import {
  formatSnoozedTime,
  normalizeCustomDays,
} from '../utils/alarmsSync';
import {
  dispatchLockScreenNotification,
  getMobileLockScreenHint,
  parseLocalDateTimeMs,
} from '../utils/notifications';
import {
  filterAndSortAlarms,
  filterAndSortReminders,
  formatByteSize,
  getAlarmSizeBytes,
  getReminderSizeBytes,
  type AlarmsExtraFilter,
  type ItemSortMode,
} from '../utils/sortAndSearch';
import { AttachmentsPanel } from './AttachmentsPanel';
import { EmojiPickerButton } from './EmojiPickerButton';
import { WheelPicker } from './WheelPicker';

interface AlarmsViewProps {
  t: Translations;
  lang: LangCode;
  alarms: AlarmItem[];
  reminders: ReminderItem[];
  canEdit: boolean;
  isLoading?: boolean;
  syncState?: AlarmSyncState;
  syncError?: string | null;
  pendingSyncCount?: number;
  activePopup?: ActiveAlarmPopupData | null;
  canSyncAttachments?: boolean;
  autoSyncMedia?: boolean;
  defaultAttachmentStatus?: AttachmentSyncStatus;
  onSaveAlarm: (alarm: AlarmItem) => void;
  onDeleteAlarm: (id: string) => void;
  onSaveReminder: (rem: ReminderItem) => void;
  onDeleteReminder: (id: string) => void;
  onSnoozeItem?: (kind: 'alarm' | 'reminder', id: string, minutes: 5 | 10 | 15) => void;
  onClearSnooze?: (kind: 'alarm' | 'reminder', id: string) => void;
  onTriggerPopup: (popup: ActiveAlarmPopupData) => void;
  onSnoozeActivePopup?: (minutes: 5 | 10 | 15) => void;
  onTurnOffActivePopup?: () => void;
  onRetrySync?: () => void;
  onSyncAlarmAttachment?: (alarmId: string, attId: string) => void;
  onSyncReminderAttachment?: (remId: string, attId: string) => void;
  onRetryAttachmentSync?: () => void;
  focusedAlarmId?: string | null;
  focusedReminderId?: string | null;
  onClearFocus?: () => void;
  onHaptic: () => void;
  onNotify: (msg: string) => void;
}

const WEEKDAY_OPTIONS: Array<{ day: number; label: Record<LangCode, string> }> = [
  { day: 1, label: { es: 'Lun', en: 'Mon', zh: '一' } },
  { day: 2, label: { es: 'Mar', en: 'Tue', zh: '二' } },
  { day: 3, label: { es: 'Mié', en: 'Wed', zh: '三' } },
  { day: 4, label: { es: 'Jue', en: 'Thu', zh: '四' } },
  { day: 5, label: { es: 'Vie', en: 'Fri', zh: '五' } },
  { day: 6, label: { es: 'Sáb', en: 'Sat', zh: '六' } },
  { day: 0, label: { es: 'Dom', en: 'Sun', zh: '日' } },
];

type EditingTarget =
  | { kind: 'alarm'; item: AlarmItem }
  | { kind: 'reminder'; item: ReminderItem }
  | null;

export const AlarmsView: React.FC<AlarmsViewProps> = ({
  t,
  lang,
  alarms,
  reminders,
  canEdit,
  isLoading = false,
  syncState = 'idle',
  syncError = null,
  pendingSyncCount = 0,
  activePopup = null,
  canSyncAttachments = false,
  autoSyncMedia = false,
  defaultAttachmentStatus = 'local',
  onSaveAlarm,
  onDeleteAlarm,
  onSaveReminder,
  onDeleteReminder,
  onSnoozeItem,
  onClearSnooze,
  onTriggerPopup,
  onSnoozeActivePopup,
  onTurnOffActivePopup,
  onRetrySync,
  onSyncAlarmAttachment,
  onSyncReminderAttachment,
  onRetryAttachmentSync,
  focusedAlarmId = null,
  focusedReminderId = null,
  onClearFocus,
  onHaptic,
  onNotify,
}) => {
  const [tab, setTab] = useState<'alarms' | 'reminders'>('alarms');
  const [listSearch, setListSearch] = useState('');
  const [sortMode, setSortMode] = useState<ItemSortMode>('date_desc');
  const [extraFilter, setExtraFilter] = useState<AlarmsExtraFilter>('all');
  const [editing, setEditing] = useState<EditingTarget>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateTime, setDateTime] = useState(() => {
    const d = new Date(Date.now() + 15 * 60 * 1000);
    return formatLocalDateTimeInput(d);
  });
  const [toneId, setToneId] = useState(ALARM_TONES[0].id);
  const [repeat, setRepeat] = useState<AlarmRepeatType>('once');
  const [customDays, setCustomDays] = useState<number[]>(() => [new Date().getDay()]);
  const [emoji, setEmoji] = useState<string | undefined>(undefined);
  const [attachments, setAttachments] = useState<NoteAttachment[]>([]);
  const [playingTone, setPlayingTone] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    const targetSelector = focusedAlarmId
      ? `[data-testid="alarm-row-${focusedAlarmId}"]`
      : focusedReminderId
      ? `[data-testid="reminder-row-${focusedReminderId}"]`
      : null;
    if (!targetSelector) return;
    const el = document.querySelector(targetSelector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedAlarmId, focusedReminderId]);

  const filteredAlarms = useMemo(
    () => filterAndSortAlarms(alarms, { search: listSearch, extraFilter, sortMode }),
    [alarms, listSearch, extraFilter, sortMode]
  );

  const filteredReminders = useMemo(
    () => filterAndSortReminders(reminders, { search: listSearch, extraFilter, sortMode }),
    [reminders, listSearch, extraFilter, sortMode]
  );

  const hasActiveFilters = Boolean(listSearch.trim() || extraFilter !== 'all');

  const resetForm = () => {
    const d = new Date(Date.now() + 15 * 60 * 1000);
    setEditing(null);
    setTitle('');
    setDescription('');
    setDateTime(formatLocalDateTimeInput(d));
    setToneId(ALARM_TONES[0].id);
    setRepeat('once');
    setCustomDays([d.getDay()]);
    setEmoji(undefined);
    setAttachments([]);
    setFormError('');
  };

  const startEditAlarm = (alarm: AlarmItem) => {
    onHaptic();
    setTab('alarms');
    setEditing({ kind: 'alarm', item: alarm });
    setTitle(alarm.title);
    setDescription(alarm.description);
    setDateTime(alarm.dateTime);
    setToneId(alarm.toneId || ALARM_TONES[0].id);
    setRepeat(alarm.repeat || 'once');
    setEmoji(alarm.emoji);
    const baseMs = parseLocalDateTimeMs(alarm.dateTime);
    const fallbackDay = baseMs ? new Date(baseMs).getDay() : new Date().getDay();
    setCustomDays(
      alarm.customDays && alarm.customDays.length > 0
        ? normalizeCustomDays(alarm.customDays)
        : [fallbackDay]
    );
    setAttachments(alarm.attachments || []);
    setFormError('');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const startEditReminder = (rem: ReminderItem) => {
    onHaptic();
    setTab('reminders');
    setEditing({ kind: 'reminder', item: rem });
    setTitle(rem.title);
    setDescription(rem.description);
    setDateTime(rem.dateTime);
    setToneId(rem.toneId || ALARM_TONES[0].id);
    setRepeat(rem.repeat || 'once');
    setEmoji(rem.emoji);
    const baseMs = parseLocalDateTimeMs(rem.dateTime);
    const fallbackDay = baseMs ? new Date(baseMs).getDay() : new Date().getDay();
    setCustomDays(
      rem.customDays && rem.customDays.length > 0
        ? normalizeCustomDays(rem.customDays)
        : [fallbackDay]
    );
    setAttachments(rem.attachments || []);
    setFormError('');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const toggleCustomDay = (day: number) => {
    onHaptic();
    setCustomDays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      return normalizeCustomDays([...prev, day]);
    });
  };

  const requestNotif = async () => {
    onHaptic();
    if (typeof Notification === 'undefined') {
      onNotify(
        lang === 'zh'
          ? '当前浏览器不支持系统通知。'
          : lang === 'en'
          ? 'System notifications are unavailable in this browser.'
          : 'Notificaciones del sistema no disponibles en este navegador.'
      );
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifStatus(res);
      if (res === 'granted') {
        onNotify(t.alarms.notifGranted);
      } else if (res === 'denied') {
        onNotify(
          lang === 'zh'
            ? '系统通知权限已被拒绝，请在浏览器设置中重新开启。'
            : lang === 'en'
            ? 'Notification permission was denied. Enable it in browser site settings.'
            : 'Permiso de notificaciones denegado. Actívalo en los ajustes del navegador.'
        );
      }
    } catch {
      // ignore
    }
  };

  const handleTestLockScreenNotification = async () => {
    onHaptic();
    if (typeof Notification === 'undefined') {
      onNotify(
        lang === 'zh'
          ? '当前浏览器不支持系统通知。'
          : lang === 'en'
          ? 'System notifications are unavailable in this browser.'
          : 'Notificaciones del sistema no disponibles en este navegador.'
      );
      return;
    }
    let perm = Notification.permission;
    if (perm === 'default') {
      try {
        perm = await Notification.requestPermission();
        setNotifStatus(perm);
      } catch {
        // ignore
      }
    }
    if (perm !== 'granted') {
      onNotify(
        lang === 'zh'
          ? '请先在浏览器中允许通知权限（iPhone 需先添加到主屏幕）。'
          : lang === 'en'
          ? 'Allow notifications first (on iPhone, install to Home Screen first).'
          : 'Activa primero el permiso de notificaciones (en iPhone instala la app en Pantalla de inicio).'
      );
      return;
    }

    const ok = await dispatchLockScreenNotification({
      id: alarms[0]?.id || 'lockscreen_test',
      kind: tab === 'alarms' ? 'alarm' : 'reminder',
      title:
        title.trim() ||
        alarms[0]?.title ||
        (lang === 'zh' ? 'VICO 锁屏闹钟测试' : lang === 'en' ? 'VICO Lock-Screen Alert' : 'Alerta VICO en Pantalla de Bloqueo'),
      body:
        description.trim() ||
        (lang === 'zh'
          ? '已准备在 Android 与已安装 iPhone 锁屏通知栏显示。'
          : lang === 'en'
          ? 'Ready for Android & installed iPhone PWA lock-screen notifications.'
          : 'Notificación de alarma y recordatorio activa para pantalla de bloqueo Android / iPhone.'),
      tag: 'vico-lockscreen-test',
      turnOffLabel: t.alarms.turnOff,
    });

    if (ok) {
      onNotify(
        lang === 'zh'
          ? '锁屏通知已发送，请在系统通知栏查看。'
          : lang === 'en'
          ? 'Lock-screen notification sent to your device tray.'
          : 'Notificación enviada a la barra y pantalla de bloqueo del dispositivo.'
      );
    }
  };

  const mobileHint = getMobileLockScreenHint(lang);

  const handlePreviewTone = (id: string) => {
    onHaptic();
    if (playingTone === id) {
      stopAlarmTone();
      setPlayingTone(null);
      return;
    }
    setPlayingTone(id);
    playAlarmTone(id, false);
    const tone = ALARM_TONES.find((x) => x.id === id);
    window.setTimeout(() => {
      setPlayingTone((curr) => (curr === id ? null : curr));
    }, Math.ceil((tone?.durationSec || 2.6) * 1000));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!title.trim()) {
      setFormError(t.notes.titlePlaceholder);
      return;
    }
    if (repeat === 'custom' && normalizeCustomDays(customDays).length === 0) {
      setFormError(t.alarms.customDaysLabel);
      return;
    }

    onHaptic();
    stopAlarmTone();
    setPlayingTone(null);

    const now = Date.now();
    const cleanCustomDays = repeat === 'custom' ? normalizeCustomDays(customDays) : undefined;

    if (tab === 'alarms') {
      const existingAlarm = editing?.kind === 'alarm' ? editing.item : null;
      onSaveAlarm({
        id: existingAlarm ? existingAlarm.id : generateId('alm'),
        title: title.trim(),
        description: description.trim(),
        dateTime,
        toneId,
        emoji: emoji || undefined,
        enabled: existingAlarm ? existingAlarm.enabled : true,
        repeat,
        ...(cleanCustomDays ? { customDays: cleanCustomDays } : { customDays: undefined }),
        attachments,
        lastTriggeredKey: existingAlarm?.dateTime === dateTime ? existingAlarm.lastTriggeredKey : undefined,
        snoozedUntil: undefined,
        createdAt: existingAlarm ? existingAlarm.createdAt : now,
        updatedAt: now,
      });
    } else {
      const existingRem = editing?.kind === 'reminder' ? editing.item : null;
      onSaveReminder({
        id: existingRem ? existingRem.id : generateId('rem'),
        title: title.trim(),
        description: description.trim(),
        dateTime,
        toneId,
        emoji: emoji || undefined,
        completed: existingRem ? existingRem.completed : false,
        triggered: existingRem?.dateTime === dateTime ? existingRem.triggered : false,
        repeat,
        ...(cleanCustomDays ? { customDays: cleanCustomDays } : { customDays: undefined }),
        attachments,
        snoozedUntil: undefined,
        createdAt: existingRem ? existingRem.createdAt : now,
        updatedAt: now,
      });
    }

    resetForm();
  };

  const handleTest3D = (item?: {
    id: string;
    title: string;
    emoji?: string;
    description: string;
    dateTime: string;
    toneId: string;
    kind: 'alarm' | 'reminder';
  }) => {
    onHaptic();
    stopAlarmTone();
    setPlayingTone(null);
    onTriggerPopup(
      item || {
        id: alarms[0]?.id || 'demo_alarm',
        kind: tab === 'alarms' ? 'alarm' : 'reminder',
        title:
          title.trim() ||
          alarms[0]?.title ||
          (lang === 'zh' ? 'VICO 宁静唤醒' : lang === 'en' ? 'Serene VICO Wake-Up' : 'Despertar Sereno VICO'),
        emoji: emoji || alarms[0]?.emoji,
        description:
          description.trim() ||
          alarms[0]?.description ||
          (lang === 'zh'
            ? '3D 全息弹窗与 Wake-Lock 屏幕常亮及复音 Base64 铃声。'
            : lang === 'en'
            ? '3D holographic pop-up with Wake-Lock & polyphonic Base64 audio.'
            : 'Pop-up 3D holográfico con Wake-Lock y audio polifónico Base64.'),
        dateTime,
        toneId,
      }
    );
  };

  const repeatLabel = (r?: AlarmRepeatType, days?: number[]) => {
    if (r === 'daily') return t.alarms.repeatDaily;
    if (r === 'weekdays') return t.alarms.repeatWeekdays;
    if (r === 'weekly') return t.alarms.repeatWeekly;
    if (r === 'custom') {
      const normalized = normalizeCustomDays(days);
      if (normalized.length === 0) return t.alarms.repeatCustom;
      const names = WEEKDAY_OPTIONS.filter((opt) => normalized.includes(opt.day)).map(
        (opt) => opt.label[lang]
      );
      return `${t.alarms.repeatCustom} (${names.join(', ')})`;
    }
    return t.alarms.repeatOnce;
  };

  const syncStatusCopy = useMemo(() => {
    switch (syncState) {
      case 'loading':
        return lang === 'zh'
          ? '正在同步云端闹钟…'
          : lang === 'en'
          ? 'Syncing cloud alarms…'
          : 'Sincronizando alarmas…';
      case 'synced':
        return lang === 'zh'
          ? '云端与本地实时同步'
          : lang === 'en'
          ? 'Cloud & local real-time sync'
          : 'Sincronización en tiempo real activa';
      case 'offline':
        return lang === 'zh'
          ? '离线模式 · 仅本地保存'
          : lang === 'en'
          ? 'Offline · Saved locally'
          : 'Sin conexión · Guardado local';
      case 'airgap':
        return lang === 'zh'
          ? '网络隔离已开启 · 仅本地保存'
          : lang === 'en'
          ? 'Isolate Internet active · Local-only'
          : 'Aislar Internet activo · Solo local';
      case 'guest':
        return lang === 'zh'
          ? '访客模式 · 本地 IndexedDB/LocalStorage'
          : lang === 'en'
          ? 'Guest mode · Local IndexedDB/LocalStorage'
          : 'Modo Invitado · Guardado local';
      case 'unauthenticated':
        return lang === 'zh'
          ? '未登录云端 · 本地安全保存'
          : lang === 'en'
          ? 'Session not authenticated · Local save'
          : 'Sesión sin autenticar · Guardado local';
      case 'error':
        return lang === 'zh'
          ? '云端同步异常 · 本地已保存'
          : lang === 'en'
          ? 'Sync error · Local data safe'
          : 'Error de sincronización · Datos locales a salvo';
      default:
        return lang === 'zh'
          ? '本地与云端引擎就绪'
          : lang === 'en'
          ? 'Local & cloud alarm engine ready'
          : 'Motor local y en la nube listo';
    }
  }, [lang, syncState]);

  const nowMs = Date.now();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
            {t.alarms.title}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--vico-text-muted)' }}>
            {t.alarms.subtitle}
          </p>
          {/* Unboxed sync & edge-state metadata */}
          <div
            className="flex items-center gap-2 text-xs mt-2 flex-wrap"
            style={{ color: 'var(--vico-text-muted)' }}
            data-testid="alarms-sync-status"
          >
            {syncState === 'synced' ? (
              <Cloud className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            ) : syncState === 'loading' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-500 shrink-0" />
            ) : syncState === 'error' ? (
              <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            )}
            <span>{syncStatusCopy}</span>
            {pendingSyncCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-code tabular-nums">
                  {pendingSyncCount}{' '}
                  {lang === 'zh' ? '待同步' : lang === 'en' ? 'pending' : 'pendientes'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={requestNotif}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap shrink-0"
            style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{notifStatus === 'granted' ? t.alarms.notifGranted : t.alarms.notifPermission}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleTestLockScreenNotification()}
            data-testid="test-lockscreen-notif-btn"
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap shrink-0"
            style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
          >
            <Smartphone className="w-3.5 h-3.5 text-sky-500" />
            <span>
              {lang === 'zh'
                ? '测试锁屏通知'
                : lang === 'en'
                ? 'Test Lock Screen'
                : 'Probar en Bloqueo'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleTest3D()}
            data-testid="test-holo-popup-btn"
            className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl text-xs sm:text-sm font-semibold text-white cursor-pointer shadow-lg whitespace-nowrap shrink-0"
            style={{ background: 'linear-gradient(135deg, var(--vico-accent), var(--vico-accent-2))' }}
          >
            <Sparkles className="w-4 h-4" />
            <span>{t.alarms.testPopup3d}</span>
          </button>
        </div>
      </div>

      {/* Foreground PWA Visual + Sound Active Alert Banner */}
      {activePopup && (
        <div
          role="alert"
          data-testid="pwa-foreground-alert-banner"
          className="vico-glass-strong rounded-2xl p-4 border flex items-center justify-between gap-4 flex-wrap"
          style={{
            borderColor: 'var(--vico-accent)',
            background: 'var(--vico-accent-soft)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-500 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 animate-bounce" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--vico-accent)' }}>
                {activePopup.kind === 'alarm' ? t.alarms.holoHeaderAlarm : t.alarms.holoHeaderReminder} ·{' '}
                <span className="font-mono-code tabular-nums">{activePopup.dateTime.split('T')[1] || activePopup.dateTime}</span>
              </p>
              <p className="font-display font-bold text-base truncate">
                {activePopup.emoji && (
                  <span className="mr-1.5" aria-hidden="true">
                    {activePopup.emoji}
                  </span>
                )}
                {activePopup.title}
              </p>
              {activePopup.description && (
                <p className="text-xs truncate" style={{ color: 'var(--vico-text-muted)' }}>
                  {activePopup.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => {
                onHaptic();
                playAlarmTone(activePopup.toneId, true);
              }}
              className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
              style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t.alarms.previewTone}</span>
            </button>
            {onSnoozeActivePopup &&
              ([5, 10, 15] as const).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    onHaptic();
                    stopAlarmTone();
                    onSnoozeActivePopup(mins);
                  }}
                  className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
                  style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>+{mins}m</span>
                </button>
              ))}
            {onTurnOffActivePopup && (
              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  stopAlarmTone();
                  onTurnOffActivePopup();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-bold bg-rose-500 text-white cursor-pointer whitespace-nowrap"
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>{t.alarms.turnOff}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Sync / Auth / Network Error Banner */}
      {syncError && (
        <div
          role="alert"
          data-testid="alarms-sync-error"
          className="px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3 flex-wrap"
          style={{
            background: 'rgba(244, 63, 94, 0.1)',
            borderColor: 'rgba(244, 63, 94, 0.35)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="font-medium">{syncError}</span>
          </div>
          {onRetrySync && (
            <button
              type="button"
              onClick={() => {
                onHaptic();
                onRetrySync();
              }}
              className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap shrink-0"
              style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t.alarms.syncRetry}</span>
            </button>
          )}
        </div>
      )}

      {mobileHint.message && (
        <div
          className="px-4 py-2.5 rounded-xl border text-xs flex items-center gap-2.5"
          data-testid="lockscreen-pwa-hint"
          style={{
            background: mobileHint.isIosBrowser ? 'rgba(245, 158, 11, 0.1)' : 'var(--vico-surface-subtle)',
            borderColor: mobileHint.isIosBrowser ? 'rgba(245, 158, 11, 0.35)' : 'var(--vico-border)',
            color: 'var(--vico-text-muted)',
          }}
        >
          <Smartphone className="w-4 h-4 shrink-0 text-sky-500" />
          <span>{mobileHint.message}</span>
        </div>
      )}

      {/* Main 2-column Split: Composer with 3D Wheel + 10 Tones | Saved List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Composer */}
        <form ref={formRef} onSubmit={handleSubmit} className="lg:col-span-5 vico-glass rounded-2xl p-5 space-y-4">
          {editing && (
            <div
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-semibold"
              style={{ background: 'var(--vico-accent-soft)', borderColor: 'var(--vico-accent)' }}
            >
              <span className="truncate">
                {editing.kind === 'alarm' ? t.alarms.editAlarm : t.alarms.editReminder}: {editing.item.title}
              </span>
              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  resetForm();
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t.cancel}</span>
              </button>
            </div>
          )}

          {/* Segmented Alarms / Reminders */}
          <div
            className="grid grid-cols-2 p-1 rounded-xl border"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            <button
              type="button"
              disabled={Boolean(editing && editing.kind !== 'alarm')}
              onClick={() => {
                onHaptic();
                setTab('alarms');
              }}
              className="min-h-[40px] py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap"
              style={
                tab === 'alarms'
                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                  : { color: 'var(--vico-text-muted)' }
              }
            >
              {t.alarms.alarmsTab} ({alarms.length})
            </button>
            <button
              type="button"
              disabled={Boolean(editing && editing.kind !== 'reminder')}
              onClick={() => {
                onHaptic();
                setTab('reminders');
              }}
              className="min-h-[40px] py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap"
              style={
                tab === 'reminders'
                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                  : { color: 'var(--vico-text-muted)' }
              }
            >
              {t.alarms.remindersTab} ({reminders.length})
            </button>
          </div>

          {/* 3D iOS Wheel Picker */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold" style={{ color: 'var(--vico-text-muted)' }}>
                {t.alarms.wheelLabel}
              </span>
              <span className="font-mono-code font-bold tabular-nums" style={{ color: 'var(--vico-accent)' }}>
                {dateTime.replace('T', ' · ')}
              </span>
            </div>
            <WheelPicker
              value={dateTime}
              labels={{
                year: t.alarms.year,
                month: t.alarms.month,
                day: t.alarms.day,
                hour: t.alarms.hour,
                minute: t.alarms.minute,
              }}
              onChange={setDateTime}
              onTick={onHaptic}
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-500" role="alert">
              {formError}
            </p>
          )}

          <input
            type="text"
            value={title}
            disabled={!canEdit}
            onChange={(e) => {
              setTitle(e.target.value);
              setFormError('');
            }}
            placeholder={tab === 'alarms' ? t.alarms.newAlarm : t.alarms.newReminder}
            aria-label={tab === 'alarms' ? t.alarms.newAlarm : t.alarms.newReminder}
            className="w-full px-3.5 py-2.5 rounded-xl text-sm border"
            style={{
              background: 'var(--vico-surface-subtle)',
              borderColor: 'var(--vico-border)',
              color: 'var(--vico-text)',
            }}
          />

          <input
            type="text"
            value={description}
            disabled={!canEdit}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.links.descPlaceholder}
            aria-label={t.links.descPlaceholder}
            className="w-full px-3.5 py-2 rounded-xl text-sm border"
            style={{
              background: 'var(--vico-surface-subtle)',
              borderColor: 'var(--vico-border)',
              color: 'var(--vico-text)',
            }}
          />

          {/* Recurrence selector (Once / Daily / Weekdays / Weekly / Custom) */}
          <div className="space-y-2.5">
            <div>
              <label htmlFor="alarm-repeat-select" className="block text-xs font-medium mb-1" style={{ color: 'var(--vico-text-muted)' }}>
                {t.alarms.repeatLabel}
              </label>
              <select
                id="alarm-repeat-select"
                value={repeat}
                disabled={!canEdit}
                onChange={(e) => {
                  const nextRepeat = e.target.value as AlarmRepeatType;
                  setRepeat(nextRepeat);
                  if (nextRepeat === 'custom' && customDays.length === 0) {
                    const ms = parseLocalDateTimeMs(dateTime);
                    setCustomDays([ms ? new Date(ms).getDay() : new Date().getDay()]);
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl text-sm border"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                  color: 'var(--vico-text)',
                }}
              >
                <option value="once">{t.alarms.repeatOnce}</option>
                <option value="daily">{t.alarms.repeatDaily}</option>
                <option value="weekdays">{t.alarms.repeatWeekdays}</option>
                <option value="weekly">{t.alarms.repeatWeekly}</option>
                <option value="custom">{t.alarms.repeatCustom}</option>
              </select>
            </div>

            {repeat === 'custom' && (
              <div className="space-y-1.5" data-testid="custom-recurrence-days">
                <span className="block text-xs font-medium" style={{ color: 'var(--vico-text-muted)' }}>
                  {t.alarms.customDaysLabel}
                </span>
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAY_OPTIONS.map((opt) => {
                    const active = customDays.includes(opt.day);
                    return (
                      <button
                        key={opt.day}
                        type="button"
                        disabled={!canEdit}
                        aria-pressed={active}
                        onClick={() => toggleCustomDay(opt.day)}
                        className="min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap"
                        style={
                          active
                            ? {
                                background: 'var(--vico-accent)',
                                color: 'var(--vico-accent-fg)',
                                borderColor: 'var(--vico-accent)',
                              }
                            : {
                                background: 'var(--vico-surface-subtle)',
                                color: 'var(--vico-text-muted)',
                                borderColor: 'var(--vico-border)',
                              }
                        }
                      >
                        {opt.label[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 10 Gentle Polyphonic Base64 Tones */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--vico-text-muted)' }}>
                <Volume2 className="w-3.5 h-3.5" />
                {t.alarms.toneLabel} (10)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
              {ALARM_TONES.map((tone) => {
                const selected = toneId === tone.id;
                const isPlaying = playingTone === tone.id;
                return (
                  <div
                    key={tone.id}
                    className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs transition-colors"
                    style={
                      selected
                        ? {
                            background: 'var(--vico-accent-soft)',
                            borderColor: 'var(--vico-accent)',
                          }
                        : {
                            background: 'var(--vico-surface-subtle)',
                            borderColor: 'var(--vico-border)',
                          }
                    }
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onHaptic();
                        setToneId(tone.id);
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer min-h-[36px]"
                    >
                      <p className="font-semibold truncate">{tone.name[lang]}</p>
                      <p className="text-[10px] opacity-65 truncate">{tone.character[lang]}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePreviewTone(tone.id)}
                      aria-label={`${isPlaying ? t.alarms.stopTone : t.alarms.previewTone} ${tone.name[lang]}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
                    >
                      {isPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <AttachmentsPanel
            t={t}
            lang={lang}
            targetType={tab === 'alarms' ? 'alarm' : 'reminder'}
            attachments={attachments}
            mode="edit"
            compact
            canEdit={canEdit}
            isLoading={isLoading}
            defaultSyncStatus={defaultAttachmentStatus}
            canSyncCloud={canSyncAttachments}
            autoSyncMedia={autoSyncMedia}
            afterImageSlot={
              <EmojiPickerButton
                value={emoji}
                onChange={setEmoji}
                lang={lang}
                disabled={!canEdit}
                onHaptic={onHaptic}
                testId={tab === 'alarms' ? 'alarm-emoji-picker-btn' : 'reminder-emoji-picker-btn'}
              />
            }
            onChange={setAttachments}
            onRetrySync={onRetryAttachmentSync}
            onNotify={onNotify}
            onHaptic={onHaptic}
          />

          {canEdit && (
            <div className="flex items-center gap-2">
              <button
                type="submit"
                data-testid="alarm-submit-btn"
                className="flex-1 flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
                style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
              >
                <Plus className="w-4 h-4" />
                <span>
                  {editing
                    ? t.alarms.saveChanges
                    : tab === 'alarms'
                    ? t.alarms.newAlarm
                    : t.alarms.newReminder}
                </span>
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={() => {
                    onHaptic();
                    resetForm();
                  }}
                  className="min-h-[44px] px-4 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap shrink-0"
                  style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                >
                  {t.cancel}
                </button>
              )}
            </div>
          )}
        </form>

        {/* Active Lists */}
        <div className="lg:col-span-7 space-y-5">
          {/* Shared Search / Sort / Filter Toolbar (defaults newest first) */}
          <div className="vico-glass rounded-2xl p-3 flex items-center justify-between gap-2.5 flex-wrap">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="search"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder={t.search}
                aria-label={t.search}
                data-testid="alarms-search-input"
                className="w-full pl-9 pr-3 py-1.5 rounded-xl text-xs sm:text-sm border"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                  color: 'var(--vico-text)',
                }}
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium" style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}>
                <ArrowUpDown className="w-3.5 h-3.5 opacity-65 shrink-0" />
                <span className="sr-only">{t.sortAndFilter.sortLabel}</span>
                <select
                  value={sortMode}
                  data-testid="alarms-sort-select"
                  aria-label={t.sortAndFilter.sortLabel}
                  onChange={(e) => {
                    onHaptic();
                    setSortMode(e.target.value as ItemSortMode);
                  }}
                  className="bg-transparent text-xs font-semibold cursor-pointer focus:outline-none"
                  style={{ color: 'var(--vico-text)' }}
                >
                  <option value="date_desc">{t.sortAndFilter.dateDesc}</option>
                  <option value="date_asc">{t.sortAndFilter.dateAsc}</option>
                  <option value="scheduled_asc">{t.sortAndFilter.scheduledAsc}</option>
                  <option value="modified_desc">{t.sortAndFilter.modifiedDesc}</option>
                  <option value="size_desc">{t.sortAndFilter.sizeDesc}</option>
                  <option value="title_asc">{t.sortAndFilter.titleAsc}</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium" style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}>
                <Filter className="w-3.5 h-3.5 opacity-65 shrink-0" />
                <span className="sr-only">{t.sortAndFilter.filterLabel}</span>
                <select
                  value={extraFilter}
                  data-testid="alarms-filter-select"
                  aria-label={t.sortAndFilter.filterLabel}
                  onChange={(e) => {
                    onHaptic();
                    setExtraFilter(e.target.value as AlarmsExtraFilter);
                  }}
                  className="bg-transparent text-xs font-semibold cursor-pointer focus:outline-none"
                  style={{ color: 'var(--vico-text)' }}
                >
                  <option value="all">{t.sortAndFilter.all}</option>
                  <option value="active">{t.sortAndFilter.activeOnly}</option>
                  <option value="inactive">{t.sortAndFilter.inactiveOnly}</option>
                  <option value="with_attachments">{t.sortAndFilter.withAttachments}</option>
                </select>
              </label>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    onHaptic();
                    setListSearch('');
                    setExtraFilter('all');
                  }}
                  className="px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-80"
                  style={{ borderColor: 'var(--vico-border)' }}
                >
                  {t.sortAndFilter.resetFilters}
                </button>
              )}
            </div>
          </div>

          {/* Alarms List */}
          <section className="vico-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <BellRing className="w-4 h-4 text-rose-500" />
              <span>{t.alarms.alarmsTab}</span>
              <span className="font-mono-code text-xs opacity-60 tabular-nums">
                ({filteredAlarms.length}{filteredAlarms.length !== alarms.length ? `/${alarms.length}` : ''})
              </span>
            </h2>

            {isLoading ? (
              <div className="space-y-3 py-2" data-testid="alarms-loading-state">
                <p className="text-xs flex items-center gap-2" style={{ color: 'var(--vico-text-muted)' }}>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-500" />
                  <span>{t.alarms.loadingLabel}</span>
                </p>
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-16 rounded-xl animate-pulse border"
                    style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                  />
                ))}
              </div>
            ) : filteredAlarms.length === 0 ? (
              <div className="py-8 text-center space-y-2" data-testid="alarms-empty-state">
                <p className="text-sm" style={{ color: 'var(--vico-text-muted)' }}>
                  {hasActiveFilters ? t.sortAndFilter.noMatches : t.alarms.emptyAlarms}
                </p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--vico-border)' }}>
                {filteredAlarms.map((alarm) => {
                  const toneObj = ALARM_TONES.find((x) => x.id === alarm.toneId) || ALARM_TONES[0];
                  const [dk = '', tm = ''] = (alarm.dateTime || '').split('T');
                  const isSnoozed = Boolean(alarm.snoozedUntil && alarm.snoozedUntil > nowMs);
                  const isFocused = focusedAlarmId === alarm.id;
                  const sizeLabel = formatByteSize(getAlarmSizeBytes(alarm));
                  return (
                    <div
                      key={alarm.id}
                      data-testid={`alarm-row-${alarm.id}`}
                      onClick={() => {
                        if (isFocused) onClearFocus?.();
                      }}
                      className={`py-3.5 space-y-2.5 rounded-xl px-2 -mx-2 transition-all ${
                        alarm.enabled ? '' : 'opacity-55'
                      } ${isFocused ? 'ring-2 ring-sky-500 bg-sky-500/10' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2.5 flex-wrap">
                            <span className="font-mono-code text-2xl font-bold tabular-nums leading-none">
                              {tm || '--:--'}
                            </span>
                            <span className="text-sm font-semibold truncate">
                              {alarm.emoji && (
                                <span className="mr-1.5" aria-hidden="true">
                                  {alarm.emoji}
                                </span>
                              )}
                              {alarm.title}
                            </span>
                          </div>
                          <p className="text-xs mt-1 tabular-nums" style={{ color: 'var(--vico-text-muted)' }}>
                            {dk} · {repeatLabel(alarm.repeat, alarm.customDays)} · {toneObj.name[lang]} · {sizeLabel}
                            {alarm.description ? ` · ${alarm.description}` : ''}
                            {isSnoozed && alarm.snoozedUntil ? (
                              <>
                                {' · '}
                                <span className="font-semibold" style={{ color: 'var(--vico-accent)' }}>
                                  {t.alarms.snoozedUntil} {formatSnoozedTime(alarm.snoozedUntil)}
                                </span>
                              </>
                            ) : null}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleTest3D({
                                id: alarm.id,
                                kind: 'alarm',
                                title: alarm.title,
                                emoji: alarm.emoji,
                                description: alarm.description,
                                dateTime: alarm.dateTime,
                                toneId: alarm.toneId,
                              })
                            }
                            aria-label={`Test 3D alarm ${alarm.title}`}
                            className="px-3 min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer hover:opacity-80 whitespace-nowrap"
                            style={{ borderColor: 'var(--vico-border)' }}
                          >
                            3D
                          </button>
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditAlarm(alarm)}
                                aria-label={`${t.edit} ${alarm.title}`}
                                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border hover:opacity-80 cursor-pointer"
                                style={{ borderColor: 'var(--vico-border)' }}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={alarm.enabled}
                                aria-label={`Toggle alarm ${alarm.title}`}
                                onClick={() => {
                                  onHaptic();
                                  onSaveAlarm({
                                    ...alarm,
                                    enabled: !alarm.enabled,
                                    snoozedUntil: alarm.enabled ? undefined : alarm.snoozedUntil,
                                    updatedAt: Date.now(),
                                  });
                                }}
                                className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer flex items-center ${
                                  alarm.enabled ? 'bg-sky-500' : 'bg-slate-400/50'
                                }`}
                              >
                                <span
                                  className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                                    alarm.enabled ? 'translate-x-5' : 'translate-x-0'
                                  }`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onHaptic();
                                  if (editing?.kind === 'alarm' && editing.item.id === alarm.id) {
                                    resetForm();
                                  }
                                  onDeleteAlarm(alarm.id);
                                }}
                                aria-label={`${t.delete} ${alarm.title}`}
                                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {canEdit && onSnoozeItem && (
                        <div className="flex items-center gap-1.5 flex-wrap text-xs">
                          <span className="inline-flex items-center gap-1 mr-1" style={{ color: 'var(--vico-text-muted)' }}>
                            <Clock className="w-3 h-3" />
                            <span>{t.alarms.snoozeLabel}:</span>
                          </span>
                          {([5, 10, 15] as const).map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => {
                                onHaptic();
                                onSnoozeItem('alarm', alarm.id, mins);
                              }}
                              className="px-2.5 min-h-[32px] rounded-lg border font-mono-code text-[11px] font-semibold cursor-pointer hover:opacity-85 whitespace-nowrap"
                              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                            >
                              +{mins}m
                            </button>
                          ))}
                          {isSnoozed && onClearSnooze && (
                            <button
                              type="button"
                              onClick={() => {
                                onHaptic();
                                onClearSnooze('alarm', alarm.id);
                              }}
                              className="px-2.5 min-h-[32px] rounded-lg border text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                              style={{ borderColor: 'var(--vico-border)' }}
                            >
                              {t.cancel}
                            </button>
                          )}
                        </div>
                      )}

                      {alarm.attachments && alarm.attachments.length > 0 && (
                        <AttachmentsPanel
                          t={t}
                          lang={lang}
                          targetType="alarm"
                          attachments={alarm.attachments}
                          mode="view"
                          compact
                          canEdit={false}
                          defaultSyncStatus={defaultAttachmentStatus}
                          canSyncCloud={canSyncAttachments}
                          autoSyncMedia={autoSyncMedia}
                          onSyncAttachment={
                            onSyncAlarmAttachment ? (attId) => onSyncAlarmAttachment(alarm.id, attId) : undefined
                          }
                          onRetrySync={onRetryAttachmentSync}
                          onNotify={onNotify}
                          onHaptic={onHaptic}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Reminders List */}
          <section className="vico-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-indigo-500" />
              <span>{t.alarms.remindersTab}</span>
              <span className="font-mono-code text-xs opacity-60 tabular-nums">
                ({filteredReminders.length}{filteredReminders.length !== reminders.length ? `/${reminders.length}` : ''})
              </span>
            </h2>

            {isLoading ? (
              <div className="space-y-3 py-2" data-testid="reminders-loading-state">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-14 rounded-xl animate-pulse border"
                    style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                  />
                ))}
              </div>
            ) : filteredReminders.length === 0 ? (
              <p className="text-sm py-8 text-center" style={{ color: 'var(--vico-text-muted)' }} data-testid="reminders-empty-state">
                {hasActiveFilters ? t.sortAndFilter.noMatches : t.alarms.emptyReminders}
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--vico-border)' }}>
                {filteredReminders.map((rem) => {
                  const toneObj = ALARM_TONES.find((x) => x.id === rem.toneId) || ALARM_TONES[0];
                  const isSnoozed = Boolean(rem.snoozedUntil && rem.snoozedUntil > nowMs);
                  const isFocused = focusedReminderId === rem.id;
                  const sizeLabel = formatByteSize(getReminderSizeBytes(rem));
                  return (
                    <div
                      key={rem.id}
                      data-testid={`reminder-row-${rem.id}`}
                      onClick={() => {
                        if (isFocused) onClearFocus?.();
                      }}
                      className={`py-3.5 space-y-2 rounded-xl px-2 -mx-2 transition-all ${
                        rem.completed ? 'opacity-55' : ''
                      } ${isFocused ? 'ring-2 ring-sky-500 bg-sky-500/10' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => {
                              onHaptic();
                              onSaveReminder({
                                ...rem,
                                completed: !rem.completed,
                                snoozedUntil: undefined,
                                updatedAt: Date.now(),
                              });
                            }}
                            aria-label={`Complete ${rem.title}`}
                            className="min-w-[40px] min-h-[40px] -ml-2 flex items-center justify-center cursor-pointer disabled:cursor-default shrink-0"
                          >
                            {rem.completed ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                            ) : (
                              <Circle className="w-5 h-5 opacity-45 hover:opacity-90" />
                            )}
                          </button>
                          <div className="min-w-0 pt-1">
                            <p className={`text-sm font-semibold truncate ${rem.completed ? 'line-through' : ''}`}>
                              {rem.emoji && (
                                <span className="mr-1.5" aria-hidden="true">
                                  {rem.emoji}
                                </span>
                              )}
                              {rem.title}
                            </p>
                            <p className="text-xs mt-0.5 font-mono-code tabular-nums" style={{ color: 'var(--vico-text-muted)' }}>
                              {(rem.dateTime || '').replace('T', ' · ')} · {repeatLabel(rem.repeat, rem.customDays)} · {toneObj.name[lang]} · {sizeLabel}
                              {isSnoozed && rem.snoozedUntil ? (
                                <>
                                  {' · '}
                                  <span className="font-semibold" style={{ color: 'var(--vico-accent)' }}>
                                    {t.alarms.snoozedUntil} {formatSnoozedTime(rem.snoozedUntil)}
                                  </span>
                                </>
                              ) : null}
                            </p>
                            {rem.description && (
                              <p className="text-xs mt-0.5 opacity-80">{rem.description}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleTest3D({
                                id: rem.id,
                                kind: 'reminder',
                                title: rem.title,
                                emoji: rem.emoji,
                                description: rem.description,
                                dateTime: rem.dateTime,
                                toneId: rem.toneId,
                              })
                            }
                            aria-label={`Test 3D reminder ${rem.title}`}
                            className="px-3 min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap"
                            style={{ borderColor: 'var(--vico-border)' }}
                          >
                            3D
                          </button>
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditReminder(rem)}
                                aria-label={`${t.edit} ${rem.title}`}
                                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border hover:opacity-80 cursor-pointer"
                                style={{ borderColor: 'var(--vico-border)' }}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onHaptic();
                                  if (editing?.kind === 'reminder' && editing.item.id === rem.id) {
                                    resetForm();
                                  }
                                  onDeleteReminder(rem.id);
                                }}
                                aria-label={`${t.delete} ${rem.title}`}
                                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {canEdit && onSnoozeItem && !rem.completed && (
                        <div className="flex items-center gap-1.5 flex-wrap pl-10 text-xs">
                          <span className="inline-flex items-center gap-1 mr-1" style={{ color: 'var(--vico-text-muted)' }}>
                            <Clock className="w-3 h-3" />
                            <span>{t.alarms.snoozeLabel}:</span>
                          </span>
                          {([5, 10, 15] as const).map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => {
                                onHaptic();
                                onSnoozeItem('reminder', rem.id, mins);
                              }}
                              className="px-2.5 min-h-[32px] rounded-lg border font-mono-code text-[11px] font-semibold cursor-pointer hover:opacity-85 whitespace-nowrap"
                              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                            >
                              +{mins}m
                            </button>
                          ))}
                          {isSnoozed && onClearSnooze && (
                            <button
                              type="button"
                              onClick={() => {
                                onHaptic();
                                onClearSnooze('reminder', rem.id);
                              }}
                              className="px-2.5 min-h-[32px] rounded-lg border text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                              style={{ borderColor: 'var(--vico-border)' }}
                            >
                              {t.cancel}
                            </button>
                          )}
                        </div>
                      )}

                      {rem.attachments && rem.attachments.length > 0 && (
                        <div className="pl-10">
                          <AttachmentsPanel
                            t={t}
                            lang={lang}
                            targetType="reminder"
                            attachments={rem.attachments}
                            mode="view"
                            compact
                            canEdit={false}
                            defaultSyncStatus={defaultAttachmentStatus}
                            canSyncCloud={canSyncAttachments}
                            autoSyncMedia={autoSyncMedia}
                            onSyncAttachment={
                              onSyncReminderAttachment ? (attId) => onSyncReminderAttachment(rem.id, attId) : undefined
                            }
                            onRetrySync={onRetryAttachmentSync}
                            onNotify={onNotify}
                            onHaptic={onHaptic}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
