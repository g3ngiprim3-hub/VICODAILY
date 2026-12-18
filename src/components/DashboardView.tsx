import React, { useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  Link2,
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
  CalendarCellMediaImage,
  CalendarCellMediaLink,
  NoteAttachment,
  NoteItem,
  ReminderItem,
} from '../types';
import type { Translations } from '../data/i18n';
import { BANNER_PRESETS } from '../data/seedData';
import { inferAttachmentKind } from '../utils/attachments';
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

const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;

function extractMediaFromItem(
  attachments?: NoteAttachment[],
  text?: string
): { images: CalendarCellMediaImage[]; links: CalendarCellMediaLink[] } {
  const images: CalendarCellMediaImage[] = [];
  const links: CalendarCellMediaLink[] = [];
  const seenUrls = new Set<string>();

  if (Array.isArray(attachments)) {
    for (const att of attachments) {
      const kind = inferAttachmentKind(att);
      if (kind === 'image' && att.dataUrl) {
        images.push({
          id: att.id,
          name: att.name || 'image',
          src: att.dataUrl,
        });
      } else if (kind === 'link') {
        const rawUrl = (att.url || att.dataUrl || '').trim();
        if (rawUrl && !seenUrls.has(rawUrl)) {
          seenUrls.add(rawUrl);
          links.push({
            id: att.id,
            name: att.name || rawUrl,
            url: rawUrl,
          });
        }
      }
    }
  }

  if (text) {
    const matches = text.match(URL_REGEX);
    if (matches) {
      matches.forEach((raw, idx) => {
        const cleaned = raw.replace(/[),.;:!?]+$/, '');
        if (cleaned && !seenUrls.has(cleaned)) {
          seenUrls.add(cleaned);
          links.push({
            id: `text_link_${idx}_${cleaned.slice(0, 16)}`,
            name: cleaned,
            url: cleaned,
          });
        }
      });
    }
  }

  return { images, links };
}

