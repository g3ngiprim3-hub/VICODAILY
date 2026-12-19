import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Edit3,
  Eye,
  EyeOff,
  Filter,
  Layers,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AttachmentSyncStatus,
  LangCode,
  NoteAttachment,
  NoteColorId,
  NoteItem,
  ThemeId,
} from '../types';
import type { Translations } from '../data/i18n';
import { generateId } from '../utils/core';
import { ALARM_TONES, playAlarmTone, stopAlarmTone } from '../utils/audio';
import {
  filterAndSortNotes,
  formatByteSize,
  getNoteSizeBytes,
  localizeNoteCategory,
  localizeNoteColor,
  type ItemSortMode,
  type NotesExtraFilter,
} from '../utils/sortAndSearch';
import { AttachmentsPanel } from './AttachmentsPanel';
import { EmojiPickerButton } from './EmojiPickerButton';

export const NOTE_TEXT_COLORS = [
  { id: 'default', label: 'Default', hex: '' },
  { id: 'slate', label: 'Slate', hex: '#0f172a' },
  { id: 'sky', label: 'Sky', hex: '#0284c7' },
  { id: 'indigo', label: 'Indigo', hex: '#4f46e5' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'amber', label: 'Amber', hex: '#d97706' },
  { id: 'rose', label: 'Rose', hex: '#e11d48' },
  { id: 'violet', label: 'Violet', hex: '#7c3aed' },
];

export const NOTE_COLORS: Record<
  NoteColorId,
  { label: string; swatch: string; lightBg: string; darkBg: string; border: string }
> = {
  sky: {
    label: 'Cian',
    swatch: '#0ea5e9',
    lightBg: 'rgba(224, 242, 254, 0.88)',
    darkBg: 'rgba(12, 74, 110, 0.42)',
    border: 'rgba(14, 165, 233, 0.34)',
  },
  indigo: {
    label: 'Índigo',
    swatch: '#6366f1',
    lightBg: 'rgba(224, 231, 255, 0.88)',
    darkBg: 'rgba(49, 46, 129, 0.45)',
    border: 'rgba(99, 102, 241, 0.34)',
  },
  emerald: {
    label: 'Menta',
    swatch: '#10b981',
    lightBg: 'rgba(209, 250, 229, 0.88)',
    darkBg: 'rgba(6, 78, 59, 0.44)',
    border: 'rgba(16, 185, 129, 0.34)',
  },
  amber: {
    label: 'Ámbar',
    swatch: '#f59e0b',
    lightBg: 'rgba(254, 243, 199, 0.90)',
    darkBg: 'rgba(120, 53, 15, 0.44)',
    border: 'rgba(245, 158, 11, 0.34)',
  },
  rose: {
    label: 'Rosa',
    swatch: '#f43f5e',
    lightBg: 'rgba(255, 228, 230, 0.90)',
    darkBg: 'rgba(136, 19, 55, 0.44)',
    border: 'rgba(244, 63, 94, 0.36)',
  },
};

const CATEGORIES = ['Trabajo', 'Producto', 'Personal', 'Ideas', 'Privado'];

interface NotesViewProps {
  t: Translations;
  lang: LangCode;
  theme: ThemeId;
  notes: NoteItem[];
  showAllFloating: boolean;
  canEdit: boolean;
  canSyncCloud?: boolean;
  autoSyncMedia?: boolean;
  defaultAttachmentStatus?: AttachmentSyncStatus;
  isAttachmentsLoading?: boolean;
  focusedNoteId: string | null;
  onClearFocus: () => void;
  onSaveNote: (note: NoteItem) => void;
  onDeleteNote: (id: string) => void;
  onToggleFloat: (id: string) => void;
  onToggleAllFloating: () => void;
  onSyncNoteAttachment?: (noteId: string, attId: string) => void;
  onRetryAttachmentSync?: () => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const NotesView: React.FC<NotesViewProps> = ({
  t,
  lang,
  theme,
  notes,
  showAllFloating,
  canEdit,
  canSyncCloud = false,
  autoSyncMedia = false,
  defaultAttachmentStatus = 'local',
  isAttachmentsLoading = false,
  focusedNoteId,
  onClearFocus,
  onSaveNote,
  onDeleteNote,
  onToggleFloat,
  onToggleAllFloating,
  onSyncNoteAttachment,
  onRetryAttachmentSync,
  onNotify,
  onHaptic,
}) => {
  const isDark = theme !== 'crystal';
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [sortMode, setSortMode] = useState<ItemSortMode>('date_desc');
  const [extraFilter, setExtraFilter] = useState<NotesExtraFilter>('all');
  const [editing, setEditing] = useState<NoteItem | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);

