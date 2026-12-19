import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Code2,
  FileText,
  GitBranch,
  Link2,
  Mic,
  Newspaper,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { LangCode } from '../types';
import type { Translations } from '../data/i18n';
import {
  buildGlobalSearchResults,
  type GlobalSearchDataset,
  type GlobalSearchResult,
  type GlobalSearchResultKind,
} from '../utils/sortAndSearch';

interface GlobalSearchBarProps {
  t: Translations;
  lang: LangCode;
  data: GlobalSearchDataset;
  onSelectResult: (result: GlobalSearchResult) => void;
  onHaptic: () => void;
}

const KIND_ICON: Record<GlobalSearchResultKind, React.FC<{ className?: string }>> = {
  note: FileText,
  alarm: BellRing,
  reminder: CheckCircle2,
  link: Link2,
  rss: Newspaper,
  voice: Mic,
  mindmap: GitBranch,
  sandbox: Code2,
};

const KIND_COLOR: Record<GlobalSearchResultKind, string> = {
  note: 'text-sky-500',
  alarm: 'text-rose-500',
  reminder: 'text-indigo-500',
  link: 'text-emerald-500',
  rss: 'text-amber-500',
  voice: 'text-cyan-500',
  mindmap: 'text-violet-500',
  sandbox: 'text-fuchsia-500',
};

