import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BellRing,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Pin,
  Play,
  Plus,
  ShieldCheck,
  Square,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AlarmItem,
  AlarmRepeatType,
  AppSettings,
  AttachmentSyncStatus,
  CalendarCellEntry,
  CalendarCellMediaImage,
  CalendarCellMediaLink,
  LangCode,
  NoteAttachment,
  NoteColorId,
  NoteItem,
  ReminderItem,
} from '../types';
import type { Translations } from '../data/i18n';
import { BANNER_PRESETS } from '../data/seedData';
import { inferAttachmentKind } from '../utils/attachments';
import { ALARM_TONES, playAlarmTone, stopAlarmTone } from '../utils/audio';
import { normalizeCustomDays } from '../utils/alarmsSync';
import {
  formatLocalDateKey,
  generateCalendarMatrix,
  generateId,
  generateWeekDays,
  getDayItemsWithOverflow,
} from '../utils/core';
import { AttachmentsPanel } from './AttachmentsPanel';
import { EmojiPickerButton } from './EmojiPickerButton';
import { NOTE_COLORS, NOTE_TEXT_COLORS } from './NotesView';
import { WheelPicker } from './WheelPicker';

interface DashboardViewProps {
  t: Translations;
  settings: AppSettings;
  notes: NoteItem[];
  reminders: ReminderItem[];
  alarms: AlarmItem[];
  canEdit: boolean;
  canSyncCloud?: boolean;
  autoSyncMedia?: boolean;
  defaultAttachmentStatus?: AttachmentSyncStatus;
  onUpdateBanner: (preset: AppSettings['bannerPreset'], customDataUrl?: string) => void;
  onQuickCreateNote: (dateKey: string, title: string) => void;
  onQuickCreateReminder: (dateKey: string, title: string, time: string) => void;
  onSaveNote?: (note: NoteItem) => void;
  onSaveAlarm?: (alarm: AlarmItem) => void;
  onSaveReminder?: (rem: ReminderItem) => void;
  onRetryAttachmentSync?: () => void;
  onNotify?: (msg: string) => void;
  onOpenNotes: () => void;
  onOpenAlarms: () => void;
  onHaptic: () => void;
}

const WEEKDAYS: Record<AppSettings['lang'], string[]> = {
  es: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  zh: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
};

const QUICK_TIMES = ['08:00', '09:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'];
const NOTE_CATEGORIES = ['Trabajo', 'Producto', 'Personal', 'Ideas', 'Privado'];
const DEFAULT_DAY_MODAL_WIDTH = 376;
const MIN_DAY_MODAL_WIDTH = 280;
const WEEKDAY_OPTIONS: Array<{ day: number; label: Record<LangCode, string> }> = [
  { day: 1, label: { es: 'Lun', en: 'Mon', zh: '一' } },
  { day: 2, label: { es: 'Mar', en: 'Tue', zh: '二' } },
  { day: 3, label: { es: 'Mié', en: 'Wed', zh: '三' } },
  { day: 4, label: { es: 'Jue', en: 'Thu', zh: '四' } },
  { day: 5, label: { es: 'Vie', en: 'Fri', zh: '五' } },
  { day: 6, label: { es: 'Sáb', en: 'Sat', zh: '六' } },
  { day: 0, label: { es: 'Dom', en: 'Sun', zh: '日' } },
];

