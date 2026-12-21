import type {
  AlarmItem,
  LangCode,
  LinkItem,
  MindMapDoc,
  NoteAttachment,
  NoteColorId,
  NoteItem,
  ReminderItem,
  RssFeed,
  SandboxApp,
  VoiceLog,
} from '../types';
import { parseLocalDateTimeMs } from './notifications';

export type ItemSortMode =
  | 'date_desc'
  | 'date_asc'
  | 'scheduled_asc'
  | 'modified_desc'
  | 'size_desc'
  | 'title_asc';

export type NotesExtraFilter = 'all' | 'pinned' | 'floating' | 'with_attachments';
export type AlarmsExtraFilter = 'all' | 'active' | 'inactive' | 'with_attachments';

export function getAttachmentsByteSize(attachments?: NoteAttachment[]): number {
  if (!attachments || attachments.length === 0) return 0;
  let total = 0;
  for (const att of attachments) {
    if (typeof att.size === 'number' && Number.isFinite(att.size) && att.size > 0) {
      total += att.size;
    } else if (att.dataUrl) {
      total += Math.floor((att.dataUrl.length * 3) / 4);
    } else if (att.url) {
      total += att.url.length;
    }
  }
  return total;
}

function utf8ByteLength(str: string): number {
  if (!str) return 0;
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length * 2;
}

export function getNoteSizeBytes(note: NoteItem): number {
  const textBytes = utf8ByteLength(
    `${note.title || ''}\n${note.content || ''}\n${note.category || ''}\n${(note.tags || []).join(',')}`
  );
  return textBytes + getAttachmentsByteSize(note.attachments);
}

export function getAlarmSizeBytes(alarm: AlarmItem): number {
  const textBytes = utf8ByteLength(`${alarm.title || ''}\n${alarm.description || ''}\n${alarm.dateTime || ''}`);
  return textBytes + getAttachmentsByteSize(alarm.attachments);
}