export const GlobalSearchBar: React.FC<GlobalSearchBarProps> = ({
  t,
  lang,
  data,
  onSelectResult,
  onHaptic,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  const { results, suggestions } = useMemo(
    () => buildGlobalSearchResults(query, data, 14, 6),
    [query, data]
  );

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileOpen(true);
          window.setTimeout(() => mobileInputRef.current?.focus(), 20);
        } else {
          setOpen(true);
          inputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleChooseResult = (item: GlobalSearchResult) => {
    onHaptic();
    onSelectResult(item);
    setOpen(false);
    setMobileOpen(false);
    setQuery('');
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      setMobileOpen(false);
      e.currentTarget.blur();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      setActiveIdx((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
      return;
    }
    if (e.key === 'Enter' && results.length > 0) {
      e.preventDefault();
      handleChooseResult(results[activeIdx] || results[0]);
    }
  };

  const formatShortDate = (ts: number) => {
    if (!ts) return '';
    try {
      const locale = lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'es-ES';
      return new Date(ts).toLocaleDateString(locale, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  const renderDropdownContent = () => (
    <div
      data-testid="global-search-dropdown"
      className="vico-glass-strong rounded-2xl border shadow-2xl overflow-hidden max-h-[68vh] flex flex-col"
      style={{ borderColor: 'var(--vico-border-strong)' }}
    >
      {suggestions.length > 0 && (
        <div
          className="px-3 py-2 border-b space-y-1.5"
          style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider opacity-65 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-sky-500" />
            <span>{t.globalSearch.suggestionsLabel}</span>
          </p>
          <div className="flex items-center gap-1.5 flex-wrap">
            {suggestions.map((term) => (
              <button
                key={term}
                type="button"
                data-testid="global-search-suggestion"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onHaptic();
                  setQuery(term);
                  inputRef.current?.focus();
                  mobileInputRef.current?.focus();
                }}
                className="px-2 py-0.5 rounded-lg text-[11px] font-semibold border cursor-pointer hover:opacity-80 transition-opacity"
                style={{
                  background: 'var(--vico-surface)',
                  borderColor: 'var(--vico-border)',
                  color: 'var(--vico-text)',
                }}
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-y-auto flex-1 py-1.5">
        <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider opacity-60">
          {query.trim() ? `${t.globalSearch.resultsLabel} (${results.length})` : t.globalSearch.recentLabel}
        </p>

        {results.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs" style={{ color: 'var(--vico-text-muted)' }}>
            {t.globalSearch.noResults}
          </p>
        ) : (
          results.map((item, idx) => {
            const Icon = KIND_ICON[item.kind];
            const isActive = idx === activeIdx;
            return (
              <button
                key={`${item.kind}_${item.id}_${item.feedArticleId || idx}`}
                type="button"
                data-testid="global-search-result"
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleChooseResult(item)}
                className="w-full px-3 py-2 text-left flex items-start gap-2.5 cursor-pointer transition-colors"
                style={
                  isActive
                    ? { background: 'var(--vico-accent-soft)' }
                    : undefined
                }
              >
                <span className={`mt-0.5 shrink-0 ${KIND_COLOR[item.kind]}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">
                      {item.emoji && (
                        <span className="mr-1" aria-hidden="true">
                          {item.emoji}
                        </span>
                      )}
                      {item.title}
                    </span>
                    <span className="text-[10px] font-mono-code opacity-60 shrink-0 whitespace-nowrap">
                      {t.globalSearch.types[item.kind]}
                      {item.timestamp ? ` · ${formatShortDate(item.timestamp)}` : ''}
                    </span>
                  </span>
                  {item.subtitle && (
                    <span
                      className="block text-[11px] truncate mt-0.5"
                      style={{ color: 'var(--vico-text-muted)' }}
                    >
                      {item.subtitle}
                    </span>
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative flex items-center shrink-0">
      {/* Desktop inline global search */}
      <div className="hidden md:block relative w-56 lg:w-72 xl:w-80">
        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-55 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          role="searchbox"
          value={query}
          data-testid="global-search-input"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder={t.globalSearch.placeholder}
          aria-label={t.globalSearch.openSearchLabel}
          className="w-full h-8 pl-8 pr-7 rounded-lg text-xs border focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          style={{
            background: 'var(--vico-surface-subtle)',
            borderColor: 'var(--vico-border)',
            color: 'var(--vico-text)',
          }}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label={t.globalSearch.clearLabel}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        )}

        {open && (
          <div className="absolute right-0 top-10 w-[340px] lg:w-[400px] z-[90]">
            {renderDropdownContent()}
          </div>
        )}
      </div>

      {/* Mobile trigger button */}
      <button
        type="button"
        onClick={() => {
          onHaptic();
          setMobileOpen((v) => !v);
          window.setTimeout(() => mobileInputRef.current?.focus(), 40);
        }}
        aria-label={t.globalSearch.openSearchLabel}
        data-testid="global-search-mobile-btn"
        className="md:hidden h-8 w-7 rounded-lg flex items-center justify-center border cursor-pointer shrink-0 hover:opacity-85"
        style={{
          background: mobileOpen ? 'var(--vico-accent-soft)' : 'var(--vico-surface-subtle)',
          color: mobileOpen ? 'var(--vico-accent)' : 'var(--vico-text)',
          borderColor: 'var(--vico-border)',
        }}
      >
        <Search className="w-3.5 h-3.5" />
      </button>

      {/* Mobile full-width dropdown panel */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-x-0 top-14 z-[90] px-2 pt-2 pb-3 space-y-2 border-b shadow-2xl"
          style={{
            background: 'var(--vico-surface-strong)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            borderColor: 'var(--vico-border)',
          }}
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-55 pointer-events-none" />
              <input
                ref={mobileInputRef}
                type="text"
                role="searchbox"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder={t.globalSearch.placeholder}
                aria-label={t.globalSearch.openSearchLabel}
                className="w-full h-9 pl-9 pr-8 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                style={{
                  background: 'var(--vico-surface)',
                  borderColor: 'var(--vico-border)',
                  color: 'var(--vico-text)',
                }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    mobileInputRef.current?.focus();
                  }}
                  aria-label={t.globalSearch.clearLabel}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label={t.close}
              className="h-9 px-3 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface)' }}
            >
              {t.close}
            </button>
          </div>

          {renderDropdownContent()}
        </div>
      )}
    </div>
  );
};
