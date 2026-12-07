import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Edit3,
  ExternalLink,
  Plus,
  RefreshCw,
  Rss,
  Share,
  Trash2,
  X,
} from 'lucide-react';
import type { LangCode, LinkItem, RssArticle, RssFeed, ShareTargetDraft } from '../types';
import type { Translations } from '../data/i18n';
import {
  autoGenerateTag,
  generateId,
  getDomainFaviconLetter,
  getSafeHost,
  parseRssXml,
} from '../utils/core';
import type { ReadableArticle } from './NewsReaderModal';

interface PocketShareModalProps {
  draft: ShareTargetDraft | null;
  t: Translations;
  lang: LangCode;
  onSave: (link: LinkItem, returnToBrowser: boolean) => void;
  onClose: () => void;
  onHaptic: () => void;
  isExternalShare?: boolean;
}

export const PocketShareModal: React.FC<PocketShareModalProps> = ({
  draft,
  t,
  lang,
  onSave,
  onClose,
  onHaptic,
  isExternalShare = false,
}) => {
  const [url, setUrl] = useState(draft?.url || '');
  const [title, setTitle] = useState(draft?.title || '');
  const [description, setDescription] = useState(draft?.text || '');
  const [tagsRaw, setTagsRaw] = useState(() =>
    draft ? autoGenerateTag(draft.title || draft.text, draft.url).join(', ') : ''
  );
  const [error, setError] = useState('');

  if (!draft) return null;

  const autoSuggested = autoGenerateTag(title, url);
  const letter = getDomainFaviconLetter(url);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      setError(lang === 'zh' ? '请输入网址 URL' : lang === 'en' ? 'URL is required' : 'URL requerida');
      return;
    }
    const tags = (tagsRaw || autoSuggested.join(', '))
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    onHaptic();
    onSave(
      {
        id: generateId('lnk'),
        url: url.trim().startsWith('http') ? url.trim() : `https://${url.trim()}`,
        title: title.trim() || getSafeHost(url.trim()),
        description: description.trim(),
        tags: tags.length > 0 ? tags : autoSuggested,
        favicon: letter,
        savedAt: Date.now(),
      },
      isExternalShare
    );
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pocket-share-title"
      data-testid="pocket-share-modal"
    >
      <form
        onSubmit={handleSubmit}
        className="vico-glass-strong w-full max-w-md rounded-2xl p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-lg text-white shrink-0"
              style={{ background: 'linear-gradient(135deg, var(--vico-accent), var(--vico-accent-2))' }}
              aria-hidden="true"
            >
              {letter}
            </span>
            <div>
              <h2 id="pocket-share-title" className="font-display font-bold text-base">
                {t.links.pocketTitle}
              </h2>
              <p className="text-[11px] font-mono-code truncate max-w-[240px]" style={{ color: 'var(--vico-text-muted)' }}>
                {getSafeHost(url) || 'Web Share Target API'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <p className="text-xs text-rose-500">{error}</p>}

        <input
          type="url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setError('');
          }}
          placeholder={t.links.urlPlaceholder}
          aria-label="URL"
          className="w-full px-3 py-2 rounded-xl text-xs font-mono-code border"
          style={{
            background: 'var(--vico-surface-subtle)',
            borderColor: 'var(--vico-border)',
            color: 'var(--vico-text)',
          }}
        />

        <input
          type="text"
          value={title}
          onChange={(e) => {
            const nextTitle = e.target.value;
            setTitle(nextTitle);
            setTagsRaw(autoGenerateTag(nextTitle, url).join(', '));
          }}
          placeholder={t.links.titlePlaceholder}
          aria-label={t.links.titlePlaceholder}
          className="w-full px-3 py-2 rounded-xl text-sm font-semibold border"
          style={{
            background: 'var(--vico-surface-subtle)',
            borderColor: 'var(--vico-border)',
            color: 'var(--vico-text)',
          }}
        />

        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t.links.descPlaceholder}
          aria-label={t.links.descPlaceholder}
          className="w-full px-3 py-2 rounded-xl text-sm border resize-none"
          style={{
            background: 'var(--vico-surface-subtle)',
            borderColor: 'var(--vico-border)',
            color: 'var(--vico-text)',
          }}
        />

        <div className="space-y-1">
          <input
            type="text"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder={t.links.tagsPlaceholder}
            aria-label="Tags"
            className="w-full px-3 py-2 rounded-xl text-xs border"
            style={{
              background: 'var(--vico-surface-subtle)',
              borderColor: 'var(--vico-border)',
              color: 'var(--vico-text)',
            }}
          />
          <p className="text-[11px]" style={{ color: 'var(--vico-text-muted)' }}>
            {t.links.autoTagHint} <strong className="text-sky-600 dark:text-sky-400">{autoSuggested.map((s) => `#${s}`).join(' ')}</strong>
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--vico-border)' }}>
          <button
            type="button"
            onClick={onClose}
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
  );
};