  useEffect(() => {
    if (!focusedNoteId) return;
    const el = document.querySelector(`[data-testid="note-card-${focusedNoteId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedNoteId]);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Trabajo');
  const [tagsRaw, setTagsRaw] = useState('');
  const [color, setColor] = useState<NoteColorId>('sky');
  const [emoji, setEmoji] = useState<string | undefined>(undefined);
  const [textColor, setTextColor] = useState<string>('');
  const [toneId, setToneId] = useState<string>('');
  const [pinned, setPinned] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [attachments, setAttachments] = useState<NoteAttachment[]>([]);
  const [formError, setFormError] = useState('');

  const openNew = () => {
    onHaptic();
    setEditing(null);
    setTitle('');
    setContent('');
    setCategory(selectedCat === 'ALL' ? 'Trabajo' : selectedCat);
    setTagsRaw('');
    setColor('sky');
    setEmoji(undefined);
    setTextColor('');
    setToneId('');
    setPinned(false);
    setDate('');
    setTime('');
    setAttachments([]);
    setFormError('');
    setIsComposerOpen(true);
  };

  const openEdit = (note: NoteItem) => {
    onHaptic();
    setEditing(note);
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category);
    setTagsRaw(note.tags.join(', '));
    setColor(note.color);
    setEmoji(note.emoji);
    setTextColor(note.textColor || '');
    setToneId(note.toneId || '');
    setPinned(note.pinned);
    setDate(note.date || '');
    setTime(note.time || '');
    setAttachments(note.attachments || []);
    setFormError('');
    setIsComposerOpen(true);
    if (focusedNoteId === note.id) onClearFocus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) {
      setFormError(t.notes.titlePlaceholder);
      return;
    }

    // Enforce max 10 pinned notes per category
    if (pinned) {
      const pinnedInCat = notes.filter(
        (n) => n.pinned && n.category === category && n.id !== editing?.id
      ).length;
      if (pinnedInCat >= 10) {
        onNotify(t.notes.pinLimitReached);
        setFormError(t.notes.pinLimitReached);
        return;
      }
    }

    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const now = Date.now();
    const next: NoteItem = editing
      ? {
          ...editing,
          title: title.trim() || content.trim().slice(0, 36),
          content: content.trim(),
          category,
          tags,
          color,
          emoji: emoji || undefined,
          textColor: textColor || undefined,
          toneId: toneId || undefined,
          pinned,
          date: date || undefined,
          time: time || undefined,
          attachments,
          updatedAt: now,
        }
      : {
          id: generateId('note'),
          title: title.trim() || content.trim().slice(0, 36),
          content: content.trim(),
          category,
          tags,
          color,
          emoji: emoji || undefined,
          textColor: textColor || undefined,
          toneId: toneId || undefined,
          pinned,
          date: date || undefined,
          time: time || undefined,
          attachments,
          floating: false,
          createdAt: now,
          updatedAt: now,
        };

    onHaptic();
    onSaveNote(next);
    setIsComposerOpen(false);
    setEditing(null);
  };

  const handleTogglePin = (note: NoteItem) => {
    if (!canEdit) return;
    if (!note.pinned) {
      const pinnedInCat = notes.filter((n) => n.pinned && n.category === note.category).length;
      if (pinnedInCat >= 10) {
        onNotify(t.notes.pinLimitReached);
        return;
      }
    }
    onHaptic();
    onSaveNote({ ...note, pinned: !note.pinned, updatedAt: Date.now() });
  };

  const categories = useMemo(() => {
    const set = new Set<string>(CATEGORIES);
    notes.forEach((n) => set.add(n.category));
    return Array.from(set);
  }, [notes]);

  const filtered = useMemo(() => {
    return filterAndSortNotes(notes, {
      search,
      category: selectedCat,
      extraFilter,
      sortMode,
    });
  }, [notes, selectedCat, search, extraFilter, sortMode]);

  const pinnedNotes = filtered.filter((n) => n.pinned);
  const otherNotes = filtered.filter((n) => !n.pinned);
  const floatingCount = notes.filter((n) => n.floating).length;

  const formatShortDate = (ts?: number) => {
    if (!ts) return '';
    try {
      const locale = lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'es-ES';
      return new Date(ts).toLocaleDateString(locale, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  const renderCard = (note: NoteItem) => {
    const palette = NOTE_COLORS[note.color] || NOTE_COLORS.sky;
    const isFocused = focusedNoteId === note.id;
    const sizeLabel = formatByteSize(getNoteSizeBytes(note));
    const displayDate = note.date || formatShortDate(sortMode === 'modified_desc' ? note.updatedAt : note.createdAt);
    return (
      <article
        key={note.id}
        data-testid={`note-card-${note.id}`}
        className={`rounded-2xl p-4 border flex flex-col gap-3 transition-all ${
          isFocused ? 'ring-2 ring-sky-500 scale-[1.01]' : ''
        }`}
        style={{
          background: isDark ? palette.darkBg : palette.lightBg,
          borderColor: palette.border,
          backdropFilter: 'blur(12px)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3
              className="font-display font-bold text-base leading-snug break-words"
              style={note.textColor ? { color: note.textColor } : undefined}
            >
              {note.emoji && (
                <span className="mr-1.5 inline-block" aria-hidden="true">
                  {note.emoji}
                </span>
              )}
              {note.title}
            </h3>
            <p className="text-[11px] mt-0.5 opacity-70 tabular-nums">
              {localizeNoteCategory(note.category, lang)}
              {displayDate ? ` · ${displayDate}` : ''}
              {note.time ? ` ${note.time}` : ''}
              {` · ${sizeLabel}`}
              {note.tags.length > 0 ? ` · ${note.tags.map((tg) => `#${tg}`).join(' ')}` : ''}
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => handleTogglePin(note)}
              aria-label={`Pin ${note.title}`}
              aria-pressed={note.pinned}
              className={`p-1.5 rounded-lg cursor-pointer transition-opacity ${
                note.pinned ? 'opacity-100 text-sky-600 dark:text-sky-300' : 'opacity-45 hover:opacity-100'
              }`}
            >
              <Pin className="w-4 h-4" />
            </button>
          )}
        </div>

        <p
          className="text-sm leading-relaxed whitespace-pre-line break-words opacity-90 flex-1"
          style={note.textColor ? { color: note.textColor } : undefined}
        >
          {note.content}
        </p>

        {/* Attachments preview & status */}
        {(isAttachmentsLoading || (note.attachments && note.attachments.length > 0)) && (
          <AttachmentsPanel
            t={t}
            lang={lang}
            targetType="note"
            attachments={note.attachments || []}
            mode="view"
            compact
            canEdit={false}
            isLoading={isAttachmentsLoading}
            defaultSyncStatus={defaultAttachmentStatus}
            canSyncCloud={canSyncCloud}
            autoSyncMedia={autoSyncMedia}
            onSyncAttachment={
              onSyncNoteAttachment ? (attId) => onSyncNoteAttachment(note.id, attId) : undefined
            }
            onRetrySync={onRetryAttachmentSync}
            onNotify={onNotify}
            onHaptic={onHaptic}
          />
        )}

        {/* Card Action Footer */}
        <div className="pt-2 border-t border-black/10 dark:border-white/10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onHaptic();
              onToggleFloat(note.id);
            }}
            aria-label={`${t.notes.floatBtn} ${note.title}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
            style={
              note.floating
                ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                : { background: 'rgba(15,23,42,0.08)' }
            }
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{note.floating ? t.notes.floatingActive : t.notes.floatBtn}</span>
          </button>

          {canEdit && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => openEdit(note)}
                aria-label={`${t.edit} ${note.title}`}
                className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  onDeleteNote(note.id);
                }}
                aria-label={`${t.delete} ${note.title}`}
                className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
            {t.notes.title}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--vico-text-muted)' }}>
            {t.notes.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Master Toggle for all floating notes */}
          <button
            type="button"
            onClick={() => {
              onHaptic();
              onToggleAllFloating();
            }}
            aria-pressed={!showAllFloating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer whitespace-nowrap"
            style={{
              background: 'var(--vico-surface)',
              borderColor: 'var(--vico-border)',
            }}
          >
            {showAllFloating ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span>
              {showAllFloating ? t.notes.hideAllFloating : t.notes.showAllFloating}
              {floatingCount > 0 ? ` (${floatingCount})` : ''}
            </span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
            >
              <Plus className="w-4 h-4" />
              <span>{t.notes.newNote}</span>
            </button>
          )}
        </div>
      </div>

