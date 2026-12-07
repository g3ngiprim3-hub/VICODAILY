import type { CalendarCellEntry, RoleType, RssArticle } from '../types';

/**
 * Extracts exactly the first two words from a floating note title/content
 * for the minimized floating pill.
 */
export function getFirstTwoWords(title: string, content = ''): string {
  const source = (title || content || 'Nota rápida').trim();
  if (!source) return 'Nota rápida';
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]} ${words[1]}`;
  }
  const single = words[0];
  // For CJK titles without spaces, show compact first 4-6 characters
  if (/[\u4e00-\u9fff]/.test(single) && single.length > 6) {
    return single.slice(0, 6);
  }
  return single;
}

const KEYWORD_TAGS: Array<{ tag: string; keywords: RegExp }> = [
  { tag: 'ia', keywords: /\b(ai|ia|llm|gpt|gemini|claude|neural|model|machine learning|deep learning|openai|robot)\b|人工智能|模型/i },
  { tag: 'medicina', keywords: /\b(med|health|clinic|cancer|vaccine|mrna|genome|crispr|biotech|doctor|patient|salud|medicina|brain|cardio|therapy|drug)\b|医学|健康|基因/i },
  { tag: 'ciencia', keywords: /\b(science|quantum|nasa|space|physics|fusion|mars|astronomy|climate|energy|battery|ciencia|espacio|cuántica)\b|科学|量子|太空/i },
  { tag: 'dev', keywords: /\b(code|react|typescript|javascript|python|rust|git|github|api|pwa|web|css|html|docker|linux|database|sql|software|dev)\b|代码|编程|开发/i },
  { tag: 'privacidad', keywords: /\b(privacy|security|crypto|encrypt|zero trust|offline|local-first|vpn|cyber|privacidad|seguridad)\b|隐私|安全|加密/i },
  { tag: 'diseño', keywords: /\b(design|ui|ux|figma|typography|css|glassmorphism|icon|brand|diseño|interfaz)\b|设计|界面/i },
  { tag: 'negocios', keywords: /\b(startup|market|finance|enterprise|strategy|revenue|saas|economy|empresa|negocios|productividad)\b|商业|企业|金融/i },
  { tag: 'lectura', keywords: /\b(guide|book|essay|paper|research|tutorial|manual|docs|guía|artículo)\b|指南|论文|教程/i },
];

/**
 * Smartly auto-generates tags from a shared link's title / URL keywords.
 */
export function autoGenerateTag(title: string, url = ''): string[] {
  const haystack = `${title} ${url}`.trim();
  if (!haystack) return ['general'];
  const matched: string[] = [];
  for (const rule of KEYWORD_TAGS) {
    if (rule.keywords.test(haystack)) {
      matched.push(rule.tag);
      if (matched.length >= 2) break;
    }
  }
  if (matched.length === 0) {
    try {
      const host = new URL(url).hostname.replace(/^www\./, '').split('.')[0];
      if (host && host.length >= 3) return [host.toLowerCase()];
    } catch {
      // ignore invalid url
    }
    return ['general'];
  }
  return matched;
}

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLocalDateTimeInput(date: Date): string {
  const dk = formatLocalDateKey(date);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${dk}T${hh}:${mm}`;
}

export interface CalendarDayCell {
  date: Date;
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

/**
 * Generates a 42-cell (6-week) Monday-first monthly calendar matrix.
 */
export function generateCalendarMatrix(
  year: number,
  monthZeroIndexed: number,
  todayRef = new Date()
): CalendarDayCell[] {
  const todayKey = formatLocalDateKey(todayRef);
  const firstOfMonth = new Date(year, monthZeroIndexed, 1);
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const startDate = new Date(year, monthZeroIndexed, 1 - startOffset);

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    const dateKey = formatLocalDateKey(d);
    cells.push({
      date: d,
      dateKey,
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthZeroIndexed,
      isToday: dateKey === todayKey,
    });
  }
  return cells;
}

/**
 * Generates a 7-day Monday-first weekly calendar slice containing anchorDate.
 */
export function generateWeekDays(anchorDate: Date, todayRef = new Date()): CalendarDayCell[] {
  const todayKey = formatLocalDateKey(todayRef);
  const offset = (anchorDate.getDay() + 6) % 7;
  const monday = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - offset);
  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const dateKey = formatLocalDateKey(d);
    cells.push({
      date: d,
      dateKey,
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === anchorDate.getMonth(),
      isToday: dateKey === todayKey,
    });
  }
  return cells;
}

/**
 * Enforces the exact 6 visible lines per day cell contract, returning the remaining overflow count.
 */
export function getDayItemsWithOverflow(
  entries: CalendarCellEntry[],
  maxVisible = 6
): { visible: CalendarCellEntry[]; overflow: number } {
  if (entries.length <= maxVisible) {
    return { visible: entries, overflow: 0 };
  }
  return {
    visible: entries.slice(0, maxVisible),
    overflow: entries.length - maxVisible,
  };
}

/**
 * Strips HTML tags and cleans whitespace into readable paragraphs for Reader Mode & RSS.
 */
export function extractReadableText(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|br)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function getTagValue(xmlChunk: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = xmlChunk.match(re);
  return m ? extractReadableText(m[1]) : '';
}

/**
 * Lightweight pure-JS RSS 2.0 & Atom XML parser (works identically in Browser & Node tests).
 */
export function parseRssXml(
  xml: string,
  feedId: string,
  feedTitle: string,
  category: RssArticle['category'] = 'General'
): RssArticle[] {
  const articles: RssArticle[] = [];
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || xml.match(/<entry[\s\S]*?<\/entry>/gi) || [];
  const palette = ['#0284c7', '#4f46e5', '#059669', '#d97706', '#e11d48'];
  const color = palette[Math.abs(feedTitle.length * 7) % palette.length];
  const letter = (feedTitle.trim()[0] || 'R').toUpperCase();

  itemMatches.slice(0, 15).forEach((chunk, idx) => {
    const title = getTagValue(chunk, 'title') || `Article ${idx + 1}`;
    let link = getTagValue(chunk, 'link');
    if (!link) {
      const hrefMatch = chunk.match(/<link[^>]+href=["']([^"']+)["']/i);
      link = hrefMatch ? hrefMatch[1] : 'https://example.com';
    }
    const desc =
      getTagValue(chunk, 'content:encoded') ||
      getTagValue(chunk, 'content') ||
      getTagValue(chunk, 'description') ||
      getTagValue(chunk, 'summary') ||
      'No summary available.';
    const pubDate =
      getTagValue(chunk, 'pubDate') ||
      getTagValue(chunk, 'updated') ||
      getTagValue(chunk, 'published') ||
      new Date().toISOString();

    articles.push({
      id: `${feedId}_art_${idx}`,
      feedId,
      feedTitle,
      title,
      url: link,
      summary: desc.slice(0, 220) + (desc.length > 220 ? '…' : ''),
      content: desc,
      publishedAt: pubDate,
      category,
      faviconColor: color,
      faviconLetter: letter,
    });
  });

  return articles;
}

export type PermissionAction = 'read' | 'edit_workspace' | 'edit_settings' | 'manage_roles';

/**
 * Role-Based Access Control (RBAC) enforcement helper.
 */
export function isRoleAllowed(role: RoleType, action: PermissionAction): boolean {
  if (action === 'read') return true;
  if (role === 'guest_admin') return true;
  if (role === 'editor') {
    return action === 'edit_workspace';
  }
  return false;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function getDomainFaviconLetter(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    return (host[0] || 'L').toUpperCase();
  } catch {
    return 'L';
  }
}

export function getSafeHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