function addDaysToDateKey(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(y || 2026, (m || 1) - 1, (d || 1) + delta);
  return formatLocalDateKey(dt);
}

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
  canSyncCloud = false,
  autoSyncMedia = false,
  defaultAttachmentStatus = 'local',
  onUpdateBanner,
  onQuickCreateNote,
  onQuickCreateReminder,
  onSaveNote,
  onSaveAlarm,
  onSaveReminder,
  onRetryAttachmentSync,
  onNotify,
  onOpenNotes,
  onOpenAlarms,
  onHaptic,
}) => {
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() => new Date().getFullYear());
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [dayModalTab, setDayModalTab] = useState<'agenda' | 'alarm' | 'reminder'>('agenda');
  const [showBannerPicker, setShowBannerPicker] = useState(false);

  // Full Note draft inside Agenda modal
  const [quickTitle, setQuickTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState('Trabajo');
  const [noteTagsRaw, setNoteTagsRaw] = useState('');
  const [noteDate, setNoteDate] = useState('');
  const [quickTime, setQuickTime] = useState('10:00');
  const [noteColor, setNoteColor] = useState<NoteColorId>('sky');
  const [noteTextColor, setNoteTextColor] = useState('');
  const [noteEmoji, setNoteEmoji] = useState<string | undefined>(undefined);
  const [noteToneId, setNoteToneId] = useState<string>(ALARM_TONES[0].id);
  const [notePinned, setNotePinned] = useState(true);
  const [noteAttachments, setNoteAttachments] = useState<NoteAttachment[]>([]);

  // Alarm & Reminder draft inside Calendar modal
  const [schTitle, setSchTitle] = useState('');
  const [schDesc, setSchDesc] = useState('');
  const [schDateTime, setSchDateTime] = useState('2026-12-18T10:00');
  const [schToneId, setSchToneId] = useState(ALARM_TONES[0].id);
  const [schEmoji, setSchEmoji] = useState<string | undefined>(undefined);
  const [schRepeat, setSchRepeat] = useState<AlarmRepeatType>('once');
  const [schCustomDays, setSchCustomDays] = useState<number[]>(() => [new Date().getDay()]);
  const [schAttachments, setSchAttachments] = useState<NoteAttachment[]>([]);
  const [showWheelInModal, setShowWheelInModal] = useState(false);
  const [playingTone, setPlayingTone] = useState<string | null>(null);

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
  const [modalWidth, setModalWidth] = useState<number>(DEFAULT_DAY_MODAL_WIDTH);
  const titleTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = titleTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [quickTitle, selectedDayKey, dayModalTab, modalWidth]);

  const startModalHorizontalResize = (side: 'left' | 'right') => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = modalWidth;
    const maxW = Math.max(MIN_DAY_MODAL_WIDTH, Math.min(920, window.innerWidth - 24));

    const handleMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const delta = side === 'right' ? dx * 2 : -dx * 2;
      const next = Math.max(MIN_DAY_MODAL_WIDTH, Math.min(maxW, Math.round(startWidth + delta)));
      setModalWidth(next);
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = 'ew-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const today = useMemo(() => new Date(), []);
  const todayKey = formatLocalDateKey(today);
  const calendarScrollRef = useRef<HTMLDivElement | null>(null);
  const lastCenteredModeRef = useRef<string | null>(null);

  useEffect(() => {
    const modeStamp = `${viewMode}:${todayKey}`;
    if (lastCenteredModeRef.current === modeStamp) return;

    const rafId = window.requestAnimationFrame(() => {
      const wrapper = calendarScrollRef.current;
      if (!wrapper) return;
      const todayEl = wrapper.querySelector<HTMLElement>(`[data-testid="cal-cell-${todayKey}"]`);
      if (!todayEl) return;

      const isMobileOrTablet = window.innerWidth < 1024;
      const overflowsHorizontally = wrapper.scrollWidth > wrapper.clientWidth + 4;
      if (!isMobileOrTablet && !overflowsHorizontally) {
        lastCenteredModeRef.current = modeStamp;
        return;
      }

      if (overflowsHorizontally) {
        const elRect = todayEl.getBoundingClientRect();
        const wrapRect = wrapper.getBoundingClientRect();
        const targetLeft =
          wrapper.scrollLeft + (elRect.left - wrapRect.left) - (wrapper.clientWidth - elRect.width) / 2;
        wrapper.scrollTo({ left: Math.max(0, targetLeft), behavior: 'auto' });
      }

      if (isMobileOrTablet) {
        todayEl.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'center' });
      }
      lastCenteredModeRef.current = modeStamp;
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [viewMode, todayKey]);

  const openDayModal = (dateKey: string) => {
    onHaptic();
    stopAlarmTone();
    setPlayingTone(null);
    setSelectedDayKey(dateKey);
    setDayModalTab('agenda');
    setQuickTitle('');
    setNoteContent('');
    setNoteTagsRaw('');
    setNoteDate(dateKey);
    setQuickTime('10:00');
    setNoteColor('sky');
    setNoteTextColor('');
    setNoteEmoji(undefined);
    setNoteToneId(ALARM_TONES[0].id);
    setNotePinned(true);
    setNoteAttachments([]);
    setSchTitle('');
    setSchDesc('');
    setSchDateTime(`${dateKey}T10:00`);
    setSchToneId(ALARM_TONES[0].id);
    setSchEmoji(undefined);
    setSchRepeat('once');
    setSchCustomDays([new Date().getDay()]);
    setSchAttachments([]);
    setShowWheelInModal(false);
  };

  const closeDayModal = () => {
    stopAlarmTone();
    setPlayingTone(null);
    setSelectedDayKey(null);
  };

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

  const monthNames = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const raw = new Date(2026, idx, 1).toLocaleDateString(localeStr, { month: 'short' });
      return raw.charAt(0).toUpperCase() + raw.slice(1);
    });
  }, [localeStr]);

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
            <div className="relative">
              <button
                type="button"
                data-testid="calendar-month-picker-trigger"
                onClick={() => {
                  onHaptic();
                  setPickerYear(cursorDate.getFullYear());
                  setMonthPickerOpen((v) => !v);
                }}
                aria-haspopup="dialog"
                aria-expanded={monthPickerOpen}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl hover:bg-sky-500/10 cursor-pointer transition-colors"
              >
                <span className="font-display font-bold text-base sm:text-lg tracking-tight whitespace-nowrap">
                  {monthLabel}
                </span>
                <ChevronDown
                  className={`w-4 h-4 opacity-70 transition-transform ${monthPickerOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {monthPickerOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setMonthPickerOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    role="dialog"
                    aria-label={t.dashboard.selectMonthTitle}
                    data-testid="calendar-month-picker-popover"
                    className="absolute left-0 top-full mt-2 z-40 w-72 rounded-2xl p-3.5 border shadow-2xl space-y-3"
                    style={{
                      background: 'var(--vico-surface-strong)',
                      borderColor: 'var(--vico-border-strong)',
                      color: 'var(--vico-text)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        aria-label={t.dashboard.prevYear}
                        disabled={pickerYear <= 2025}
                        onClick={() => {
                          onHaptic();
                          setPickerYear((y) => Math.max(2025, y - 1));
                        }}
                        className="p-1.5 rounded-lg border cursor-pointer disabled:opacity-35 hover:opacity-80"
                        style={{ borderColor: 'var(--vico-border)' }}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="font-mono-code font-bold text-base tabular-nums">
                        {pickerYear}
                      </span>
                      <button
                        type="button"
                        aria-label={t.dashboard.nextYear}
                        disabled={pickerYear >= 2090}
                        onClick={() => {
                          onHaptic();
                          setPickerYear((y) => Math.min(2090, y + 1));
                        }}
                        className="p-1.5 rounded-lg border cursor-pointer disabled:opacity-35 hover:opacity-80"
                        style={{ borderColor: 'var(--vico-border)' }}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {monthNames.map((mName, idx) => {
                        const isActive =
                          cursorDate.getFullYear() === pickerYear && cursorDate.getMonth() === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            data-testid={`month-picker-btn-${idx}`}
                            onClick={() => {
                              onHaptic();
                              setCursorDate(new Date(pickerYear, idx, 1));
                              setViewMode('month');
                              setMonthPickerOpen(false);
                            }}
                            className="py-2 px-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors"
                            style={
                              isActive
                                ? {
                                    background: 'var(--vico-accent)',
                                    color: 'var(--vico-accent-fg)',
                                    borderColor: 'var(--vico-accent)',
                                  }
                                : {
                                    background: 'var(--vico-surface-subtle)',
                                    borderColor: 'var(--vico-border)',
                                  }
                            }
                          >
                            {mName}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t" style={{ borderColor: 'var(--vico-border)' }}>
                      <button
                        type="button"
                        onClick={() => {
                          onHaptic();
                          const now = new Date();
                          setCursorDate(now);
                          setPickerYear(now.getFullYear());
                          setMonthPickerOpen(false);
                        }}
                        className="text-xs font-semibold cursor-pointer hover:underline"
                        style={{ color: 'var(--vico-accent)' }}
                      >
                        {t.today}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMonthPickerOpen(false)}
                        className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
                      >
                        {t.close}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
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
        <div ref={calendarScrollRef} className="overflow-x-auto rounded-b-2xl">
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
                    onClick={() => openDayModal(cell.dateKey)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openDayModal(cell.dateKey);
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

      {/* Day Quick View & Full Create Modal (Agenda / Alarm / Reminder) */}
      {selectedDayKey && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="day-modal-title"
          onClick={closeDayModal}
        >
          <div
            className="relative flex flex-col"
            style={{
              width: `${modalWidth}px`,
              maxWidth: 'calc(100vw - 24px)',
              maxHeight: 'min(74vh, 560px)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Left Horizontal Resize Handle */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize left"
              onPointerDown={startModalHorizontalResize('left')}
              onDoubleClick={() => setModalWidth(DEFAULT_DAY_MODAL_WIDTH)}
              className="group absolute -left-1.5 top-4 bottom-4 w-3 cursor-ew-resize touch-none z-20 flex items-center justify-center"
            >
              <span className="w-1 h-9 rounded-full bg-white/30 group-hover:bg-sky-400 transition-colors" />
            </div>

            {/* Right Horizontal Resize Handle */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize right"
              onPointerDown={startModalHorizontalResize('right')}
              onDoubleClick={() => setModalWidth(DEFAULT_DAY_MODAL_WIDTH)}
              className="group absolute -right-1.5 top-4 bottom-4 w-3 cursor-ew-resize touch-none z-20 flex items-center justify-center"
            >
              <span className="w-1 h-9 rounded-full bg-white/30 group-hover:bg-sky-400 transition-colors" />
            </div>

            <div
              className="vico-glass-strong w-full rounded-2xl p-2.5 sm:p-3 space-y-2 flex flex-col overflow-hidden border"
              style={{ borderColor: 'var(--vico-border-strong)', maxHeight: 'min(74vh, 560px)' }}
            >
            {/* Header + 3 Direct Tabs */}
            <div className="space-y-1.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 id="day-modal-title" className="font-display font-bold text-sm leading-tight truncate">
                    {t.dashboard.dayDetailTitle}
                  </h3>
                  <p className="font-mono-code text-[10px] tabular-nums" style={{ color: 'var(--vico-text-muted)' }}>
                    {selectedDayKey} · {selectedEntries.length}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeDayModal}
                  aria-label={t.close}
                  className="p-1 rounded-lg hover:opacity-75 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div
                className="grid grid-cols-3 gap-0.5 p-0.5 rounded-xl border"
                style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                role="tablist"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={dayModalTab === 'agenda'}
                  data-testid="day-modal-tab-agenda"
                  onClick={() => {
                    onHaptic();
                    setDayModalTab('agenda');
                  }}
                  className="min-h-[28px] px-1.5 py-0.5 rounded-lg text-[10px] font-semibold cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
                  style={
                    dayModalTab === 'agenda'
                      ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                      : { color: 'var(--vico-text-muted)' }
                  }
                >
                  <CalendarDays className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t.dashboard.agendaTab}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={dayModalTab === 'alarm'}
                  data-testid="day-modal-tab-alarm"
                  onClick={() => {
                    onHaptic();
                    setDayModalTab('alarm');
                    setSchDateTime(`${selectedDayKey}T${quickTime || '10:00'}`);
                  }}
                  className="min-h-[28px] px-1.5 py-0.5 rounded-lg text-[10px] font-semibold cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
                  style={
                    dayModalTab === 'alarm'
                      ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                      : { color: 'var(--vico-text-muted)' }
                  }
                >
                  <BellRing className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t.dashboard.alarmTab}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={dayModalTab === 'reminder'}
                  data-testid="day-modal-tab-reminder"
                  onClick={() => {
                    onHaptic();
                    setDayModalTab('reminder');
                    setSchDateTime(`${selectedDayKey}T${quickTime || '10:00'}`);
                  }}
                  className="min-h-[28px] px-1.5 py-0.5 rounded-lg text-[10px] font-semibold cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
                  style={
                    dayModalTab === 'reminder'
                      ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                      : { color: 'var(--vico-text-muted)' }
                  }
                >
                  <Clock className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t.dashboard.reminderTab}</span>
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 pr-1">
              {dayModalTab === 'agenda' ? (
                <>
                  {/* Existing entries on this date */}
                  <div className="space-y-2">
                    {selectedEntries.length === 0 ? (
                      <p className="text-xs py-3 text-center rounded-xl border border-dashed" style={{ color: 'var(--vico-text-muted)', borderColor: 'var(--vico-border)' }}>
                        {t.dashboard.noEventsDay}
                      </p>
                    ) : (
                      selectedEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="p-2.5 rounded-xl border flex items-start gap-2.5"
                          style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                        >
                          <div className="mt-0.5">
                            {renderEntryKindIcon(entry.kind, 'w-4 h-4')}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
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
                              <p className="text-xs whitespace-pre-line opacity-80 line-clamp-2">
                                {entry.description}
                              </p>
                            )}
                            {entry.images && entry.images.length > 0 && (
                              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                                {entry.images.map((img) =>
                                  img.src ? (
                                    <button
                                      key={img.id}
                                      type="button"
                                      onClick={() => setModalLightboxSrc({ src: img.src, name: img.name })}
                                      className="w-10 h-10 rounded-lg overflow-hidden border cursor-zoom-in hover:opacity-90"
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
                                  ) : null
                                )}
                              </div>
                            )}
                            {entry.links && entry.links.length > 0 && (
                              <div className="space-y-0.5">
                                {entry.links.map((lnk) => (
                                  <a
                                    key={lnk.id}
                                    href={lnk.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1 text-[11px] font-mono-code text-sky-600 dark:text-sky-400 hover:underline break-all"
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

                  {/* Full Note Composer inside Agenda Tab */}
                  {canEdit && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!quickTitle.trim() && !noteContent.trim()) return;
                        onHaptic();
                        stopAlarmTone();
                        setPlayingTone(null);
                        const finalTitle = quickTitle.trim() || noteContent.trim().slice(0, 36);
                        if (onSaveNote) {
                          const now = Date.now();
                          onSaveNote({
                            id: generateId('note'),
                            title: finalTitle,
                            content: noteContent.trim(),
                            category: noteCategory,
                            tags: noteTagsRaw
                              .split(',')
                              .map((s) => s.trim().toLowerCase())
                              .filter(Boolean),
                            color: noteColor,
                            textColor: noteTextColor || undefined,
                            toneId: noteToneId || undefined,
                            emoji: noteEmoji || undefined,
                            pinned: notePinned,
                            date: noteDate || selectedDayKey,
                            time: quickTime || undefined,
                            attachments: noteAttachments,
                            createdAt: now,
                            updatedAt: now,
                          });
                        } else {
                          onQuickCreateNote(noteDate || selectedDayKey, finalTitle);
                        }
                        setQuickTitle('');
                        setNoteContent('');
                        setNoteTagsRaw('');
                        setNoteEmoji(undefined);
                        setNoteAttachments([]);
                      }}
                      className="pt-2 border-t space-y-1.5"
                      style={{ borderColor: 'var(--vico-border)' }}
                    >
                      <h4 className="font-display font-bold text-[11px]">{t.dashboard.quickAddNote}</h4>

                      {/* Quick Date & Time Click Chips */}
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="text-[10px] font-semibold opacity-70 mr-0.5">{t.dashboard.quickDateLabel}:</span>
                          {[
                            { label: selectedDayKey, key: selectedDayKey },
                            { label: '+1d', key: addDaysToDateKey(selectedDayKey, 1) },
                            { label: '+2d', key: addDaysToDateKey(selectedDayKey, 2) },
                            { label: '+7d', key: addDaysToDateKey(selectedDayKey, 7) },
                          ].map((opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => {
                                onHaptic();
                                setNoteDate(opt.key);
                              }}
                              className="px-1.5 py-0.5 rounded-md text-[10px] font-mono-code font-semibold border cursor-pointer"
                              style={
                                (noteDate || selectedDayKey) === opt.key
                                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'var(--vico-accent)' }
                                  : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
                              }
                            >
                              {opt.label}
                            </button>
                          ))}
                          <input
                            type="date"
                            value={noteDate || selectedDayKey}
                            max="2090-12-31"
                            onChange={(e) => setNoteDate(e.target.value)}
                            className="px-1.5 py-0.5 rounded-md text-[10px] border font-mono-code"
                            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)', color: 'var(--vico-text)' }}
                          />
                        </div>

                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="text-[10px] font-semibold opacity-70 mr-0.5">{t.dashboard.quickTimeLabel}:</span>
                          {QUICK_TIMES.map((tm) => (
                            <button
                              key={tm}
                              type="button"
                              onClick={() => {
                                onHaptic();
                                setQuickTime(tm);
                              }}
                              className="px-1.5 py-0.5 rounded-md text-[10px] font-mono-code font-semibold border cursor-pointer"
                              style={
                                quickTime === tm
                                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'var(--vico-accent)' }
                                  : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
                              }
                            >
                              {tm}
                            </button>
                          ))}
                          <input
                            type="time"
                            value={quickTime}
                            onChange={(e) => setQuickTime(e.target.value)}
                            aria-label="Time"
                            className="px-1.5 py-0.5 rounded-md text-[10px] border font-mono-code"
                            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)', color: 'var(--vico-text)' }}
                          />
                        </div>
                      </div>

                      <textarea
                        ref={titleTextareaRef}
                        rows={1}
                        value={quickTitle}
                        onChange={(e) => setQuickTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                          }
                        }}
                        placeholder={t.notes.titlePlaceholder}
                        className="w-full px-2.5 py-1 rounded-lg text-xs font-semibold border resize-none overflow-hidden leading-snug"
                        style={{
                          background: 'var(--vico-surface-subtle)',
                          borderColor: 'var(--vico-border)',
                          color: noteTextColor || 'var(--vico-text)',
                        }}
                      />

                      <textarea
                        rows={2}
                        value={noteContent}
                        onChange={(e) => setNoteContent(e.target.value)}
                        placeholder={t.notes.contentPlaceholder}
                        className="w-full px-2.5 py-1 rounded-lg text-xs border resize-y leading-snug min-h-[40px]"
                        style={{
                          background: 'var(--vico-surface-subtle)',
                          borderColor: 'var(--vico-border)',
                          color: noteTextColor || 'var(--vico-text)',
                        }}
                      />

                      <div className="grid grid-cols-2 gap-1.5 min-w-0">
                        <select
                          value={noteCategory}
                          onChange={(e) => setNoteCategory(e.target.value)}
                          aria-label={t.notes.categoryLabel}
                          className="w-full min-w-0 px-2 py-1 rounded-lg text-[11px] border"
                          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)', color: 'var(--vico-text)' }}
                        >
                          {NOTE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={noteTagsRaw}
                          onChange={(e) => setNoteTagsRaw(e.target.value)}
                          placeholder={settings.lang === 'es' ? 'etiqueta con comas' : t.notes.tagsPlaceholder}
                          aria-label={settings.lang === 'es' ? 'etiqueta con comas' : t.notes.tagsPlaceholder}
                          title={settings.lang === 'es' ? 'etiqueta con comas' : t.notes.tagsPlaceholder}
                          className="w-full min-w-0 px-2 py-1 rounded-lg text-[11px] border"
                          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)', color: 'var(--vico-text)' }}
                        />
                      </div>

                      {/* Note Color + Emoji Icon + Pin Icon */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1 flex-wrap min-w-0">
                          <span className="text-[10px] font-semibold opacity-70 mr-0.5">{t.dashboard.noteColorLabel}:</span>
                          {(Object.keys(NOTE_COLORS) as NoteColorId[]).map((cid) => (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => setNoteColor(cid)}
                              aria-label={NOTE_COLORS[cid].label}
                              aria-pressed={noteColor === cid}
                              className={`w-3.5 h-3.5 rounded-full cursor-pointer transition-transform ${
                                noteColor === cid ? 'scale-110 ring-1 ring-offset-1 ring-sky-500' : 'opacity-75 hover:opacity-100'
                              }`}
                              style={{ background: NOTE_COLORS[cid].swatch }}
                            />
                          ))}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <EmojiPickerButton
                            value={noteEmoji}
                            onChange={setNoteEmoji}
                            lang={settings.lang}
                            disabled={!canEdit}
                            onHaptic={onHaptic}
                            testId="agenda-note-emoji-btn"
                            iconOnly
                          />
                          <button
                            type="button"
                            onClick={() => setNotePinned((p) => !p)}
                            aria-pressed={notePinned}
                            aria-label={t.notes.pinnedSection}
                            title={t.notes.pinnedSection}
                            className="inline-flex items-center justify-center w-7 h-7 p-0 rounded-lg border cursor-pointer"
                            style={
                              notePinned
                                ? { background: 'var(--vico-accent-soft)', borderColor: 'var(--vico-accent)', color: 'var(--vico-accent)' }
                                : { borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }
                            }
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Text Color + Sound Type */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                        <div className="flex items-center gap-1 flex-wrap min-w-0">
                          <span className="text-[10px] font-semibold opacity-70 mr-0.5">{t.dashboard.textColorLabel}:</span>
                          {NOTE_TEXT_COLORS.map((tc) => (
                            <button
                              key={tc.id}
                              type="button"
                              onClick={() => {
                                onHaptic();
                                setNoteTextColor(tc.hex);
                              }}
                              aria-label={tc.label}
                              aria-pressed={noteTextColor === tc.hex}
                              className={`w-3.5 h-3.5 rounded-full border cursor-pointer transition-transform ${
                                noteTextColor === tc.hex ? 'scale-110 ring-1 ring-offset-1 ring-sky-500' : 'opacity-80 hover:opacity-100'
                              }`}
                              style={{ background: tc.hex || 'var(--vico-text)', borderColor: 'var(--vico-border)' }}
                            />
                          ))}
                        </div>

                        <div className="flex items-center gap-1 min-w-0 flex-1 max-w-full">
                          <Volume2 className="w-3 h-3 opacity-70 shrink-0" />
                          <select
                            value={noteToneId}
                            onChange={(e) => setNoteToneId(e.target.value)}
                            aria-label={t.dashboard.soundTypeLabel}
                            className="flex-1 min-w-0 px-2 py-1 rounded-lg text-[11px] border truncate"
                            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)', color: 'var(--vico-text)' }}
                          >
                            {ALARM_TONES.map((tone) => (
                              <option key={tone.id} value={tone.id}>
                                {tone.name[settings.lang]}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handlePreviewTone(noteToneId)}
                            aria-label={playingTone === noteToneId ? t.alarms.stopTone : t.alarms.previewTone}
                            className="p-1 rounded-lg border cursor-pointer hover:opacity-80 shrink-0"
                            style={{ borderColor: 'var(--vico-border)' }}
                          >
                            {playingTone === noteToneId ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>

                      <AttachmentsPanel
                        t={t}
                        lang={settings.lang}
                        targetType="note"
                        attachments={noteAttachments}
                        mode="edit"
                        compact
                        iconOnlyToolbar
                        canEdit={canEdit}
                        defaultSyncStatus={defaultAttachmentStatus}
                        canSyncCloud={canSyncCloud}
                        autoSyncMedia={autoSyncMedia}
                        onChange={setNoteAttachments}
                        onRetrySync={onRetryAttachmentSync}
                        onNotify={onNotify}
                        onHaptic={onHaptic}
                      />

                      <div className="flex justify-end gap-2">
                        <button
                          type="submit"
                          disabled={!quickTitle.trim() && !noteContent.trim()}
                          data-testid="day-modal-save-note-btn"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-45"
                          style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{t.dashboard.saveNoteBtn}</span>
                        </button>
                      </div>
                    </form>
                  )}
                </>
              ) : (
                /* Alarm / Reminder Complete Form inside Calendar Modal */
                canEdit && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!schTitle.trim()) return;
                      onHaptic();
                      stopAlarmTone();
                      setPlayingTone(null);
                      const now = Date.now();
                      const cleanCustomDays =
                        schRepeat === 'custom' ? normalizeCustomDays(schCustomDays) : undefined;
                      if (dayModalTab === 'alarm' && onSaveAlarm) {
                        onSaveAlarm({
                          id: generateId('alm'),
                          title: schTitle.trim(),
                          description: schDesc.trim(),
                          dateTime: schDateTime,
                          toneId: schToneId,
                          emoji: schEmoji || undefined,
                          enabled: true,
                          repeat: schRepeat,
                          ...(cleanCustomDays ? { customDays: cleanCustomDays } : {}),
                          attachments: schAttachments,
                          createdAt: now,
                          updatedAt: now,
                        });
                      } else if (dayModalTab === 'reminder') {
                        if (onSaveReminder) {
                          onSaveReminder({
                            id: generateId('rem'),
                            title: schTitle.trim(),
                            description: schDesc.trim(),
                            dateTime: schDateTime,
                            toneId: schToneId,
                            emoji: schEmoji || undefined,
                            completed: false,
                            triggered: false,
                            repeat: schRepeat,
                            ...(cleanCustomDays ? { customDays: cleanCustomDays } : {}),
                            attachments: schAttachments,
                            createdAt: now,
                            updatedAt: now,
                          });
                        } else {
                          const [dk, tm] = schDateTime.split('T');
                          onQuickCreateReminder(dk || selectedDayKey, schTitle.trim(), tm || '10:00');
                        }
                      }
                      setSchTitle('');
                      setSchDesc('');
                      setSchEmoji(undefined);
                      setSchAttachments([]);
                      setDayModalTab('agenda');
                    }}
                    className="space-y-2"
                  >
                    {/* Quick Date & Time Presets */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-semibold opacity-70">{t.dashboard.quickDateLabel}:</span>
                        {[
                          { label: selectedDayKey, key: selectedDayKey },
                          { label: '+1d', key: addDaysToDateKey(selectedDayKey, 1) },
                          { label: '+7d', key: addDaysToDateKey(selectedDayKey, 7) },
                        ].map((opt) => {
                          const curDk = schDateTime.split('T')[0];
                          const curTm = schDateTime.split('T')[1] || '10:00';
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => {
                                onHaptic();
                                setSchDateTime(`${opt.key}T${curTm}`);
                              }}
                              className="px-2 py-1 rounded-lg text-[11px] font-mono-code font-semibold border cursor-pointer"
                              style={
                                curDk === opt.key
                                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'var(--vico-accent)' }
                                  : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
                              }
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                        <input
                          type="datetime-local"
                          value={schDateTime}
                          max="2090-12-31T23:59"
                          onChange={(e) => setSchDateTime(e.target.value)}
                          className="px-2 py-1 rounded-lg text-[11px] border font-mono-code"
                          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)', color: 'var(--vico-text)' }}
                        />
                      </div>

                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="text-[11px] font-semibold opacity-70 mr-1">{t.dashboard.quickTimeLabel}:</span>
                        {QUICK_TIMES.map((tm) => {
                          const curDk = schDateTime.split('T')[0] || selectedDayKey;
                          const curTm = schDateTime.split('T')[1];
                          return (
                            <button
                              key={tm}
                              type="button"
                              onClick={() => {
                                onHaptic();
                                setSchDateTime(`${curDk}T${tm}`);
                              }}
                              className="px-2 py-0.5 rounded-lg text-[11px] font-mono-code font-semibold border cursor-pointer"
                              style={
                                curTm === tm
                                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'var(--vico-accent)' }
                                  : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
                              }
                            >
                              {tm}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onHaptic();
                          setShowWheelInModal((v) => !v);
                        }}
                        className="text-[11px] font-semibold cursor-pointer hover:underline"
                        style={{ color: 'var(--vico-accent)' }}
                      >
                        {showWheelInModal ? t.dashboard.hideWheelBtn : t.dashboard.openWheelBtn}
                      </button>

                      {showWheelInModal && (
                        <WheelPicker
                          value={schDateTime}
                          labels={{
                            year: t.alarms.year,
                            month: t.alarms.month,
                            day: t.alarms.day,
                            hour: t.alarms.hour,
                            minute: t.alarms.minute,
                          }}
                          onChange={setSchDateTime}
                          onTick={onHaptic}
                        />
                      )}
                    </div>

                    <div className="flex gap-1.5 items-center min-w-0">
                      <input
                        type="text"
                        value={schTitle}
                        onChange={(e) => setSchTitle(e.target.value)}
                        placeholder={dayModalTab === 'alarm' ? t.alarms.newAlarm : t.alarms.newReminder}
                        className="flex-1 min-w-0 px-2.5 py-1 rounded-lg text-xs font-semibold border"
                        style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)', color: 'var(--vico-text)' }}
                      />
                      <EmojiPickerButton
                        value={schEmoji}
                        onChange={setSchEmoji}
                        lang={settings.lang}
                        disabled={!canEdit}
                        onHaptic={onHaptic}
                        testId={`day-modal-${dayModalTab}-emoji-btn`}
                        iconOnly
                      />
                    </div>

                    <input
                      type="text"
                      value={schDesc}
                      onChange={(e) => setSchDesc(e.target.value)}
                      placeholder={t.links.descPlaceholder}
                      className="w-full px-2.5 py-1 rounded-lg text-xs border"
                      style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)', color: 'var(--vico-text)' }}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 min-w-0">
                      <select
                        value={schRepeat}
                        onChange={(e) => setSchRepeat(e.target.value as AlarmRepeatType)}
                        aria-label={t.alarms.repeatLabel}
                        className="w-full min-w-0 px-2 py-1 rounded-lg text-[11px] border"
                        style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)', color: 'var(--vico-text)' }}
                      >
                        <option value="once">{t.alarms.repeatOnce}</option>
                        <option value="daily">{t.alarms.repeatDaily}</option>
                        <option value="weekdays">{t.alarms.repeatWeekdays}</option>
                        <option value="weekly">{t.alarms.repeatWeekly}</option>
                        <option value="custom">{t.alarms.repeatCustom}</option>
                      </select>

                      <div className="flex items-center gap-1 min-w-0">
                        <Volume2 className="w-3 h-3 opacity-70 shrink-0" />
                        <select
                          value={schToneId}
                          onChange={(e) => setSchToneId(e.target.value)}
                          aria-label={t.alarms.toneLabel}
                          className="flex-1 min-w-0 px-2 py-1 rounded-lg text-[11px] border truncate"
                          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)', color: 'var(--vico-text)' }}
                        >
                          {ALARM_TONES.map((tone) => (
                            <option key={tone.id} value={tone.id}>
                              {tone.name[settings.lang]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handlePreviewTone(schToneId)}
                          aria-label={playingTone === schToneId ? t.alarms.stopTone : t.alarms.previewTone}
                          className="p-1 rounded-lg border cursor-pointer hover:opacity-80 shrink-0"
                          style={{ borderColor: 'var(--vico-border)' }}
                        >
                          {playingTone === schToneId ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>

                    {schRepeat === 'custom' && (
                      <div className="grid grid-cols-7 gap-1.5">
                        {WEEKDAY_OPTIONS.map((opt) => {
                          const active = schCustomDays.includes(opt.day);
                          return (
                            <button
                              key={opt.day}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                onHaptic();
                                setSchCustomDays((prev) =>
                                  prev.includes(opt.day)
                                    ? prev.length > 1
                                      ? prev.filter((d) => d !== opt.day)
                                      : prev
                                    : normalizeCustomDays([...prev, opt.day])
                                );
                              }}
                              className="min-h-[34px] rounded-lg text-xs font-semibold border cursor-pointer"
                              style={
                                active
                                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'var(--vico-accent)' }
                                  : { background: 'var(--vico-surface-subtle)', color: 'var(--vico-text-muted)', borderColor: 'var(--vico-border)' }
                              }
                            >
                              {opt.label[settings.lang]}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <AttachmentsPanel
                      t={t}
                      lang={settings.lang}
                      targetType={dayModalTab === 'alarm' ? 'alarm' : 'reminder'}
                      attachments={schAttachments}
                      mode="edit"
                      compact
                      iconOnlyToolbar
                      canEdit={canEdit}
                      defaultSyncStatus={defaultAttachmentStatus}
                      canSyncCloud={canSyncCloud}
                      autoSyncMedia={autoSyncMedia}
                      onChange={setSchAttachments}
                      onRetrySync={onRetryAttachmentSync}
                      onNotify={onNotify}
                      onHaptic={onHaptic}
                    />

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={!schTitle.trim()}
                        data-testid={`day-modal-save-${dayModalTab}-btn`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-45"
                        style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                          {dayModalTab === 'alarm' ? t.dashboard.saveAlarmBtn : t.dashboard.saveReminderBtn}
                        </span>
                      </button>
                    </div>
                  </form>
                )
              )}
            </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Lightbox for Modal Image Thumbnails */}
      {modalLightboxSrc && modalLightboxSrc.src && typeof document !== 'undefined' && createPortal(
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
        </div>,
        document.body
      )}
    </div>
  );
};

