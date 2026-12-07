import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Paperclip,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { NoteAttachment, NoteColorId, NoteItem, ThemeId } from '../types';
import type { Translations } from '../data/i18n';
import { generateId } from '../utils/core';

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
  theme: ThemeId;
  notes: NoteItem[];
  showAllFloating: boolean;
  canEdit: boolean;
  focusedNoteId: string | null;
  onClearFocus: () => void;
  onSaveNote: (note: NoteItem) => void;
  onDeleteNote: (id: string) => void;
  onToggleFloat: (id: string) => void;
  onToggleAllFloating: () => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const NotesView: React.FC<NotesViewProps> = ({
  t,
  theme,
  notes,
  showAllFloating,
  canEdit,
  focusedNoteId,
  onClearFocus,
  onSaveNote,
  onDeleteNote,
  onToggleFloat,
  onToggleAllFloating,
  onNotify,
  onHaptic,
}) => {
  const isDark = theme !== 'crystal';
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [editing, setEditing] = useState<NoteItem | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Trabajo');
  const [tagsRaw, setTagsRaw] = useState('');
  const [color, setColor] = useState<NoteColorId>('sky');
  const [pinned, setPinned] = useState(false);
  const [date, setDate] = useState('');
  const [attachments, setAttachments] = useState<NoteAttachment[]>([]);
  const [formError, setFormError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const openNew = () => {
    onHaptic();
    setEditing(null);
    setTitle('');
    setContent('');
    setCategory(selectedCat === 'ALL' ? 'Trabajo' : selectedCat);
    setTagsRaw('');
    setColor('sky');
    setPinned(false);
    setDate('');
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
    setPinned(note.pinned);
    setDate(note.date || '');
    setAttachments(note.attachments || []);
    setFormError('');
    setIsComposerOpen(true);
    if (focusedNoteId === note.id) onClearFocus();
  };

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachments((prev) => [
            ...prev,
            {
              id: generateId('att'),
              name: file.name,
              mimeType: file.type || 'application/octet-stream',
              size: file.size,
              dataUrl: reader.result as string,
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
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
          pinned,
          date: date || undefined,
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
          pinned,
          date: date || undefined,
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
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => (selectedCat === 'ALL' ? true : n.category === selectedCat))
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((tg) => tg.includes(q))
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [notes, selectedCat, search]);

  const pinnedNotes = filtered.filter((n) => n.pinned);
  const otherNotes = filtered.filter((n) => !n.pinned);
  const floatingCount = notes.filter((n) => n.floating).length;

  const renderCard = (note: NoteItem) => {
    const palette = NOTE_COLORS[note.color] || NOTE_COLORS.sky;
    const isFocused = focusedNoteId === note.id;
    return (
      <article
        key={note.id}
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
            <h3 className="font-display font-bold text-base leading-snug break-words">
              {note.title}
            </h3>
            <p className="text-[11px] mt-0.5 opacity-70">
              {note.category}
              {note.date ? ` · ${note.date}` : ''}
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

        <p className="text-sm leading-relaxed whitespace-pre-line break-words opacity-90 flex-1">
          {note.content}
        </p>

        {/* Attachments preview & download */}
        {note.attachments && note.attachments.length > 0 && (
          <div className="space-y-2 pt-1">
            {note.attachments.map((att) =>
              att.mimeType.startsWith('image/') ? (
                <div key={att.id} className="relative rounded-xl overflow-hidden border border-black/10">
                  <img
                    src={att.dataUrl}
                    alt={att.name}
                    className="w-full max-h-40 object-cover"
                  />
                  <a
                    href={att.dataUrl}
                    download={att.name}
                    aria-label={`Download ${att.name}`}
                    className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/65 text-white hover:bg-black/85"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : (
                <a
                  key={att.id}
                  href={att.dataUrl}
                  download={att.name}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs border border-black/10 bg-black/5 dark:bg-white/5 hover:opacity-80"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{att.name}</span>
                  </span>
                  <Download className="w-3.5 h-3.5 shrink-0" />
                </a>
              )
            )}
          </div>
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

      {/* Search & Category Filter */}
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

        <div
          className="flex items-center gap-1 p-1 rounded-xl border overflow-x-auto no-scrollbar max-w-full"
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
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="vico-glass rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm" style={{ color: 'var(--vico-text-muted)' }}>
            {t.notes.emptyState}
          </p>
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
                      {c}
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

            {/* 5 Elegant Colors + Pin + Attach */}
            <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
              <div className="flex items-center gap-2" role="radiogroup" aria-label="Note color">
                {(Object.keys(NOTE_COLORS) as NoteColorId[]).map((cid) => (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => setColor(cid)}
                    aria-label={NOTE_COLORS[cid].label}
                    aria-checked={color === cid}
                    role="radio"
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      color === cid ? 'scale-125 ring-2 ring-offset-2 ring-sky-500' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ background: NOTE_COLORS[cid].swatch }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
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

                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  onChange={handleFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                  style={{ borderColor: 'var(--vico-border)' }}
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>{t.notes.attachFile}</span>
                </button>
              </div>
            </div>

            {attachments.length > 0 && (
              <div className="space-y-1.5">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs border"
                    style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                  >
                    <span className="truncate">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      aria-label={`Remove ${att.name}`}
                      className="text-rose-500 hover:underline cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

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