      {/* Search, Sort & Category Filter */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.search}
              aria-label={t.search}
              className="w-full pl-9 pr-3 py-2 rounded-xl text-sm border"
              style={{
                background: 'var(--vico-surface)',
                borderColor: 'var(--vico-border)',
                color: 'var(--vico-text)',
              }}
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium" style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}>
              <ArrowUpDown className="w-3.5 h-3.5 opacity-65 shrink-0" />
              <span className="sr-only">{t.sortAndFilter.sortLabel}</span>
              <select
                value={sortMode}
                data-testid="notes-sort-select"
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
                <option value="modified_desc">{t.sortAndFilter.modifiedDesc}</option>
                <option value="size_desc">{t.sortAndFilter.sizeDesc}</option>
                <option value="title_asc">{t.sortAndFilter.titleAsc}</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium" style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}>
              <Filter className="w-3.5 h-3.5 opacity-65 shrink-0" />
              <span className="sr-only">{t.sortAndFilter.filterLabel}</span>
              <select
                value={extraFilter}
                data-testid="notes-filter-select"
                aria-label={t.sortAndFilter.filterLabel}
                onChange={(e) => {
                  onHaptic();
                  setExtraFilter(e.target.value as NotesExtraFilter);
                }}
                className="bg-transparent text-xs font-semibold cursor-pointer focus:outline-none"
                style={{ color: 'var(--vico-text)' }}
              >
                <option value="all">{t.sortAndFilter.all}</option>
                <option value="pinned">{t.sortAndFilter.pinnedOnly}</option>
                <option value="floating">{t.sortAndFilter.floatingOnly}</option>
                <option value="with_attachments">{t.sortAndFilter.withAttachments}</option>
              </select>
            </label>
          </div>
        </div>