export function getReminderSizeBytes(rem: ReminderItem): number {
  const textBytes = utf8ByteLength(`${rem.title || ''}\n${rem.description || ''}\n${rem.dateTime || ''}`);
  return textBytes + getAttachmentsByteSize(rem.attachments);
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getNotePrimaryDateMs(note: NoteItem): number {
  if (note.date) {
    const t = note.time ? `${note.date}T${note.time}` : `${note.date}T12:00`;
    const parsed = parseLocalDateTimeMs(t);
    if (parsed !== null) return parsed;
  }
  return note.createdAt || note.updatedAt || 0;
}

function getAlarmCreatedOrScheduledMs(item: { createdAt: number; updatedAt?: number; dateTime: string }): number {
  return item.createdAt || parseLocalDateTimeMs(item.dateTime) || item.updatedAt || 0;
}

function getAlarmScheduledMs(item: { dateTime: string; createdAt: number }): number {
  return parseLocalDateTimeMs(item.dateTime) ?? item.createdAt ?? 0;
}

function compareText(a: string, b: string): number {
  return (a || '').localeCompare(b || '', undefined, { sensitivity: 'base', numeric: true });
}

export function sortNotes(list: NoteItem[], mode: ItemSortMode = 'date_desc'): NoteItem[] {
  const copy = [...list];
  copy.sort((a, b) => {
    switch (mode) {
      case 'date_asc': {
        const diff = getNotePrimaryDateMs(a) - getNotePrimaryDateMs(b);
        if (diff !== 0) return diff;
        const cDiff = (a.createdAt || a.updatedAt || 0) - (b.createdAt || b.updatedAt || 0);
        return cDiff !== 0 ? cDiff : compareText(a.title, b.title);
      }
      case 'modified_desc': {
        const diff = (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
        return diff !== 0 ? diff : (b.createdAt || 0) - (a.createdAt || 0);
      }
      case 'size_desc': {
        const diff = getNoteSizeBytes(b) - getNoteSizeBytes(a);
        return diff !== 0 ? diff : (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
      }
      case 'title_asc': {
        const diff = compareText(a.title, b.title);
        return diff !== 0 ? diff : getNotePrimaryDateMs(b) - getNotePrimaryDateMs(a);
      }
      case 'scheduled_asc': {
        const aTime = a.date ? parseLocalDateTimeMs(`${a.date}T${a.time || '00:00'}`) ?? Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER;
        const bTime = b.date ? parseLocalDateTimeMs(`${b.date}T${b.time || '00:00'}`) ?? Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER;
        return aTime - bTime || (b.updatedAt || 0) - (a.updatedAt || 0);
      }
      case 'date_desc':
      default: {
        const diff = getNotePrimaryDateMs(b) - getNotePrimaryDateMs(a);
        if (diff !== 0) return diff;
        const cDiff = (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0);
        return cDiff !== 0 ? cDiff : (b.updatedAt || 0) - (a.updatedAt || 0);
      }
    }
  });
  return copy;
}

export function filterAndSortNotes(
  notes: NoteItem[],
  opts: {
    search?: string;
    category?: string;
    extraFilter?: NotesExtraFilter;
    sortMode?: ItemSortMode;
  } = {}
): NoteItem[] {
  const q = (opts.search || '').trim().toLowerCase();
  const cat = opts.category || 'ALL';
  const extra = opts.extraFilter || 'all';
  const filtered = notes
    .filter((n) => (cat === 'ALL' ? true : n.category === cat))
    .filter((n) => {
      if (extra === 'pinned') return Boolean(n.pinned);
      if (extra === 'floating') return Boolean(n.floating);
      if (extra === 'with_attachments') return Array.isArray(n.attachments) && n.attachments.length > 0;
      return true;
    })
    .filter((n) => {
      if (!q) return true;
      return (
        (n.emoji || '').includes(q) ||
        (n.title || '').toLowerCase().includes(q) ||
        (n.content || '').toLowerCase().includes(q) ||
        (n.category || '').toLowerCase().includes(q) ||
        (n.tags || []).some((tg) => tg.toLowerCase().includes(q)) ||
        (n.date || '').includes(q)
      );
    });
  return sortNotes(filtered, opts.sortMode || 'date_desc');
}

export function sortAlarms(list: AlarmItem[], mode: ItemSortMode = 'date_desc'): AlarmItem[] {
  const copy = [...list];
  copy.sort((a, b) => {
    switch (mode) {
      case 'date_asc':
        return getAlarmCreatedOrScheduledMs(a) - getAlarmCreatedOrScheduledMs(b);
      case 'scheduled_asc':
        return getAlarmScheduledMs(a) - getAlarmScheduledMs(b);
      case 'modified_desc':
        return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
      case 'size_desc':
        return getAlarmSizeBytes(b) - getAlarmSizeBytes(a);
      case 'title_asc':
        return compareText(a.title, b.title);
      case 'date_desc':
      default: {
        const diff = getAlarmCreatedOrScheduledMs(b) - getAlarmCreatedOrScheduledMs(a);
        return diff !== 0 ? diff : (b.updatedAt || 0) - (a.updatedAt || 0);
      }
    }
  });
  return copy;
}

export function filterAndSortAlarms(
  alarms: AlarmItem[],
  opts: {
    search?: string;
    extraFilter?: AlarmsExtraFilter;
    sortMode?: ItemSortMode;
  } = {}
): AlarmItem[] {
  const q = (opts.search || '').trim().toLowerCase();
  const extra = opts.extraFilter || 'all';
  const filtered = alarms
    .filter((a) => {
      if (extra === 'active') return Boolean(a.enabled);
      if (extra === 'inactive') return !a.enabled;
      if (extra === 'with_attachments') return Boolean(a.attachments && a.attachments.length > 0);
      return true;
    })
    .filter((a) => {
      if (!q) return true;
      return (
        (a.emoji || '').includes(q) ||
        (a.title || '').toLowerCase().includes(q) ||
        (a.description || '').toLowerCase().includes(q) ||
        (a.dateTime || '').toLowerCase().includes(q)
      );
    });
  return sortAlarms(filtered, opts.sortMode || 'date_desc');
}

export function sortReminders(list: ReminderItem[], mode: ItemSortMode = 'date_desc'): ReminderItem[] {
  const copy = [...list];
  copy.sort((a, b) => {
    switch (mode) {
      case 'date_asc':
        return getAlarmCreatedOrScheduledMs(a) - getAlarmCreatedOrScheduledMs(b);
      case 'scheduled_asc':
        return getAlarmScheduledMs(a) - getAlarmScheduledMs(b);
      case 'modified_desc':
        return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
      case 'size_desc':
        return getReminderSizeBytes(b) - getReminderSizeBytes(a);
      case 'title_asc':
        return compareText(a.title, b.title);
      case 'date_desc':
      default: {
        const diff = getAlarmCreatedOrScheduledMs(b) - getAlarmCreatedOrScheduledMs(a);
        return diff !== 0 ? diff : (b.updatedAt || 0) - (a.updatedAt || 0);
      }
    }
  });
  return copy;
}

export function filterAndSortReminders(
  reminders: ReminderItem[],
  opts: {
    search?: string;
    extraFilter?: AlarmsExtraFilter;
    sortMode?: ItemSortMode;
  } = {}
): ReminderItem[] {
  const q = (opts.search || '').trim().toLowerCase();
  const extra = opts.extraFilter || 'all';
  const filtered = reminders
    .filter((r) => {
      if (extra === 'active') return !r.completed;
      if (extra === 'inactive') return Boolean(r.completed);
      if (extra === 'with_attachments') return Boolean(r.attachments && r.attachments.length > 0);
      return true;
    })
    .filter((r) => {
      if (!q) return true;
      return (
        (r.emoji || '').includes(q) ||
        (r.title || '').toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        (r.dateTime || '').toLowerCase().includes(q)
      );
    });
  return sortReminders(filtered, opts.sortMode || 'date_desc');
}

const NOTE_CATEGORY_MAP: Record<string, Record<LangCode, string>> = {
  Trabajo: { es: 'Trabajo', en: 'Work', zh: '工作' },
  Work: { es: 'Trabajo', en: 'Work', zh: '工作' },
  Producto: { es: 'Producto', en: 'Product', zh: '产品' },
  Product: { es: 'Producto', en: 'Product', zh: '产品' },
  Personal: { es: 'Personal', en: 'Personal', zh: '个人' },
  Ideas: { es: 'Ideas', en: 'Ideas', zh: '灵感' },
  Privado: { es: 'Privado', en: 'Private', zh: '私密' },
  Private: { es: 'Privado', en: 'Private', zh: '私密' },
};

export function localizeNoteCategory(category: string, lang: LangCode): string {
  return NOTE_CATEGORY_MAP[category]?.[lang] || category;
}

const NOTE_COLOR_MAP: Record<NoteColorId, Record<LangCode, string>> = {
  sky: { es: 'Cian', en: 'Cyan', zh: '天蓝' },
  indigo: { es: 'Índigo', en: 'Indigo', zh: '靛蓝' },
  emerald: { es: 'Menta', en: 'Mint', zh: '薄荷' },
  amber: { es: 'Ámbar', en: 'Amber', zh: '琥珀' },
  rose: { es: 'Rosa', en: 'Rose', zh: '玫红' },
};

export function localizeNoteColor(colorId: NoteColorId, lang: LangCode): string {
  return NOTE_COLOR_MAP[colorId]?.[lang] || colorId;
}

export type GlobalSearchResultKind =
  | 'note'
  | 'alarm'
  | 'reminder'
  | 'link'
  | 'rss'
  | 'voice'
  | 'mindmap'
  | 'sandbox';

export interface GlobalSearchResult {
  id: string;
  kind: GlobalSearchResultKind;
  title: string;
  subtitle: string;
  emoji?: string;
  timestamp: number;
  score: number;
  url?: string;
  feedArticleId?: string;
}

export interface GlobalSearchDataset {
  notes: NoteItem[];
  alarms: AlarmItem[];
  reminders: ReminderItem[];
  links: LinkItem[];
  feeds: RssFeed[];
  voiceLogs: VoiceLog[];
  mindmaps: MindMapDoc[];
  sandboxLibrary: SandboxApp[];
}

export interface GlobalSearchOutput {
  results: GlobalSearchResult[];
  suggestions: string[];
}

function scoreMatch(query: string, title: string, secondary: string): number {
  const t = (title || '').toLowerCase();
  const s = (secondary || '').toLowerCase();
  if (t === query) return 120;
  if (t.startsWith(query)) return 95;
  if (t.includes(query)) return 70;
  if (s.includes(query)) return 40;
  return 0;
}

export function buildGlobalSearchResults(
  query: string,
  data: GlobalSearchDataset,
  maxResults = 16,
  maxSuggestions = 6
): GlobalSearchOutput {
  const q = query.trim().toLowerCase();
  const suggestionPool = new Map<string, number>();

  const addSuggestion = (term: string, boost = 1) => {
    const clean = term.trim();
    if (!clean || clean.length < 2 || clean.length > 32) return;
    const key = clean.toLowerCase();
    if (q && key === q) return;
    if (q && !key.includes(q)) return;
    suggestionPool.set(clean, (suggestionPool.get(clean) || 0) + boost);
  };

  for (const n of data.notes) {
    if (n.category) addSuggestion(n.category, 2);
    for (const tg of n.tags || []) addSuggestion(tg, 3);
    addSuggestion(n.title.slice(0, 28), 1);
  }
  for (const a of data.alarms) addSuggestion(a.title.slice(0, 28), 2);
  for (const r of data.reminders) addSuggestion(r.title.slice(0, 28), 2);
  for (const l of data.links) {
    for (const tg of l.tags || []) addSuggestion(tg, 2);
  }

  const suggestions = Array.from(suggestionPool.entries())
    .sort((a, b) => {
      const aStarts = q && a[0].toLowerCase().startsWith(q) ? 1 : 0;
      const bStarts = q && b[0].toLowerCase().startsWith(q) ? 1 : 0;
      if (aStarts !== bStarts) return bStarts - aStarts;
      return b[1] - a[1] || a[0].length - b[0].length;
    })
    .slice(0, maxSuggestions)
    .map(([term]) => term);

  if (!q) {
    // Show most recent items across notes, alarms, reminders as quick suggestions
    const recents: GlobalSearchResult[] = [
      ...data.notes.map((n) => ({
        id: n.id,
        kind: 'note' as const,
        title: n.title,
        subtitle: (n.content || n.category || '').slice(0, 90),
        emoji: n.emoji,
        timestamp: n.updatedAt || n.createdAt || 0,
        score: 10,
      })),
      ...data.alarms.map((a) => ({
        id: a.id,
        kind: 'alarm' as const,
        title: a.title,
        subtitle: `${(a.dateTime || '').replace('T', ' ')}${a.description ? ` · ${a.description}` : ''}`.slice(0, 90),
        emoji: a.emoji,
        timestamp: a.updatedAt || a.createdAt || 0,
        score: 10,
      })),
      ...data.reminders.map((r) => ({
        id: r.id,
        kind: 'reminder' as const,
        title: r.title,
        subtitle: `${(r.dateTime || '').replace('T', ' ')}${r.description ? ` · ${r.description}` : ''}`.slice(0, 90),
        emoji: r.emoji,
        timestamp: r.updatedAt || r.createdAt || 0,
        score: 10,
      })),
    ]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 8);

    return { results: recents, suggestions };
  }

  const results: GlobalSearchResult[] = [];

  for (const n of data.notes) {
    const secondary = `${n.content || ''} ${n.category || ''} ${(n.tags || []).join(' ')} ${n.date || ''}`;
    const sc = scoreMatch(q, `${n.emoji || ''} ${n.title}`, secondary);
    if (sc > 0) {
      results.push({
        id: n.id,
        kind: 'note',
        title: n.title,
        subtitle: (n.content || n.category || '').slice(0, 96),
        emoji: n.emoji,
        timestamp: n.updatedAt || n.createdAt || 0,
        score: sc + (n.pinned ? 5 : 0),
      });
    }
  }

  for (const a of data.alarms) {
    const secondary = `${a.description || ''} ${a.dateTime || ''}`;
    const sc = scoreMatch(q, `${a.emoji || ''} ${a.title}`, secondary);
    if (sc > 0) {
      results.push({
        id: a.id,
        kind: 'alarm',
        title: a.title,
        subtitle: `${(a.dateTime || '').replace('T', ' ')}${a.description ? ` · ${a.description}` : ''}`.slice(0, 96),
        emoji: a.emoji,
        timestamp: a.updatedAt || a.createdAt || 0,
        score: sc + (a.enabled ? 4 : 0),
      });
    }
  }

  for (const r of data.reminders) {
    const secondary = `${r.description || ''} ${r.dateTime || ''}`;
    const sc = scoreMatch(q, `${r.emoji || ''} ${r.title}`, secondary);
    if (sc > 0) {
      results.push({
        id: r.id,
        kind: 'reminder',
        title: r.title,
        subtitle: `${(r.dateTime || '').replace('T', ' ')}${r.description ? ` · ${r.description}` : ''}`.slice(0, 96),
        emoji: r.emoji,
        timestamp: r.updatedAt || r.createdAt || 0,
        score: sc + (!r.completed ? 4 : 0),
      });
    }
  }

  for (const l of data.links) {
    const secondary = `${l.description || ''} ${l.url || ''} ${(l.tags || []).join(' ')}`;
    const sc = scoreMatch(q, l.title, secondary);
    if (sc > 0) {
      results.push({
        id: l.id,
        kind: 'link',
        title: l.title,
        subtitle: (l.description || l.url || '').slice(0, 96),
        timestamp: l.updatedAt || l.savedAt || 0,
        score: sc,
        url: l.url,
      });
    }
  }

  for (const feed of data.feeds) {
    for (const art of feed.articles || []) {
      const secondary = `${art.summary || ''} ${feed.title || ''} ${art.category || ''}`;
      const sc = scoreMatch(q, art.title, secondary);
      if (sc > 0) {
        results.push({
          id: feed.id,
          feedArticleId: art.id,
          kind: 'rss',
          title: art.title,
          subtitle: `${feed.title} · ${(art.summary || '').slice(0, 72)}`,
          timestamp: Date.parse(art.publishedAt) || feed.lastFetched || 0,
          score: sc - 5,
          url: art.url,
        });
      }
    }
  }

  for (const vl of data.voiceLogs) {
    const secondary = `${vl.transcript || ''} ${vl.intent || ''}`;
    const sc = scoreMatch(q, vl.extractedTitle, secondary);
    if (sc > 0) {
      results.push({
        id: vl.id,
        kind: 'voice',
        title: vl.extractedTitle,
        subtitle: vl.transcript.slice(0, 96),
        timestamp: vl.timestamp || 0,
        score: sc - 10,
      });
    }
  }

  for (const mm of data.mindmaps) {
    const nodesText = (mm.nodes || []).map((nd) => nd.text).join(' ');
    const sc = scoreMatch(q, mm.title, nodesText);
    if (sc > 0) {
      results.push({
        id: mm.id,
        kind: 'mindmap',
        title: mm.title,
        subtitle: `${(mm.nodes || []).length} nodes`,
        timestamp: mm.updatedAt || mm.createdAt || 0,
        score: sc - 4,
      });
    }
  }

  for (const sb of data.sandboxLibrary) {
    const sc = scoreMatch(q, sb.title, sb.description || sb.category || '');
    if (sc > 0) {
      results.push({
        id: sb.id,
        kind: 'sandbox',
        title: sb.title,
        subtitle: (sb.description || sb.category || '').slice(0, 96),
        timestamp: sb.updatedAt || sb.createdAt || 0,
        score: sc - 6,
      });
    }
  }

  results.sort((a, b) => b.score - a.score || b.timestamp - a.timestamp);
  return {
    results: results.slice(0, maxResults),
    suggestions,
  };
}
