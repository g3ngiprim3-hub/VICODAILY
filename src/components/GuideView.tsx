import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
} from 'lucide-react';
import type { AppSection, LangCode } from '../types';
import type { Translations } from '../data/i18n';
import { GUIDE_SLIDES } from '../data/seedData';

interface GuideViewProps {
  t: Translations;
  lang: LangCode;
  onNavigate: (section: AppSection) => void;
  onHaptic: () => void;
}

export const GuideView: React.FC<GuideViewProps> = ({
  t,
  lang,
  onNavigate,
  onHaptic,
}) => {
  const [index, setIndex] = useState(0);
  const slide = GUIDE_SLIDES[index];
  const total = GUIDE_SLIDES.length;

  const prev = () => {
    onHaptic();
    setIndex((i) => (i - 1 + total) % total);
  };

  const next = () => {
    onHaptic();
    setIndex((i) => (i + 1) % total);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
          {t.guide.title}
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--vico-text-muted)' }}>
          {t.guide.subtitle}
        </p>
      </div>

      {/* Step Selector Pagination Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {GUIDE_SLIDES.map((s, i) => {
          const active = i === index;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                onHaptic();
                setIndex(i);
              }}
              aria-current={active ? 'step' : undefined}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-all"
              style={
                active
                  ? {
                      background: 'var(--vico-accent)',
                      color: 'var(--vico-accent-fg)',
                      borderColor: 'transparent',
                    }
                  : {
                      background: 'var(--vico-surface)',
                      borderColor: 'var(--vico-border)',
                      color: 'var(--vico-text-muted)',
                    }
              }
            >
              {s.badge}. {s.title[lang].split(' ')[0]}
            </button>
          );
        })}
      </div>

      {/* Animated Step Card */}
      <article
        key={`${slide.id}_${lang}`}
        className="vico-glass rounded-3xl p-6 sm:p-10 space-y-6 animate-blur-reveal"
      >
        <div className="flex items-center justify-between gap-2 text-xs font-semibold" style={{ color: 'var(--vico-accent)' }}>
          <span className="font-mono-code tabular-nums">
            {t.guide.stepOf} {index + 1} / {total}
          </span>
          <span className="uppercase">{lang}</span>
        </div>

        <div className="space-y-2">
          <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
            {slide.badge}. {slide.title[lang]}
          </h2>
          <p className="text-base leading-relaxed" style={{ color: 'var(--vico-text-muted)' }}>
            {slide.summary[lang]}
          </p>
        </div>

        <ul className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--vico-border)' }}>
          {slide.bullets[lang].map((line, i) => (
            <li key={i} className="flex items-start gap-3 text-sm sm:text-[15px] leading-relaxed">
              <span
                className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                style={{ background: 'var(--vico-accent-soft)', color: 'var(--vico-accent)' }}
                aria-hidden="true"
              >
                <Check className="w-3 h-3" />
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ul>

        <div
          className="p-4 rounded-2xl border flex items-start gap-3 text-xs sm:text-sm"
          style={{
            background: 'var(--vico-surface-subtle)',
            borderColor: 'var(--vico-border)',
          }}
        >
          <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p style={{ color: 'var(--vico-text-muted)' }}>{slide.tip[lang]}</p>
        </div>

        {/* Bottom Navigation */}
        <div className="pt-2 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prev}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{t.guide.prev}</span>
            </button>
            <button
              type="button"
              onClick={next}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
            >
              <span>{t.guide.next}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onHaptic();
              onNavigate(slide.section);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
            style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
          >
            <span>{t.guide.goToFeature}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </article>
    </div>
  );
};