        <div
          className="flex items-center gap-1 p-1 rounded-xl border overflow-x-auto no-scrollbar max-w-full w-fit"
          style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
        >
          <button
            type="button"
            onClick={() => {
              onHaptic();
              setSelectedCat('ALL');
            }}
            className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={
              selectedCat === 'ALL'
                ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                : { color: 'var(--vico-text-muted)' }
            }
          >
            {t.all} ({notes.length})
          </button>
          {categories.map((cat) => {
            const count = notes.filter((n) => n.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  onHaptic();
                  setSelectedCat(cat);
                }}
                className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={
                  selectedCat === cat
                    ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                    : { color: 'var(--vico-text-muted)' }
                }
              >
                {localizeNoteCategory(cat, lang)} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="vico-glass rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm" style={{ color: 'var(--vico-text-muted)' }}>
            {search || extraFilter !== 'all' || selectedCat !== 'ALL'
              ? t.sortAndFilter.noMatches
              : t.notes.emptyState}
          </p>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {(search || extraFilter !== 'all' || selectedCat !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  setSearch('');
                  setSelectedCat('ALL');
                  setExtraFilter('all');
                }}
                className="px-4 py-2 rounded-xl text-sm font-medium border cursor-pointer"
                style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface)' }}
              >
                {t.sortAndFilter.resetFilters}
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={openNew}
                className="px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer"
                style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
              >
                {t.notes.newNote}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {pinnedNotes.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-semibold" style={{ color: 'var(--vico-text-muted)' }}>
                {t.notes.pinnedSection} · {pinnedNotes.length}
                {selectedCat !== 'ALL' ? '/10' : ''}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {pinnedNotes.map(renderCard)}
              </div>
            </div>
          )}

          {otherNotes.length > 0 && (
            <div className="space-y-3">
              {pinnedNotes.length > 0 && (
                <h2 className="text-xs font-semibold" style={{ color: 'var(--vico-text-muted)' }}>
                  {t.notes.otherSection} · {otherNotes.length}
                </h2>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {otherNotes.map(renderCard)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Note Create / Edit Modal */}
      {isComposerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="note-composer-title"
        >
          <form
            onSubmit={handleSubmit}
            className="vico-glass-strong w-full max-w-xl rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="note-composer-title" className="font-display font-bold text-lg">
                {editing ? t.edit : t.notes.newNote}
              </h2>
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                aria-label={t.close}
                className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <p className="text-xs font-medium text-rose-500" role="alert">
                {formError}
              </p>
            )}

            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setFormError('');
              }}
              placeholder={t.notes.titlePlaceholder}
              aria-label={t.notes.titlePlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold border"
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
                color: 'var(--vico-text)',
              }}
            />

