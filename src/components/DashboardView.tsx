import React, { useMemo, useRef, useState } from 'react';
import {
  BellRing,
  ChevronLeft,
  ChevronRight,
  Clock,
  Image as ImageIcon,
  Pin,
  Plus,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type {
  AlarmItem,
  AppSettings,
  CalendarCellEntry,
  NoteItem,
  ReminderItem,
} from '../types';
import type { Translations } from '../data/i18n';
import { BANNER_PRESETS } from '../data/seedData';
import {
  formatLocalDateKey,
  generateCalendarMatrix,
  generateWeekDays,
  getDayItemsWithOverflow,
} from '../utils/core';

interface DashboardViewProps {
  t: Translations;
  settings: AppSettings;
  notes: NoteItem[];
  reminders: ReminderItem[];
  alarms: AlarmItem[];
  canEdit: boolean;
  onUpdateBanner: (preset: AppSettings['bannerPreset'], customDataUrl?: string) => void;
  onQuickCreateNote: (dateKey: string, title: string) => void;
  onQuickCreateReminder: (dateKey: string, title: string, time: string) => void;
  onOpenNotes: () => void;
  onOpenAlarms: () => void;
  onHaptic: () => void;
}

const WEEKDAYS: Record<AppSettings['lang'], string[]> = {
  es: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  zh: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  t,
  settings,
  notes,
  reminders,
  alarms,
  canEdit,
  onUpdateBanner,
  onQuickCreateNote,
  onQuickCreateReminder,
  onOpenNotes,
  onOpenAlarms,
  onHaptic,
}) => {
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [showBannerPicker, setShowBannerPicker] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState('10:00');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const today = useMemo(() => new Date(), []);
  const todayKey = formatLocalDateKey(today);

  // Combine notes, reminders, alarms & recurring alarms into a high-density date map
  const entriesByDate = useMemo(() => {
    const map = new Map<string, CalendarCellEntry[]>();
    const push = (entry: CalendarCellEntry) => {
      const list = map.get(entry.dateKey) || [];
      list.push(entry);
      map.set(entry.dateKey, list);
    };

    for (const n of notes) {
      if (!n.date && !n.pinned) continue;
      const dk = n.date || todayKey;
      push({
        id: `n_${n.id}`,
        kind: n.pinned ? 'note' : 'event',
        title:
          n.title ||
          (settings.lang === 'zh' ? '笔记' : settings.lang === 'en' ? 'Note' : 'Nota'),
        description: n.content,
        dateKey: dk,
        colorClass: n.pinned
          ? 'bg-sky-500/15 text-sky-900 dark:text-sky-200 border-sky-500/30'
          : 'bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-emerald-500/30',
        dotColor: n.pinned ? '#0284c7' : '#059669',
      });
    }

    for (const r of reminders) {
      const [dk, tm] = r.dateTime.split('T');
      if (!dk) continue;
      push({
        id: `r_${r.id}`,
        kind: 'reminder',
        title: r.title,
        time: tm,
        description: r.description,
        dateKey: dk,
        colorClass: r.completed
          ? 'bg-slate-500/15 text-slate-600 dark:text-slate-400 line-through border-slate-400/20'
          : 'bg-indigo-500/15 text-indigo-900 dark:text-indigo-200 border-indigo-500/30',
        dotColor: '#4f46e5',
      });
    }

    for (const a of alarms) {
      if (!a.enabled) continue;
      const [dk, tm] = a.dateTime.split('T');
      if (!dk) continue;
      push({
        id: `a_${a.id}`,
        kind: 'alarm',
        title: a.title,
        time: tm,
        description: a.description,
        dateKey: dk,
        colorClass: 'bg-rose-500/15 text-rose-900 dark:text-rose-200 border-rose-500/30',
        dotColor: '#e11d48',
      });
    }

    return map;
  }, [notes, reminders, alarms, todayKey, settings.lang]);

  const cells = useMemo(() => {
    if (viewMode === 'month') {
      return generateCalendarMatrix(cursorDate.getFullYear(), cursorDate.getMonth(), today);
    }
    return generateWeekDays(cursorDate, today);
  }, [viewMode, cursorDate, today]);

  const localeStr = settings.lang === 'zh' ? 'zh-CN' : settings.lang === 'en' ? 'en-US' : 'es-ES';
  const monthLabel = useMemo(() => {
    const raw = cursorDate.toLocaleDateString(localeStr, { month: 'long', year: 'numeric' });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [cursorDate, localeStr]);

  const bannerSrc =
    settings.bannerPreset === 'custom' && settings.customBannerDataUrl
      ? settings.customBannerDataUrl
      : BANNER_PRESETS[settings.bannerPreset === 'custom' ? 'crystal' : settings.bannerPreset];

  const isBannerDark =
    settings.bannerPreset === 'oled' ||
    settings.bannerPreset === 'console' ||
    (settings.bannerPreset === 'custom' && Boolean(settings.customBannerDataUrl));
  const todayCount = (entriesByDate.get(todayKey) || []).length;
  const pinnedCount = notes.filter((n) => n.pinned).length;
  const activeAlarmsCount = alarms.filter((a) => a.enabled).length;

  const navigatePrev = () => {
    onHaptic();
    if (viewMode === 'month') {
      setCursorDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth() - 1, 1));
    } else {
      setCursorDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth(), cursorDate.getDate() - 7));
    }
  };

  const navigateNext = () => {
    onHaptic();
    if (viewMode === 'month') {
      setCursorDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth() + 1, 1));
    } else {
      setCursorDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth(), cursorDate.getDate() + 7));
    }
  };

  const handleBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateBanner('custom', reader.result);
        setShowBannerPicker(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const selectedEntries = selectedDayKey ? entriesByDate.get(selectedDayKey) || [] : [];

  return (
    <div className="space-y-5">
      {/* Customizable Visual Header Banner */}
      <section className="relative rounded-2xl overflow-hidden border min-h-[196px] sm:min-h-[216px] flex flex-col justify-between" style={{ borderColor: 'var(--vico-border)' }}>
        <img
          src={bannerSrc}
          alt="VICO DAILY workspace cover"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className={`absolute inset-0 ${
            isBannerDark
              ? 'bg-gradient-to-b from-slate-950/88 via-slate-950/76 to-slate-950/62 sm:bg-gradient-to-r sm:from-slate-950/92 sm:via-slate-950/72 sm:to-slate-950/25'
              : 'bg-gradient-to-b from-white/94 via-white/86 to-white/70 sm:bg-gradient-to-r sm:from-white/94 sm:via-white/80 sm:to-white/20'
          }`}
        />

        <div className={`relative z-10 p-5 sm:p-7 flex flex-col gap-5 ${isBannerDark ? 'text-white' : 'text-slate-900'}`}>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1.5 max-w-2xl">
              <div className={`flex items-center gap-2 text-xs font-medium ${isBannerDark ? 'text-slate-300' : 'text-slate-600'}`}>
                <ShieldCheck className={`w-3.5 h-3.5 ${settings.airGap ? 'text-emerald-500' : 'text-sky-600'}`} />
                <span>{settings.airGap ? t.dashboard.privacyIsolated : t.dashboard.privacyLocal}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {settings.auth.mode === 'guest'
                    ? t.dashboard.syncGuest
                    : `${settings.auth.displayName} (${t.dashboard.syncConnected})`}
                </span>
              </div>
              <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
                {t.dashboard.bannerTitle} — {today.toLocaleDateString(localeStr, { weekday: 'long', day: 'numeric', month: 'long' })}
              </h1>
            </div>

            {canEdit && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    onHaptic();
                    setShowBannerPicker((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer backdrop-blur-md transition-colors ${
                    isBannerDark
                      ? 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                      : 'bg-white/80 text-slate-800 border-slate-300/70 hover:bg-white'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{t.dashboard.customizeBanner}</span>
                </button>

                {showBannerPicker && (
                  <div
                    className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-60 rounded-xl p-3 border shadow-2xl z-30 space-y-2"
                    style={{
                      background: 'var(--vico-surface-strong)',
                      borderColor: 'var(--vico-border)',
                      color: 'var(--vico-text)',
                    }}
                  >
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['crystal', 'oled', 'console'] as const).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            onHaptic();
                            onUpdateBanner(preset);
                            setShowBannerPicker(false);
                          }}
                          className={`rounded-lg overflow-hidden border-2 h-12 cursor-pointer ${
                            settings.bannerPreset === preset ? 'border-sky-500' : 'border-transparent opacity-80 hover:opacity-100'
                          }`}
                          aria-label={`Banner ${preset}`}
                        >
                          <img
                            src={BANNER_PRESETS[preset]}
                            alt={preset}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleBannerUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                      style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{t.dashboard.uploadBanner}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Clean unboxed single-row summary metrics */}
          <div className={`flex items-center gap-6 sm:gap-10 flex-wrap pt-2 border-t ${isBannerDark ? 'border-white/15' : 'border-slate-900/10'}`}>
            <div>
              <p className="font-mono-code text-2xl font-bold tabular-nums leading-none">{todayCount}</p>
              <p className={`text-xs mt-1 ${isBannerDark ? 'text-slate-300' : 'text-slate-600'}`}>{t.dashboard.tasksToday}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                onHaptic();
                onOpenNotes();
              }}
              className="text-left cursor-pointer hover:opacity-80"
            >
              <p className="font-mono-code text-2xl font-bold tabular-nums leading-none">{pinnedCount}</p>
              <p className={`text-xs mt-1 ${isBannerDark ? 'text-slate-300' : 'text-slate-600'}`}>{t.dashboard.pinnedNotes}</p>
            </button>
            <button
              type="button"
              onClick={() => {
                onHaptic();
                onOpenAlarms();
              }}
              className="text-left cursor-pointer hover:opacity-80"
            >
              <p className="font-mono-code text-2xl font-bold tabular-nums leading-none">{activeAlarmsCount}</p>
              <p className={`text-xs mt-1 ${isBannerDark ? 'text-slate-300' : 'text-slate-600'}`}>{t.dashboard.activeAlarms}</p>
            </button>
          </div>
        </div>
      </section>

      {/* High-Density Monthly / Weekly Calendar (Directly underneath banner, 6 visible lines per day cell) */}
      <section className="vico-glass rounded-2xl overflow-hidden">
        {/* Calendar Toolbar */}
        <div
          className="px-4 sm:px-5 py-3.5 border-b flex items-center justify-between gap-3 flex-wrap"
          style={{ borderColor: 'var(--vico-border)' }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onHaptic();
                setCursorDate(new Date());
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85 whitespace-nowrap"
              style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
            >
              {t.today}
            </button>
            <div className="flex items-center">
              <button
                type="button"
                onClick={navigatePrev}
                aria-label="Previous period"
                className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={navigateNext}
                aria-label="Next period"
                className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <h2 className="font-display font-bold text-base sm:text-lg tracking-tight whitespace-nowrap">
              {monthLabel}
            </h2>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            {/* Clean Legend (unboxed) */}
            <div className="hidden lg:flex items-center gap-3 text-[11px]" style={{ color: 'var(--vico-text-muted)' }}>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-sky-600" />
                {t.dashboard.legendNote}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-indigo-600" />
                {t.dashboard.legendReminder}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-rose-600" />
                {t.dashboard.legendAlarm}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-emerald-600" />
                {t.dashboard.legendEvent}
              </span>
            </div>

            {/* Segmented Month / Week Switch */}
            <div
              className="flex items-center p-0.5 rounded-xl border"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            >
              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  setViewMode('month');
                }}
                className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                style={
                  viewMode === 'month'
                    ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                    : { color: 'var(--vico-text-muted)' }
                }
              >
                {t.dashboard.monthView}
              </button>
              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  setViewMode('week');
                }}
                className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                style={
                  viewMode === 'week'
                    ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                    : { color: 'var(--vico-text-muted)' }
                }
              >
                {t.dashboard.weekView}
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal scroll wrapper on very small screens to keep 7-column density legible */}
        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            {/* Weekday headers */}
            <div
              className="grid grid-cols-7 border-b text-[11px] font-semibold"
              style={{ borderColor: 'var(--vico-border)', color: 'var(--vico-text-muted)' }}
            >
              {WEEKDAYS[settings.lang].map((wd) => (
                <div key={wd} className="px-2.5 py-2 text-left">
                  {wd}
                </div>
              ))}
            </div>

            {/* Calendar Day Grid — each cell renders up to 6 color-coded visible lines + "+N más" */}
            <div className="grid grid-cols-7">
              {cells.map((cell) => {
                const allItems = entriesByDate.get(cell.dateKey) || [];
                const { visible, overflow } = getDayItemsWithOverflow(allItems, 6);
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => {
                      onHaptic();
                      setSelectedDayKey(cell.dateKey);
                      setQuickTitle('');
                    }}
                    data-testid={`cal-cell-${cell.dateKey}`}
                    className={`group text-left border-b border-r p-1.5 flex flex-col gap-0.5 transition-colors cursor-pointer align-top ${
                      viewMode === 'week' ? 'min-h-[260px]' : 'min-h-[146px]'
                    } ${cell.inCurrentMonth ? '' : 'opacity-45'} hover:bg-sky-500/5`}
                    style={{ borderColor: 'var(--vico-border)' }}
                  >
                    <div className="flex items-center justify-between mb-0.5 px-0.5">
                      <span
                        className={`font-mono-code text-[11px] font-semibold tabular-nums leading-none inline-flex items-center justify-center ${
                          cell.isToday ? 'w-5 h-5 rounded-full text-white' : ''
                        }`}
                        style={cell.isToday ? { background: 'var(--vico-accent)' } : undefined}
                      >
                        {cell.dayNumber}
                      </span>
                      {allItems.length > 0 && (
                        <span className="font-mono-code text-[9px] opacity-45 tabular-nums">
                          {allItems.length}
                        </span>
                      )}
                    </div>

                    {/* Up to 6 line-by-line color-coded entries */}
                    <div className="flex flex-col gap-[2px] w-full flex-1">
                      {visible.map((entry) => (
                        <div
                          key={entry.id}
                          className={`w-full px-1.5 py-[2px] rounded text-[10px] leading-[13px] font-medium truncate border flex items-center gap-1 ${entry.colorClass}`}
                          title={`${entry.time ? entry.time + ' ' : ''}${entry.title}`}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ background: entry.dotColor }}
                            aria-hidden="true"
                          />
                          {entry.time && (
                            <span className="font-mono-code text-[9px] opacity-75 shrink-0 tabular-nums">
                              {entry.time}
                            </span>
                          )}
                          <span className="truncate">{entry.title}</span>
                        </div>
                      ))}
                      {overflow > 0 && (
                        <div
                          className="text-[10px] font-semibold px-1 pt-0.5 tabular-nums"
                          style={{ color: 'var(--vico-accent)' }}
                        >
                          +{overflow} {t.dashboard.moreItems}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Day Quick View & Fast Create Modal */}
      {selectedDayKey && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="day-modal-title"
        >
          <div className="vico-glass-strong w-full max-w-lg rounded-2xl p-6 space-y-4 max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 id="day-modal-title" className="font-display font-bold text-lg">
                  {t.dashboard.dayDetailTitle}
                </h3>
                <p className="font-mono-code text-xs tabular-nums" style={{ color: 'var(--vico-text-muted)' }}>
                  {selectedDayKey} · {selectedEntries.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDayKey(null)}
                aria-label={t.close}
                className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {selectedEntries.length === 0 ? (
                <p className="text-sm py-6 text-center" style={{ color: 'var(--vico-text-muted)' }}>
                  {t.dashboard.noEventsDay}
                </p>
              ) : (
                selectedEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl border flex items-start gap-3"
                    style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                  >
                    <div className="mt-0.5">
                      {entry.kind === 'alarm' ? (
                        <BellRing className="w-4 h-4 text-rose-500" />
                      ) : entry.kind === 'reminder' ? (
                        <Clock className="w-4 h-4 text-indigo-500" />
                      ) : (
                        <Pin className="w-4 h-4 text-sky-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold truncate">{entry.title}</p>
                        {entry.time && (
                          <span className="font-mono-code text-xs tabular-nums opacity-70">{entry.time}</span>
                        )}
                      </div>
                      {entry.description && (
                        <p className="text-xs mt-1 whitespace-pre-line opacity-80 line-clamp-3">
                          {entry.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {canEdit && (
              <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--vico-border)' }}>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    placeholder={t.notes.titlePlaceholder}
                    className="flex-1 px-3 py-2 rounded-xl text-sm border"
                    style={{
                      background: 'var(--vico-surface-subtle)',
                      borderColor: 'var(--vico-border)',
                      color: 'var(--vico-text)',
                    }}
                  />
                  <input
                    type="time"
                    value={quickTime}
                    onChange={(e) => setQuickTime(e.target.value)}
                    aria-label="Time"
                    className="w-28 px-2.5 py-2 rounded-xl text-sm border font-mono-code"
                    style={{
                      background: 'var(--vico-surface-subtle)',
                      borderColor: 'var(--vico-border)',
                      color: 'var(--vico-text)',
                    }}
                  />
                </div>
                <div className="flex gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={!quickTitle.trim()}
                    onClick={() => {
                      if (!quickTitle.trim()) return;
                      onHaptic();
                      onQuickCreateNote(selectedDayKey, quickTitle.trim());
                      setQuickTitle('');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-45"
                    style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.dashboard.quickAddNote}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!quickTitle.trim()}
                    onClick={() => {
                      if (!quickTitle.trim()) return;
                      onHaptic();
                      onQuickCreateReminder(selectedDayKey, quickTitle.trim(), quickTime);
                      setQuickTitle('');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45"
                    style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.dashboard.quickAddReminder}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