function renderEntryKindIcon(kind: CalendarCellEntry['kind'], className = 'w-3 h-3 shrink-0') {
  switch (kind) {
    case 'note':
      return <Pin className={`${className} text-sky-600 dark:text-sky-300`} aria-hidden="true" />;
    case 'reminder':
      return <Clock className={`${className} text-indigo-600 dark:text-indigo-300`} aria-hidden="true" />;
    case 'alarm':
      return <BellRing className={`${className} text-rose-600 dark:text-rose-300`} aria-hidden="true" />;
    case 'event':
    default:
      return <CalendarDays className={`${className} text-emerald-600 dark:text-emerald-300`} aria-hidden="true" />;
  }
}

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
  const [hoveredCellImage, setHoveredCellImage] = useState<{
    dateKey: string;
    src: string;
    title: string;
    kind: CalendarCellEntry['kind'];
    totalImages: number;
  } | null>(null);
  const [hoveredEntryLink, setHoveredEntryLink] = useState<{
    dateKey: string;
    entryId: string;
    links: CalendarCellMediaLink[];
  } | null>(null);
  const [modalLightboxSrc, setModalLightboxSrc] = useState<{ src: string; name: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const today = useMemo(() => new Date(), []);
  const todayKey = formatLocalDateKey(today);

  // Combine notes, reminders, alarms & events into a high-density date map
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
      const media = extractMediaFromItem(n.attachments, n.content);
      push({
        id: `n_${n.id}`,
        kind: n.pinned ? 'note' : 'event',
        title:
          n.title ||
          (settings.lang === 'zh' ? '笔记' : settings.lang === 'en' ? 'Note' : 'Nota'),
        emoji: n.emoji,
        description: n.content,
        dateKey: dk,
        colorClass: n.pinned
          ? 'bg-sky-500/15 text-sky-900 dark:text-sky-200 border-sky-500/30'
          : 'bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-emerald-500/30',
        dotColor: n.pinned ? '#0284c7' : '#059669',
        images: media.images,
        links: media.links,
      });
    }

    for (const r of reminders) {
      const [dk, tm] = r.dateTime.split('T');
      if (!dk) continue;
      const media = extractMediaFromItem(r.attachments, r.description);
      push({
        id: `r_${r.id}`,
        kind: 'reminder',
        title: r.title,
        emoji: r.emoji,
        time: tm,
        description: r.description,
        dateKey: dk,
        colorClass: r.completed
          ? 'bg-slate-500/15 text-slate-600 dark:text-slate-400 line-through border-slate-400/20'
          : 'bg-indigo-500/15 text-indigo-900 dark:text-indigo-200 border-indigo-500/30',
        dotColor: '#4f46e5',
        images: media.images,
        links: media.links,
      });
    }

    for (const a of alarms) {
      if (!a.enabled) continue;
      const [dk, tm] = a.dateTime.split('T');
      if (!dk) continue;
      const media = extractMediaFromItem(a.attachments, a.description);
      push({
        id: `a_${a.id}`,
        kind: 'alarm',
        title: a.title,
        emoji: a.emoji,
        time: tm,
        description: a.description,
        dateKey: dk,
        colorClass: 'bg-rose-500/15 text-rose-900 dark:text-rose-200 border-rose-500/30',
        dotColor: '#e11d48',
        images: media.images,
        links: media.links,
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
    (settings.bannerPreset === 'custom' && settings.customBannerDataUrl
      ? settings.customBannerDataUrl
      : BANNER_PRESETS[settings.bannerPreset === 'custom' ? 'crystal' : settings.bannerPreset]) ||
    BANNER_PRESETS.crystal;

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
        {bannerSrc && (
          <img
            src={bannerSrc}
            alt="VICO DAILY workspace cover"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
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

      {/* High-Density Monthly / Weekly Calendar */}
      <section className="vico-glass rounded-2xl">
        {/* Calendar Toolbar */}
        <div
          className="px-4 sm:px-5 py-3.5 border-b flex items-center justify-between gap-3 flex-wrap rounded-t-2xl"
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
            {/* Icon-coded Legend (unboxed) */}
            <div className="hidden lg:flex items-center gap-3.5 text-[11px]" style={{ color: 'var(--vico-text-muted)' }}>
              <span className="inline-flex items-center gap-1">
                <Pin className="w-3 h-3 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                {t.dashboard.legendNote}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                {t.dashboard.legendReminder}
              </span>
              <span className="inline-flex items-center gap-1">
                <BellRing className="w-3 h-3 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                {t.dashboard.legendAlarm}
              </span>
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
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
        <div className="overflow-x-auto rounded-b-2xl">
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

            {/* Calendar Day Grid — each cell renders distinct icons, small image thumbnails (full-cell hover), and link icons (full-URL hover) */}
            <div className="grid grid-cols-7">
              {cells.map((cell, cellIdx) => {
                const allItems = entriesByDate.get(cell.dateKey) || [];
                const { visible, overflow } = getDayItemsWithOverflow(allItems, 6);
                const colIdx = cellIdx % 7;
                const activeCellImage =
                  hoveredCellImage && hoveredCellImage.dateKey === cell.dateKey ? hoveredCellImage : null;
                const hasLinkHoverInCell =
                  hoveredEntryLink && hoveredEntryLink.dateKey === cell.dateKey;

                return (
                  <div
                    key={cell.dateKey}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      onHaptic();
                      setSelectedDayKey(cell.dateKey);
                      setQuickTitle('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onHaptic();
                        setSelectedDayKey(cell.dateKey);
                        setQuickTitle('');
                      }
                    }}
                    data-testid={`cal-cell-${cell.dateKey}`}
                    className={`relative group text-left border-b border-r p-1.5 flex flex-col gap-0.5 transition-colors cursor-pointer align-top ${
                      viewMode === 'week' ? 'min-h-[260px]' : 'min-h-[146px]'
                    } ${cell.inCurrentMonth ? '' : 'opacity-45'} ${
                      hasLinkHoverInCell || activeCellImage ? 'z-30' : 'z-0'
                    } hover:bg-sky-500/5`}
                    style={{ borderColor: 'var(--vico-border)' }}
                  >
                    {/* Full-cell image preview overlay on thumbnail hover */}
                    {activeCellImage && activeCellImage.src && (
                      <div
                        className="absolute inset-0 z-30 rounded-lg overflow-hidden pointer-events-none shadow-2xl border-2"
                        style={{ borderColor: 'var(--vico-accent)', background: 'var(--vico-surface-strong)' }}
                      >
                        <img
                          src={activeCellImage.src}
                          alt={activeCellImage.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 px-2 py-1.5 bg-gradient-to-t from-black/90 via-black/60 to-transparent text-white flex items-center gap-1.5">
                          {renderEntryKindIcon(activeCellImage.kind, 'w-3 h-3 shrink-0 !text-white')}
                          <span className="text-[10px] font-semibold truncate flex-1">
                            {activeCellImage.title}
                          </span>
                          {activeCellImage.totalImages > 1 && (
                            <span className="font-mono-code text-[9px] opacity-85 shrink-0 tabular-nums">
                              +{activeCellImage.totalImages - 1}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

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

                    {/* Up to 6 line-by-line icon- & color-coded entries */}
                    <div className="flex flex-col gap-[2px] w-full flex-1">
                      {visible.map((entry) => {
                        const imgs = entry.images || [];
                        const lnks = entry.links || [];
                        const firstImg = imgs[0];
                        const firstLink = lnks[0];
                        const isLinkHovered =
                          hoveredEntryLink?.dateKey === cell.dateKey &&
                          hoveredEntryLink?.entryId === entry.id;

                        return (
                          <div
                            key={entry.id}
                            className={`relative w-full px-1.5 py-[2px] rounded text-[10px] leading-[13px] font-medium border flex items-center gap-1 ${entry.colorClass}`}
                            title={`${entry.time ? entry.time + ' ' : ''}${entry.title}`}
                          >
                            {renderEntryKindIcon(entry.kind, 'w-2.5 h-2.5 shrink-0')}
                            {entry.time && (
                              <span className="font-mono-code text-[9px] opacity-75 shrink-0 tabular-nums">
                                {entry.time}
                              </span>
                            )}
                            {entry.emoji && (
                              <span className="shrink-0 leading-none" aria-hidden="true">
                                {entry.emoji}
                              </span>
                            )}
                            <span className="truncate flex-1 min-w-0">{entry.title}</span>

                            {/* Small Image Thumbnail (expands to full cell size on hover) */}
                            {firstImg && firstImg.src && (
                              <span
                                role="img"
                                aria-label={firstImg.name}
                                tabIndex={0}
                                onClick={(e) => e.stopPropagation()}
                                onMouseEnter={() =>
                                  setHoveredCellImage({
                                    dateKey: cell.dateKey,
                                    src: firstImg.src,
                                    title: entry.title,
                                    kind: entry.kind,
                                    totalImages: imgs.length,
                                  })
                                }
                                onMouseLeave={() => setHoveredCellImage(null)}
                                onFocus={() =>
                                  setHoveredCellImage({
                                    dateKey: cell.dateKey,
                                    src: firstImg.src,
                                    title: entry.title,
                                    kind: entry.kind,
                                    totalImages: imgs.length,
                                  })
                                }
                                onBlur={() => setHoveredCellImage(null)}
                                className="relative inline-flex items-center shrink-0 rounded-[3px] overflow-hidden border border-black/15 dark:border-white/25 cursor-zoom-in"
                              >
                                <img
                                  src={firstImg.src}
                                  alt={firstImg.name}
                                  referrerPolicy="no-referrer"
                                  className="w-4 h-3.5 object-cover block"
                                />
                                {imgs.length > 1 && (
                                  <span className="px-0.5 text-[8px] font-mono-code font-bold bg-black/70 text-white leading-none py-[2px]">
                                    +{imgs.length - 1}
                                  </span>
                                )}
                              </span>
                            )}

                            {/* Link Icon (reveals full link URL on hover) */}
                            {firstLink && (
                              <div className="relative shrink-0 inline-flex items-center">
                                <a
                                  href={firstLink.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={firstLink.url}
                                  title={firstLink.url}
                                  onClick={(e) => e.stopPropagation()}
                                  onMouseEnter={() =>
                                    setHoveredEntryLink({
                                      dateKey: cell.dateKey,
                                      entryId: entry.id,
                                      links: lnks,
                                    })
                                  }
                                  onMouseLeave={() => setHoveredEntryLink(null)}
                                  onFocus={() =>
                                    setHoveredEntryLink({
                                      dateKey: cell.dateKey,
                                      entryId: entry.id,
                                      links: lnks,
                                    })
                                  }
                                  onBlur={() => setHoveredEntryLink(null)}
                                  className="inline-flex items-center justify-center p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/15 text-current"
                                >
                                  <Link2 className="w-2.5 h-2.5" />
                                </a>

                                {isLinkHovered && (
                                  <div
                                    className={`absolute bottom-full mb-1.5 z-50 w-64 max-w-[75vw] p-2 rounded-lg border shadow-2xl pointer-events-none space-y-1 ${
                                      colIdx >= 5 ? 'right-0' : colIdx <= 1 ? 'left-0' : 'right-0'
                                    }`}
                                    style={{
                                      background: 'var(--vico-surface-strong)',
                                      borderColor: 'var(--vico-border-strong)',
                                      color: 'var(--vico-text)',
                                    }}
                                  >
                                    {lnks.map((lnk) => (
                                      <div key={lnk.id} className="flex items-start gap-1.5">
                                        <ExternalLink className="w-3 h-3 text-sky-500 shrink-0 mt-0.5" />
                                        <span className="font-mono-code text-[10px] leading-snug break-all select-all">
                                          {lnk.url}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {overflow > 0 && (
                        <div
                          className="text-[10px] font-semibold px-1 pt-0.5 tabular-nums"
                          style={{ color: 'var(--vico-accent)' }}
                        >
                          +{overflow} {t.dashboard.moreItems}
                        </div>
                      )}
                    </div>
                  </div>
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
                      {renderEntryKindIcon(entry.kind, 'w-4 h-4')}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold truncate">
                          {entry.emoji && (
                            <span className="mr-1.5" aria-hidden="true">
                              {entry.emoji}
                            </span>
                          )}
                          {entry.title}
                        </p>
                        {entry.time && (
                          <span className="font-mono-code text-xs tabular-nums opacity-70">{entry.time}</span>
                        )}
                      </div>
                      {entry.description && (
                        <p className="text-xs whitespace-pre-line opacity-80 line-clamp-3">
                          {entry.description}
                        </p>
                      )}
                      {entry.images && entry.images.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap pt-1">
                          {entry.images.map((img) => (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() => setModalLightboxSrc({ src: img.src, name: img.name })}
                              className="w-12 h-12 rounded-lg overflow-hidden border cursor-zoom-in hover:opacity-90"
                              style={{ borderColor: 'var(--vico-border)' }}
                              title={img.name}
                            >
                              <img
                                src={img.src}
                                alt={img.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                      {entry.links && entry.links.length > 0 && (
                        <div className="space-y-1 pt-0.5">
                          {entry.links.map((lnk) => (
                            <a
                              key={lnk.id}
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 text-[11px] font-mono-code text-sky-600 dark:text-sky-400 hover:underline break-all"
                            >
                              <Link2 className="w-3 h-3 shrink-0" />
                              <span>{lnk.url}</span>
                            </a>
                          ))}
                        </div>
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

      {/* Lightbox for Modal Image Thumbnails */}
      {modalLightboxSrc && modalLightboxSrc.src && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setModalLightboxSrc(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-w-2xl max-h-[85vh] rounded-2xl overflow-hidden border border-white/20 bg-black">
            <button
              type="button"
              onClick={() => setModalLightboxSrc(null)}
              aria-label={t.close}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={modalLightboxSrc.src}
              alt={modalLightboxSrc.name}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[82vh] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};