interface LinksRssViewProps {
  t: Translations;
  lang: LangCode;
  links: LinkItem[];
  feeds: RssFeed[];
  airGap: boolean;
  canEdit: boolean;
  onSaveLink: (link: LinkItem) => void;
  onDeleteLink: (id: string) => void;
  onSaveFeed: (feed: RssFeed) => void;
  onDeleteFeed: (id: string) => void;
  onOpenReader: (article: ReadableArticle) => void;
  onSimulateShareTarget: () => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const LinksRssView: React.FC<LinksRssViewProps> = ({
  t,
  lang,
  links,
  feeds,
  airGap,
  canEdit,
  onSaveLink,
  onDeleteLink,
  onSaveFeed,
  onDeleteFeed,
  onOpenReader,
  onSimulateShareTarget,
  onNotify,
  onHaptic,
}) => {
  const [tab, setTab] = useState<'links' | 'rss'>('links');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Link form
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [linkErr, setLinkErr] = useState('');

  // RSS form
  const [feedTitle, setFeedTitle] = useState('');
  const [feedUrl, setFeedUrl] = useState('');
  const [feedCat, setFeedCat] = useState<RssFeed['category']>('Technology');
  const [selectedFeedId, setSelectedFeedId] = useState<string>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    links.forEach((l) => l.tags.forEach((tg) => set.add(tg)));
    return Array.from(set).sort();
  }, [links]);

  const filteredLinks = useMemo(() => {
    return links
      .filter((l) => (selectedTag === 'ALL' ? true : l.tags.includes(selectedTag)))
      .sort((a, b) => b.savedAt - a.savedAt);
  }, [links, selectedTag]);

  const handleSaveLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      setLinkErr(lang === 'zh' ? '请输入网址 URL' : lang === 'en' ? 'URL is required' : 'URL requerida');
      return;
    }
    const cleanUrl = url.trim().startsWith('http') ? url.trim() : `https://${url.trim()}`;
    const auto = autoGenerateTag(title, cleanUrl);
    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    onHaptic();
    onSaveLink({
      id: editingId || generateId('lnk'),
      url: cleanUrl,
      title: title.trim() || getSafeHost(cleanUrl),
      description: desc.trim(),
      tags: tags.length > 0 ? tags : auto,
      favicon: getDomainFaviconLetter(cleanUrl),
      savedAt: Date.now(),
    });
    setEditingId(null);
    setUrl('');
    setTitle('');
    setDesc('');
    setTagsRaw('');
    setLinkErr('');
  };

  const startEditLink = (lnk: LinkItem) => {
    onHaptic();
    setEditingId(lnk.id);
    setUrl(lnk.url);
    setTitle(lnk.title);
    setDesc(lnk.description);
    setTagsRaw(lnk.tags.join(', '));
  };

  const fetchFeedWithOfflineFallback = async (feed: RssFeed): Promise<RssFeed> => {
    if (airGap) {
      return feed;
    }
    try {
      const res = await fetch(feed.url, { mode: 'cors' });
      if (!res.ok) throw new Error('HTTP error');
      const text = await res.text();
      if (text.trim().startsWith('{')) {
        const json = JSON.parse(text) as { items?: Array<{ title?: string; url?: string; content_text?: string; summary?: string; date_published?: string }> };
        if (Array.isArray(json.items) && json.items.length > 0) {
          const parsed: RssArticle[] = json.items.slice(0, 12).map((it, idx) => ({
            id: `${feed.id}_j_${idx}`,
            feedId: feed.id,
            feedTitle: feed.title,
            title: it.title || `Item ${idx + 1}`,
            url: it.url || feed.url,
            summary: (it.summary || it.content_text || '').slice(0, 200),
            content: it.content_text || it.summary || '',
            publishedAt: it.date_published || 'Today',
            category: feed.category,
            faviconColor: '#0284c7',
            faviconLetter: (feed.title[0] || 'R').toUpperCase(),
          }));
          return { ...feed, lastFetched: Date.now(), articles: parsed };
        }
      }
      const parsedXml = parseRssXml(text, feed.id, feed.title, feed.category);
      if (parsedXml.length > 0) {
        return { ...feed, lastFetched: Date.now(), articles: parsedXml };
      }
    } catch {
      // CORS / offline / air-gap fallback preserves cached articles cleanly
    }
    return { ...feed, lastFetched: Date.now() };
  };

  const handleAddFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedUrl.trim()) return;
    onHaptic();
    const id = generateId('feed');
    const cleanUrl = feedUrl.trim().startsWith('http') ? feedUrl.trim() : `https://${feedUrl.trim()}`;
    const name = feedTitle.trim() || getSafeHost(cleanUrl);
    const starter: RssFeed = {
      id,
      title: name,
      url: cleanUrl,
      category: feedCat,
      lastFetched: Date.now(),
      articles: [
        {
          id: `${id}_offline_0`,
          feedId: id,
          feedTitle: name,
          title: `${name} — Offline Cached Digest Ready`,
          url: cleanUrl,
          summary:
            lang === 'zh'
              ? `RSS 订阅已保存至 IndexedDB (${cleanUrl})。关闭隔离模式且允许 CORS 时将自动更新文章。`
              : lang === 'en'
              ? `RSS feed registered in IndexedDB (${cleanUrl}). When CORS allows and Air-Gap is off, new articles sync automatically.`
              : `Fuente RSS registrada en IndexedDB (${cleanUrl}). Si el servidor permite CORS y no estás en Modo Aislado, los nuevos artículos se sincronizarán automáticamente.`,
          content:
            lang === 'zh'
              ? `该 RSS 订阅源 (${name}) 已离线保存于本地 IndexedDB 保险库。\n\n源地址: ${cleanUrl}\n\n开启“隔离网络”时所有外部请求都会被阻止，确保 0% 外部流量。`
              : lang === 'en'
              ? `This RSS feed (${name}) is saved locally in your IndexedDB vault.\n\nFeed URL: ${cleanUrl}\n\nVICO DAILY uses Service Worker Stale-While-Revalidate caching to serve articles offline. When "Isolate Internet" is enabled, outgoing requests are blocked for 0% external traffic.`
              : `Esta fuente RSS (${name}) está guardada localmente en tu bóveda IndexedDB.\n\nDirección del feed: ${cleanUrl}\n\nVICO DAILY utiliza la estrategia Stale-While-Revalidate en el Service Worker para servir tus artículos incluso sin conexión a internet. Cuando el Modo Aislado ("Aislar Internet") está activado, todas las consultas salientes quedan bloqueadas para garantizar 0% tráfico externo.`,
          publishedAt: 'Cached now',
          category: feedCat,
          faviconColor: '#4f46e5',
          faviconLetter: name[0]?.toUpperCase() || 'R',
        },
      ],
    };
    const hydrated = await fetchFeedWithOfflineFallback(starter);
    onSaveFeed(hydrated);
    setFeedTitle('');
    setFeedUrl('');
    onNotify(
      lang === 'zh'
        ? `RSS 源 "${name}" 已保存。`
        : lang === 'en'
        ? `RSS feed "${name}" saved.`
        : `Feed RSS "${name}" guardado.`
    );
  };

  const handleRefreshAll = async () => {
    onHaptic();
    if (airGap) {
      onNotify(t.newsBlockedByAirGap);
      return;
    }
    setRefreshing(true);
    for (const f of feeds) {
      const updated = await fetchFeedWithOfflineFallback(f);
      onSaveFeed(updated);
    }
    setRefreshing(false);
    onNotify(t.newsUpdated);
  };

  const visibleArticles = useMemo(() => {
    const pool =
      selectedFeedId === 'ALL'
        ? feeds.flatMap((f) => f.articles)
        : feeds.find((f) => f.id === selectedFeedId)?.articles || [];
    return pool;
  }, [feeds, selectedFeedId]);

  const autoPreview = autoGenerateTag(title, url);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
            {t.links.title}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--vico-text-muted)' }}>
            {t.links.subtitle}
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => {
              onHaptic();
              onSimulateShareTarget();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer"
            style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
          >
            <Share className="w-4 h-4" />
            <span>{t.links.simulateShare}</span>
          </button>
        )}
      </div>

      {/* Mode tabs */}
      <div
        className="inline-flex p-1 rounded-xl border"
        style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
      >
        <button
          type="button"
          onClick={() => {
            onHaptic();
            setTab('links');
          }}
          className="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer"
          style={
            tab === 'links'
              ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              : { color: 'var(--vico-text-muted)' }
          }
        >
          {t.links.linksTab} ({links.length})
        </button>
        <button
          type="button"
          onClick={() => {
            onHaptic();
            setTab('rss');
          }}
          className="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer"
          style={
            tab === 'rss'
              ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              : { color: 'var(--vico-text-muted)' }
          }
        >
          {t.links.rssTab} ({feeds.length})
        </button>
      </div>

      {tab === 'links' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Add/Edit Link Form */}
          <form onSubmit={handleSaveLink} className="lg:col-span-4 vico-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-display font-bold text-base">
              {editingId ? t.edit : t.links.addLink}
            </h2>
            {linkErr && <p className="text-xs text-rose-500">{linkErr}</p>}
            <input
              type="text"
              value={url}
              disabled={!canEdit}
              onChange={(e) => {
                setUrl(e.target.value);
                setLinkErr('');
              }}
              placeholder={t.links.urlPlaceholder}
              aria-label="URL"
              className="w-full px-3 py-2 rounded-xl text-xs font-mono-code border"
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
                color: 'var(--vico-text)',
              }}
            />
            <input
              type="text"
              value={title}
              disabled={!canEdit}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.links.titlePlaceholder}
              aria-label={t.links.titlePlaceholder}
              className="w-full px-3 py-2 rounded-xl text-sm border"
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
                color: 'var(--vico-text)',
              }}
            />
            <textarea
              rows={2}
              value={desc}
              disabled={!canEdit}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={t.links.descPlaceholder}
              aria-label={t.links.descPlaceholder}
              className="w-full px-3 py-2 rounded-xl text-sm border resize-none"
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
                color: 'var(--vico-text)',
              }}
            />
            <input
              type="text"
              value={tagsRaw}
              disabled={!canEdit}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder={t.links.tagsPlaceholder}
              aria-label="Tags"
              className="w-full px-3 py-2 rounded-xl text-xs border"
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
                color: 'var(--vico-text)',
              }}
            />
            {(title || url) && (
              <p className="text-[11px]" style={{ color: 'var(--vico-text-muted)' }}>
                {t.links.autoTagHint} <strong className="text-sky-600 dark:text-sky-400">{autoPreview.map((s) => `#${s}`).join(' ')}</strong>
              </p>
            )}
            {canEdit && (
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                >
                  <Plus className="w-4 h-4" />
                  <span>{editingId ? t.save : t.links.addLink}</span>
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setUrl('');
                      setTitle('');
                      setDesc('');
                      setTagsRaw('');
                    }}
                    className="px-3 py-2 rounded-xl text-xs border cursor-pointer"
                    style={{ borderColor: 'var(--vico-border)' }}
                  >
                    {t.cancel}
                  </button>
                )}
              </div>
            )}
          </form>

          {/* Saved Links + Tag Filter */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setSelectedTag('ALL')}
                className="px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                style={
                  selectedTag === 'ALL'
                    ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'transparent' }
                    : { borderColor: 'var(--vico-border)', background: 'var(--vico-surface)' }
                }
              >
                {t.all} ({links.length})
              </button>
              {allTags.map((tg) => (
                <button
                  key={tg}
                  type="button"
                  onClick={() => setSelectedTag(tg)}
                  className="px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                  style={
                    selectedTag === tg
                      ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'transparent' }
                      : { borderColor: 'var(--vico-border)', background: 'var(--vico-surface)' }
                  }
                >
                  #{tg}
                </button>
              ))}
            </div>

            {filteredLinks.length === 0 ? (
              <div className="vico-glass rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--vico-text-muted)' }}>
                {t.links.emptyLinks}
              </div>
            ) : (
              <div className="vico-glass rounded-2xl divide-y" style={{ borderColor: 'var(--vico-border)' }}>
                {filteredLinks.map((lnk) => (
                  <article key={lnk.id} className="p-4 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-sm text-white shrink-0 mt-0.5"
                        style={{ background: 'linear-gradient(135deg, var(--vico-accent), var(--vico-accent-2))' }}
                        aria-hidden="true"
                      >
                        {lnk.favicon || getDomainFaviconLetter(lnk.url)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <a
                          href={lnk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-display font-bold text-sm sm:text-base hover:underline inline-flex items-center gap-1.5"
                        >
                          <span className="truncate">{lnk.title}</span>
                          <ExternalLink className="w-3.5 h-3.5 opacity-55 shrink-0" />
                        </a>
                        <p className="text-xs mt-0.5 opacity-65 font-mono-code truncate">
                          {getSafeHost(lnk.url)} · {lnk.tags.map((tg) => `#${tg}`).join(' ')}
                        </p>
                        {lnk.description && (
                          <p className="text-xs sm:text-sm mt-1.5 opacity-85 leading-relaxed">
                            {lnk.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditLink(lnk)}
                          aria-label={`${t.edit} ${lnk.title}`}
                          className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onHaptic();
                            onDeleteLink(lnk.id);
                          }}
                          aria-label={`${t.delete} ${lnk.title}`}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Integrated Offline-Ready RSS Reader */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-4">
            <form onSubmit={handleAddFeed} className="vico-glass rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base flex items-center gap-2">
                  <Rss className="w-4 h-4 text-sky-500" />
                  <span>{t.links.addFeed}</span>
                </h2>
                <button
                  type="button"
                  onClick={handleRefreshAll}
                  className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--vico-accent)' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>{t.links.refreshFeeds}</span>
                </button>
              </div>
              <input
                type="text"
                value={feedTitle}
                disabled={!canEdit}
                onChange={(e) => setFeedTitle(e.target.value)}
                placeholder={t.links.feedNamePlaceholder}
                className="w-full px-3 py-2 rounded-xl text-sm border"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                  color: 'var(--vico-text)',
                }}
              />
              <input
                type="text"
                value={feedUrl}
                disabled={!canEdit}
                onChange={(e) => setFeedUrl(e.target.value)}
                placeholder={t.links.feedUrlPlaceholder}
                className="w-full px-3 py-2 rounded-xl text-xs font-mono-code border"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                  color: 'var(--vico-text)',
                }}
              />
              <select
                value={feedCat}
                disabled={!canEdit}
                onChange={(e) => setFeedCat(e.target.value as RssFeed['category'])}
                aria-label="Feed category"
                className="w-full px-3 py-2 rounded-xl text-sm border"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                  color: 'var(--vico-text)',
                }}
              >
                <option value="Technology">Technology</option>
                <option value="Science">Science</option>
                <option value="Medicine">Medicine</option>
                <option value="General">General</option>
              </select>
              {canEdit && (
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl text-sm font-semibold cursor-pointer"
                  style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                >
                  {t.links.addFeed}
                </button>
              )}
            </form>

            {/* Feed list */}
            <div className="vico-glass rounded-2xl p-3 space-y-1">
              <button
                type="button"
                onClick={() => setSelectedFeedId('ALL')}
                className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer"
                style={
                  selectedFeedId === 'ALL'
                    ? { background: 'var(--vico-accent-soft)', color: 'var(--vico-accent)' }
                    : undefined
                }
              >
                <span>{t.all}</span>
                <span className="font-mono-code tabular-nums">
                  {feeds.reduce((acc, f) => acc + f.articles.length, 0)}
                </span>
              </button>
              {feeds.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-xl"
                  style={
                    selectedFeedId === f.id
                      ? { background: 'var(--vico-accent-soft)' }
                      : undefined
                  }
                >
                  <button
                    type="button"
                    onClick={() => setSelectedFeedId(f.id)}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <p className="text-xs font-semibold truncate">{f.title}</p>
                    <p className="text-[10px] opacity-60 truncate">
                      {f.category} · {t.links.cachedOffline}
                    </p>
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onDeleteFeed(f.id)}
                      aria-label={`${t.delete} ${f.title}`}
                      className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* RSS Articles List */}
          <div className="lg:col-span-8 vico-glass rounded-2xl divide-y" style={{ borderColor: 'var(--vico-border)' }}>
            {visibleArticles.map((art) => (
              <article key={art.id} className="p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs opacity-70">
                  <span
                    className="w-5 h-5 rounded text-[10px] font-bold text-white inline-flex items-center justify-center"
                    style={{ background: art.faviconColor }}
                    aria-hidden="true"
                  >
                    {art.faviconLetter}
                  </span>
                  <span className="font-semibold">{art.feedTitle}</span>
                  <span>·</span>
                  <span>{art.category}</span>
                  <span>·</span>
                  <span>{art.publishedAt}</span>
                </div>
                <h3 className="font-display font-bold text-base sm:text-lg leading-snug">
                  {art.title}
                </h3>
                <p className="text-sm leading-relaxed opacity-85">{art.summary}</p>
                <div className="pt-1 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onHaptic();
                      onOpenReader({
                        title: art.title,
                        source: art.feedTitle,
                        category: art.category,
                        url: art.url,
                        publishedAt: art.publishedAt,
                        summary: art.summary,
                        paragraphs: art.content.split(/\n{2,}/).filter(Boolean),
                        faviconBg: art.faviconColor,
                        faviconGlyph: art.faviconLetter,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{t.links.openReader}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
