import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ExternalLink,
  Printer,
  Share2,
  Type,
} from 'lucide-react';
import type { LangCode } from '../types';
import type { Translations } from '../data/i18n';

export interface ReadableArticle {
  title: string;
  source: string;
  category: string;
  url: string;
  publishedAt: string;
  summary?: string;
  paragraphs: string[];
  faviconBg?: string;
  faviconGlyph?: string;
}

interface NewsReaderModalProps {
  article: ReadableArticle | null;
  t: Translations;
  lang: LangCode;
  onClose: () => void;
  onHaptic: () => void;
}

export const NewsReaderModal: React.FC<NewsReaderModalProps> = ({
  article,
  t,
  lang,
  onClose,
  onHaptic,
}) => {
  const [readerMode, setReaderMode] = useState(true);
  const [useSerif, setUseSerif] = useState(true);
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!article) return null;

  const handlePrint = () => {
    onHaptic();
    window.print();
  };

  const handleShare = async () => {
    onHaptic();
    if (navigator.share) {
      try {
        await navigator.share({
          title: article.title,
          text: article.summary || article.title,
          url: article.url,
        });
        return;
      } catch {
        // user dismissed or unsupported in iframe -> show fallback links
      }
    }
    setShowShareMenu((prev) => !prev);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${article.title} — ${article.url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const textSizeClass =
    fontSize === 'sm' ? 'text-[15px] leading-7' : fontSize === 'lg' ? 'text-[19px] leading-9' : 'text-[17px] leading-8';

  const encodedUrl = encodeURIComponent(article.url);
  const encodedTitle = encodeURIComponent(article.title);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/65 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-article-title"
    >
      {/* Action Toolbar */}
      <div
        className="no-print safe-top w-full border-b px-3 sm:px-6 py-3 flex items-center justify-between gap-2 flex-wrap"
        style={{
          background: 'var(--vico-surface-strong)',
          borderColor: 'var(--vico-border)',
        }}
      >
        <button
          type="button"
          onClick={() => {
            onHaptic();
            onClose();
          }}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-semibold border cursor-pointer hover:opacity-85"
          style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.back}</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {readerMode && (
            <>
              <button
                type="button"
                onClick={() => setUseSerif((s) => !s)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--vico-border)' }}
                aria-label="Toggle serif or sans typography"
              >
                <Type className="w-3.5 h-3.5" />
                <span>{useSerif ? 'Serif' : 'Sans'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setFontSize((s) => (s === 'sm' ? 'md' : s === 'md' ? 'lg' : 'sm'))
                }
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer font-mono-code"
                style={{ borderColor: 'var(--vico-border)' }}
                aria-label="Cycle text size"
              >
                {fontSize === 'sm' ? 'A-' : fontSize === 'lg' ? 'A+' : 'A'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              onHaptic();
              setReaderMode((m) => !m);
            }}
            aria-pressed={readerMode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer border"
            style={
              readerMode
                ? {
                    background: 'var(--vico-accent)',
                    color: 'var(--vico-accent-fg)',
                    borderColor: 'transparent',
                  }
                : { borderColor: 'var(--vico-border)' }
            }
          >
            <BookOpen className="w-4 h-4" />
            <span>{readerMode ? t.readingMode : t.standardMode}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">{t.print}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer"
              style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
            >
              <Share2 className="w-4 h-4" />
              <span className="hidden sm:inline">{t.share}</span>
            </button>

            {showShareMenu && (
              <div
                className="absolute right-0 mt-2 w-56 rounded-xl p-2 shadow-2xl border z-20 flex flex-col gap-1"
                style={{
                  background: 'var(--vico-surface-strong)',
                  borderColor: 'var(--vico-border)',
                }}
              >
                <button
                  type="button"
                  onClick={handleCopy}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between hover:opacity-80 cursor-pointer"
                  style={{ background: 'var(--vico-surface-subtle)' }}
                >
                  <span>
                    {copied
                      ? lang === 'zh'
                        ? '已复制'
                        : lang === 'en'
                        ? 'Copied'
                        : 'Copiado'
                      : lang === 'zh'
                      ? '复制链接'
                      : lang === 'en'
                      ? 'Copy link'
                      : 'Copiar enlace'}
                  </span>
                  {copied && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                </button>
                <a
                  href={`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-lg text-xs font-medium hover:underline"
                >
                  WhatsApp
                </a>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-lg text-xs font-medium hover:underline"
                >
                  X / Twitter
                </a>
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-lg text-xs font-medium hover:underline"
                >
                  LinkedIn
                </a>
                <a
                  href={`mailto:?subject=${encodedTitle}&body=${encodedUrl}`}
                  className="px-3 py-2 rounded-lg text-xs font-medium hover:underline"
                >
                  Email
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Article Canvas */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-8">
        <article
          id="vico-printable-article"
          className={`mx-auto rounded-2xl p-6 sm:p-10 border transition-all ${
            readerMode
              ? 'max-w-[72ch] bg-white text-slate-900 border-slate-200 shadow-2xl'
              : 'max-w-4xl vico-glass-strong'
          }`}
        >
          <div className="flex items-center gap-2 text-xs mb-4 opacity-75">
            {article.faviconGlyph && (
              <span
                className="w-5 h-5 rounded text-[10px] font-bold text-white inline-flex items-center justify-center"
                style={{ background: article.faviconBg || '#0284c7' }}
                aria-hidden="true"
              >
                {article.faviconGlyph}
              </span>
            )}
            <span className="font-semibold">{article.source}</span>
            <span aria-hidden="true">·</span>
            <span>{article.category}</span>
            <span aria-hidden="true">·</span>
            <span>{article.publishedAt}</span>
          </div>

          <h1
            id="reader-article-title"
            className={`font-bold tracking-tight mb-5 ${
              readerMode && useSerif ? 'font-reader-serif text-3xl sm:text-4xl leading-tight' : 'font-display text-2xl sm:text-3xl leading-tight'
            }`}
          >
            {article.title}
          </h1>

          {article.summary && (
            <p
              className={`mb-6 pb-6 border-b text-base sm:text-lg leading-relaxed ${
                readerMode ? 'text-slate-600 border-slate-200' : 'border-white/10 opacity-85'
              }`}
            >
              {article.summary}
            </p>
          )}

          <div
            className={`space-y-5 ${textSizeClass} ${
              readerMode && useSerif ? 'font-reader-serif' : ''
            }`}
          >
            {article.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>

          <div
            className={`no-print mt-8 pt-6 border-t flex items-center justify-between gap-4 flex-wrap text-xs ${
              readerMode ? 'border-slate-200 text-slate-500' : 'opacity-70'
            }`}
          >
            <span className="truncate max-w-md font-mono-code">{article.url}</span>
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-sky-600 hover:underline whitespace-nowrap"
            >
              <span>
                {lang === 'zh'
                  ? '查看原文'
                  : lang === 'en'
                  ? 'Original source'
                  : 'Fuente original'}
              </span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </article>
      </div>
    </div>
  );
};
