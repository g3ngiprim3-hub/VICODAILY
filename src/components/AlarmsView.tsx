import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Circle,
  Play,
  Plus,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { ActiveAlarmPopupData, AlarmItem, LangCode, ReminderItem } from '../types';
import type { Translations } from '../data/i18n';
import { ALARM_TONES, playAlarmTone, stopAlarmTone } from '../utils/audio';
import { formatLocalDateTimeInput, generateId } from '../utils/core';
import { dispatchLockScreenNotification, getMobileLockScreenHint } from '../utils/notifications';
import { WheelPicker } from './WheelPicker';

interface AlarmsViewProps {
  t: Translations;
  lang: LangCode;
  alarms: AlarmItem[];
  reminders: ReminderItem[];
  canEdit: boolean;
  onSaveAlarm: (alarm: AlarmItem) => void;
  onDeleteAlarm: (id: string) => void;
  onSaveReminder: (rem: ReminderItem) => void;
  onDeleteReminder: (id: string) => void;
  onTriggerPopup: (popup: ActiveAlarmPopupData) => void;
  onHaptic: () => void;
  onNotify: (msg: string) => void;
}

export const AlarmsView: React.FC<AlarmsViewProps> = ({
  t,
  lang,
  alarms,
  reminders,
  canEdit,
  onSaveAlarm,
  onDeleteAlarm,
  onSaveReminder,
  onDeleteReminder,
  onTriggerPopup,
  onHaptic,
  onNotify,
}) => {
  const [tab, setTab] = useState<'alarms' | 'reminders'>('alarms');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateTime, setDateTime] = useState(() => {
    const d = new Date(Date.now() + 15 * 60 * 1000);
    return formatLocalDateTimeInput(d);
  });
  const [toneId, setToneId] = useState(ALARM_TONES[0].id);
  const [repeat, setRepeat] = useState<AlarmItem['repeat']>('once');
  const [playingTone, setPlayingTone] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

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
      if (res === 'granted') onNotify(t.alarms.notifGranted);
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

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError(t.notes.titlePlaceholder);
      return;
    }
    onHaptic();
    stopAlarmTone();
    setPlayingTone(null);

    if (tab === 'alarms') {
      onSaveAlarm({
        id: generateId('alm'),
        title: title.trim(),
        description: description.trim(),
        dateTime,
        toneId,
        enabled: true,
        repeat,
        createdAt: Date.now(),
      });
    } else {
      onSaveReminder({
        id: generateId('rem'),
        title: title.trim(),
        description: description.trim(),
        dateTime,
        toneId,
        completed: false,
        createdAt: Date.now(),
      });
    }
    setTitle('');
    setDescription('');
    setFormError('');
  };

  const handleTest3D = (item?: { id: string; title: string; description: string; dateTime: string; toneId: string; kind: 'alarm' | 'reminder' }) => {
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

  const repeatLabel = (r: AlarmItem['repeat']) => {
    if (r === 'daily') return t.alarms.repeatDaily;
    if (r === 'weekdays') return t.alarms.repeatWeekdays;
    if (r === 'weekly') return t.alarms.repeatWeekly;
    return t.alarms.repeatOnce;
  };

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
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={requestNotif}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{notifStatus === 'granted' ? t.alarms.notifGranted : t.alarms.notifPermission}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleTestLockScreenNotification()}
            data-testid="test-lockscreen-notif-btn"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white cursor-pointer shadow-lg"
            style={{ background: 'linear-gradient(135deg, var(--vico-accent), var(--vico-accent-2))' }}
          >
            <Sparkles className="w-4 h-4" />
            <span>{t.alarms.testPopup3d}</span>
          </button>
        </div>
      </div>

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
        <form onSubmit={handleCreate} className="lg:col-span-5 vico-glass rounded-2xl p-5 space-y-4">
          {/* Segmented Alarms / Reminders */}
          <div
            className="grid grid-cols-2 p-1 rounded-xl border"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            <button
              type="button"
              onClick={() => {
                onHaptic();
                setTab('alarms');
              }}
              className="py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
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
              onClick={() => {
                onHaptic();
                setTab('reminders');
              }}
              className="py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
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

          {tab === 'alarms' && (
            <div>
              <label htmlFor="alarm-repeat-select" className="block text-xs font-medium mb-1" style={{ color: 'var(--vico-text-muted)' }}>
                {t.alarms.repeatLabel}
              </label>
              <select
                id="alarm-repeat-select"
                value={repeat}
                disabled={!canEdit}
                onChange={(e) => setRepeat(e.target.value as AlarmItem['repeat'])}
                className="w-full px-3 py-2 rounded-xl text-sm border"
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
              </select>
            </div>
          )}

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
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="font-semibold truncate">{tone.name[lang]}</p>
                      <p className="text-[10px] opacity-65 truncate">{tone.character[lang]}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePreviewTone(tone.id)}
                      aria-label={`${isPlaying ? t.alarms.stopTone : t.alarms.previewTone} ${tone.name[lang]}`}
                      className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
                    >
                      {isPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {canEdit && (
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
            >
              <Plus className="w-4 h-4" />
              <span>{tab === 'alarms' ? t.alarms.newAlarm : t.alarms.newReminder}</span>
            </button>
          )}
        </form>

        {/* Active Lists */}
        <div className="lg:col-span-7 space-y-5">
          {/* Alarms List */}
          <section className="vico-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <BellRing className="w-4 h-4 text-rose-500" />
              <span>{t.alarms.alarmsTab}</span>
              <span className="font-mono-code text-xs opacity-60 tabular-nums">({alarms.length})</span>
            </h2>

            {alarms.length === 0 ? (
              <p className="text-sm py-6 text-center" style={{ color: 'var(--vico-text-muted)' }}>
                {t.alarms.emptyAlarms}
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--vico-border)' }}>
                {alarms.map((alarm) => {
                  const toneObj = ALARM_TONES.find((x) => x.id === alarm.toneId) || ALARM_TONES[0];
                  const [dk, tm] = alarm.dateTime.split('T');
                  return (
                    <div
                      key={alarm.id}
                      className={`py-3.5 flex items-center justify-between gap-4 flex-wrap ${
                        alarm.enabled ? '' : 'opacity-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2.5 flex-wrap">
                          <span className="font-mono-code text-2xl font-bold tabular-nums leading-none">
                            {tm}
                          </span>
                          <span className="text-sm font-semibold truncate">{alarm.title}</span>
                        </div>
                        <p className="text-xs mt-1" style={{ color: 'var(--vico-text-muted)' }}>
                          {dk} · {repeatLabel(alarm.repeat)} · {toneObj.name[lang]}
                          {alarm.description ? ` · ${alarm.description}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleTest3D({
                              id: alarm.id,
                              kind: 'alarm',
                              title: alarm.title,
                              description: alarm.description,
                              dateTime: alarm.dateTime,
                              toneId: alarm.toneId,
                            })
                          }
                          aria-label={`Test 3D alarm ${alarm.title}`}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-80"
                          style={{ borderColor: 'var(--vico-border)' }}
                        >
                          3D
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={alarm.enabled}
                              aria-label={`Toggle alarm ${alarm.title}`}
                              onClick={() => {
                                onHaptic();
                                onSaveAlarm({ ...alarm, enabled: !alarm.enabled });
                              }}
                              className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                                alarm.enabled ? 'bg-sky-500' : 'bg-slate-400/50'
                              }`}
                            >
                              <span
                                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                                  alarm.enabled ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onHaptic();
                                onDeleteAlarm(alarm.id);
                              }}
                              aria-label={`${t.delete} ${alarm.title}`}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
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
              <span className="font-mono-code text-xs opacity-60 tabular-nums">({reminders.length})</span>
            </h2>

            {reminders.length === 0 ? (
              <p className="text-sm py-6 text-center" style={{ color: 'var(--vico-text-muted)' }}>
                {t.alarms.emptyReminders}
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--vico-border)' }}>
                {reminders.map((rem) => {
                  const toneObj = ALARM_TONES.find((x) => x.id === rem.toneId) || ALARM_TONES[0];
                  return (
                    <div
                      key={rem.id}
                      className={`py-3 flex items-center justify-between gap-3 ${
                        rem.completed ? 'opacity-55' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => {
                            onHaptic();
                            onSaveReminder({ ...rem, completed: !rem.completed });
                          }}
                          aria-label={`Complete ${rem.title}`}
                          className="mt-0.5 cursor-pointer disabled:cursor-default"
                        >
                          {rem.completed ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                          ) : (
                            <Circle className="w-5 h-5 opacity-45 hover:opacity-90" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p className={`text-sm font-semibold truncate ${rem.completed ? 'line-through' : ''}`}>
                            {rem.title}
                          </p>
                          <p className="text-xs mt-0.5 font-mono-code tabular-nums" style={{ color: 'var(--vico-text-muted)' }}>
                            {rem.dateTime.replace('T', ' · ')} · {toneObj.name[lang]}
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
                              description: rem.description,
                              dateTime: rem.dateTime,
                              toneId: rem.toneId,
                            })
                          }
                          aria-label={`Test 3D reminder ${rem.title}`}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                          style={{ borderColor: 'var(--vico-border)' }}
                        >
                          3D
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              onHaptic();
                              onDeleteReminder(rem.id);
                            }}
                            aria-label={`${t.delete} ${rem.title}`}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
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