            <textarea
              rows={5}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                setFormError('');
              }}
              placeholder={t.notes.contentPlaceholder}
              aria-label={t.notes.contentPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm border resize-y"
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
                color: 'var(--vico-text)',
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1" htmlFor="note-cat-select" style={{ color: 'var(--vico-text-muted)' }}>
                  {t.notes.categoryLabel}
                </label>
                <select
                  id="note-cat-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-sm border"
                  style={{
                    background: 'var(--vico-surface-subtle)',
                    borderColor: 'var(--vico-border)',
                    color: 'var(--vico-text)',
                  }}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {localizeNoteCategory(c, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" htmlFor="note-date-input" style={{ color: 'var(--vico-text-muted)' }}>
                  {t.notes.dateOptional}
                </label>
                <input
                  id="note-date-input"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-sm border font-mono-code"
                  style={{
                    background: 'var(--vico-surface-subtle)',
                    borderColor: 'var(--vico-border)',
                    color: 'var(--vico-text)',
                  }}
                />
              </div>
            </div>

            <input
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder={t.notes.tagsPlaceholder}
              aria-label={t.notes.tagsPlaceholder}
              className="w-full px-3.5 py-2 rounded-xl text-sm border"
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
                color: 'var(--vico-text)',
              }}
            />

            {/* 5 Elegant Colors + Emoji Picker + Pin */}
            <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="flex items-center gap-2" role="radiogroup" aria-label="Note color">
                  {(Object.keys(NOTE_COLORS) as NoteColorId[]).map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setColor(cid)}
                      aria-label={localizeNoteColor(cid, lang)}
                      aria-checked={color === cid}
                      role="radio"
                      className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                        color === cid ? 'scale-125 ring-2 ring-offset-2 ring-sky-500' : 'opacity-75 hover:opacity-100'
                      }`}
                      style={{ background: NOTE_COLORS[cid].swatch }}
                    />
                  ))}
                </div>

                <EmojiPickerButton
                  value={emoji}
                  onChange={setEmoji}
                  lang={lang}
                  disabled={!canEdit}
                  onHaptic={onHaptic}
                  testId="note-emoji-picker-btn"
                />
              </div>

              <button
                type="button"
                onClick={() => setPinned((p) => !p)}
                aria-pressed={pinned}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                style={
                  pinned
                    ? { background: 'var(--vico-accent-soft)', borderColor: 'var(--vico-accent)', color: 'var(--vico-accent)' }
                    : { borderColor: 'var(--vico-border)' }
                }
              >
                <Pin className="w-3.5 h-3.5" />
                <span>{t.notes.pinnedSection}</span>
              </button>
            </div>

            {/* Text Color & Sound Tone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <span className="block text-xs font-medium" style={{ color: 'var(--vico-text-muted)' }}>
                  {t.dashboard.textColorLabel}
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {NOTE_TEXT_COLORS.map((tc) => {
                    const active = textColor === tc.hex;
                    return (
                      <button
                        key={tc.id}
                        type="button"
                        onClick={() => {
                          onHaptic();
                          setTextColor(tc.hex);
                        }}
                        aria-label={tc.label}
                        aria-pressed={active}
                        className={`w-6 h-6 rounded-full border cursor-pointer transition-transform ${
                          active ? 'scale-115 ring-2 ring-offset-1 ring-sky-500' : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{
                          background: tc.hex || 'var(--vico-text)',
                          borderColor: 'var(--vico-border)',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="note-tone-select"
                  className="block text-xs font-medium"
                  style={{ color: 'var(--vico-text-muted)' }}
                >
                  {t.dashboard.soundTypeLabel}
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    id="note-tone-select"
                    value={toneId}
                    onChange={(e) => {
                      setToneId(e.target.value);
                      stopAlarmTone();
                      if (e.target.value) playAlarmTone(e.target.value, false);
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded-xl text-xs border"
                    style={{
                      background: 'var(--vico-surface-subtle)',
                      borderColor: 'var(--vico-border)',
                      color: 'var(--vico-text)',
                    }}
                  >
                    <option value="">—</option>
                    {ALARM_TONES.map((tone) => (
                      <option key={tone.id} value={tone.id}>
                        {tone.name[lang]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <AttachmentsPanel
              t={t}
              lang={lang}
              targetType="note"
              attachments={attachments}
              mode="edit"
              canEdit={canEdit}
              isLoading={isAttachmentsLoading}
              defaultSyncStatus={defaultAttachmentStatus}
              canSyncCloud={canSyncCloud}
              autoSyncMedia={autoSyncMedia}
              onChange={setAttachments}
              onRetrySync={onRetryAttachmentSync}
              onNotify={onNotify}
              onHaptic={onHaptic}
            />

            <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--vico-border)' }}>
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                className="px-4 py-2 rounded-xl text-sm font-medium border cursor-pointer"
                style={{ borderColor: 'var(--vico-border)' }}
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-sm font-semibold cursor-pointer"
                style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
              >
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
