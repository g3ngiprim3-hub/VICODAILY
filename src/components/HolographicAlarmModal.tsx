import React, { useEffect, useState } from 'react';
import { BellOff, BellRing, Clock, Sun, X } from 'lucide-react';
import type { ActiveAlarmPopupData, LangCode } from '../types';
import type { Translations } from '../data/i18n';
import { ALARM_TONES, playAlarmTone, stopAlarmTone } from '../utils/audio';

interface HolographicAlarmModalProps {
  alarm: ActiveAlarmPopupData | null;
  t: Translations;
  lang: LangCode;
  onSnooze: (minutes: 5 | 10 | 15) => void;
  onTurnOff: () => void;
  onClose: () => void;
}

export const HolographicAlarmModal: React.FC<HolographicAlarmModalProps> = ({
  alarm,
  t,
  lang,
  onSnooze,
  onTurnOff,
  onClose,
}) => {
  const [wakeLocked, setWakeLocked] = useState(false);

  useEffect(() => {
    if (!alarm) return;

    // Loop the selected Base64 polyphonic tone
    playAlarmTone(alarm.toneId, true);

    // Keep screen awake via Wake Lock API if supported
    let sentinel: { release?: () => Promise<void> } | null = null;
    const navWithWake = navigator as unknown as {
      wakeLock?: { request: (mode: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (navWithWake.wakeLock?.request) {
      navWithWake.wakeLock
        .request('screen')
        .then((s) => {
          sentinel = s;
          setWakeLocked(true);
        })
        .catch(() => setWakeLocked(false));
    }

    // Attempt native lock-screen Service Worker notification
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      'serviceWorker' in navigator
    ) {
      navigator.serviceWorker.ready
        .then((reg) => {
          const opts: NotificationOptions & { actions?: Array<{ action: string; title: string }> } = {
            body: `${alarm.dateTime.replace('T', ' ')} — ${alarm.description || alarm.title}`,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            requireInteraction: true,
            tag: `vico-alarm-${alarm.id}`,
            data: { alarmId: alarm.id },
            actions: [
              { action: 'snooze-5', title: '+5 min' },
              { action: 'snooze-10', title: '+10 min' },
              { action: 'dismiss', title: t.alarms.turnOff },
            ],
          };
          return reg.showNotification(alarm.title, opts);
        })
        .catch(() => undefined);
    }

    return () => {
      stopAlarmTone();
      sentinel?.release?.().catch(() => undefined);
      setWakeLocked(false);
    };
  }, [alarm, t.alarms.turnOff]);

  if (!alarm) return null;

  const [datePart, timePart] = alarm.dateTime.split('T');
  const toneObj = ALARM_TONES.find((x) => x.id === alarm.toneId) || ALARM_TONES[0];

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xl"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="holo-alarm-title"
      data-testid="holo-alarm-modal"
    >
      {/* Concentric Holographic Sound Waves */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <div className="holo-sound-wave w-72 h-72 rounded-full border-2 border-cyan-400/50" />
        <div
          className="holo-sound-wave absolute w-96 h-96 rounded-full border border-indigo-400/40"
          style={{ animationDelay: '0.7s' }}
        />
        <div
          className="holo-sound-wave absolute w-[460px] h-[460px] rounded-full border border-fuchsia-400/30"
          style={{ animationDelay: '1.4s' }}
        />
      </div>

      {/* 3D Floating Iridescent Card */}
      <div className="holo-alarm-card w-full max-w-lg rounded-[28px] p-[2px] holo-iridescent-rim shadow-[0_30px_90px_-15px_rgba(34,211,238,0.55)]">
        <div
          className="rounded-[26px] p-6 sm:p-8 text-white relative overflow-hidden space-y-6"
          style={{
            background:
              'radial-gradient(circle at 20% 10%, rgba(56,189,248,0.28), transparent 45%), radial-gradient(circle at 80% 90%, rgba(129,140,248,0.28), transparent 48%), rgba(7, 12, 24, 0.94)',
          }}
        >
          {/* Specular glass diagonal sheen */}
          <div
            className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full opacity-25 blur-3xl"
            style={{ background: 'linear-gradient(135deg, #22d3ee, #f472b6)' }}
          />

          <div className="relative z-10 text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-cyan-400/15 border border-cyan-300/40 mx-auto shadow-[0_0_30px_rgba(34,211,238,0.4)]">
              <BellRing className="w-8 h-8 text-cyan-300 animate-bounce" />
            </div>

            <p className="text-xs font-semibold tracking-[0.2em] text-cyan-300">
              {alarm.kind === 'alarm' ? t.alarms.holoHeaderAlarm : t.alarms.holoHeaderReminder}
            </p>

            <p className="font-mono-code text-5xl sm:text-6xl font-bold tabular-nums tracking-tight bg-gradient-to-r from-cyan-200 via-white to-indigo-200 bg-clip-text text-transparent">
              {timePart || '00:00'}
            </p>

            <p className="font-mono-code text-xs text-slate-300 tabular-nums">
              {datePart} · {toneObj.name[lang]}
            </p>

            <h2 id="holo-alarm-title" className="font-display font-bold text-2xl sm:text-3xl pt-1">
              {alarm.title}
            </h2>

            {alarm.description && (
              <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                {alarm.description}
              </p>
            )}

            {wakeLocked && (
              <p className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
                <Sun className="w-3.5 h-3.5" />
                <span>{t.alarms.wakeLockActive}</span>
              </p>
            )}
          </div>

          {/* Large Tactile Bottom Action Deck */}
          <div className="relative z-10 space-y-2.5 pt-2">
            <div className="grid grid-cols-3 gap-2">
              {([5, 10, 15] as const).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    stopAlarmTone();
                    onSnooze(mins);
                  }}
                  className="py-3 px-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs sm:text-sm font-semibold flex flex-col items-center gap-1 cursor-pointer transition-transform active:scale-95"
                >
                  <Clock className="w-4 h-4 text-cyan-300" />
                  <span>
                    {mins === 5
                      ? t.alarms.snooze5
                      : mins === 10
                        ? t.alarms.snooze10
                        : t.alarms.snooze15}
                  </span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  stopAlarmTone();
                  onTurnOff();
                }}
                className="sm:col-span-2 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 hover:opacity-95 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-transform active:scale-95"
              >
                <BellOff className="w-4 h-4" />
                <span>{t.alarms.turnOff}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAlarmTone();
                  onClose();
                }}
                className="py-3.5 px-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>{t.close}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
