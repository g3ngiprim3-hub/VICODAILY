import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Smile, X } from 'lucide-react';
import type { LangCode } from '../types';

export interface EmojiCategory {
  id: 'work' | 'urgent' | 'health' | 'ideas' | 'general';
  icon: string;
  shortLabel: Record<LangCode, string>;
  label: Record<LangCode, string>;
  emojis: string[];
}

export const UNICODE_EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'work',
    icon: '💼',
    shortLabel: { es: 'Trabajo', en: 'Work', zh: '工作' },
    label: { es: 'Trabajo / Finanzas', en: 'Work / Finance', zh: '工作 / 财务' },
    emojis: ['💼', '📊', '💰', '🧾', '📅', '📌', '💻', '📈', '🏢', '✍️', '🗂️', '📞'],
  },
  {
    id: 'urgent',
    icon: '⚡',
    shortLabel: { es: 'Urgente', en: 'Urgent', zh: '紧急' },
    label: { es: 'Urgente / Prioridad', en: 'Urgent / Priority', zh: '紧急 / 优先' },
    emojis: ['🔥', '⚡', '🚨', '❗', '⏰', '🎯', '🔔', '⚠️', '🚀', '🏁', '🛑', '⏳'],
  },
  {
    id: 'health',
    icon: '🏠',
    shortLabel: { es: 'Salud', en: 'Health', zh: '健康' },
    label: { es: 'Salud / Hogar', en: 'Health / Home', zh: '健康 / 居家' },
    emojis: ['🩺', '💊', '💧', '🏃', '🥗', '😴', '🏠', '🛒', '🧹', '🌿', '🧘', '🍽️'],
  },
  {
    id: 'ideas',
    icon: '💡',
    shortLabel: { es: 'Ideas', en: 'Ideas', zh: '灵感' },
    label: { es: 'Ideas / Estudio', en: 'Ideas / Study', zh: '灵感 / 学习' },
    emojis: ['💡', '📚', '🧠', '📝', '🎓', '🔬', '🎨', '🧩', '🔍', '🗒️', '🎧', '🔭'],
  },
  {
    id: 'general',
    icon: '⭐',
    shortLabel: { es: 'General', en: 'General', zh: '常用' },
    label: { es: 'Generales', en: 'General', zh: '通用' },
    emojis: ['⭐', '✅', '❤️', '🎉', '👍', '🌟', '🔒', '🎁', '🎵', '☕', '🌈', '✨'],
  },
];

interface EmojiPickerButtonProps {
  value?: string;
  onChange: (emoji: string | undefined) => void;
  lang: LangCode;
  disabled?: boolean;
  onHaptic?: () => void;
  testId?: string;
  iconOnly?: boolean;
}

interface PopoverCoords {
  left: number;
  top?: number;
  bottom?: number;
  width: number;
  maxHeight: number;
}

function measurePopoverCoords(el: HTMLElement): PopoverCoords {
  const rect = el.getBoundingClientRect();
  const margin = 8;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(352, Math.max(260, vw - margin * 2));
  const preferredHeight = 196;

  let left = rect.left;
  if (left + width > vw - margin) {
    left = vw - margin - width;
  }
  if (left < margin) {
    left = margin;
  }

  const spaceBelow = vh - rect.bottom - margin - 6;
  const spaceAbove = rect.top - margin - 6;
  const openAbove = spaceBelow < preferredHeight && spaceAbove > spaceBelow;
  const available = openAbove ? spaceAbove : spaceBelow;
  const maxHeight = Math.max(preferredHeight, Math.min(260, available));

  if (openAbove) {
    const bottom = Math.max(margin, Math.min(vh - margin - preferredHeight, vh - rect.top + 6));
    return {
      left,
      bottom,
      width,
      maxHeight,
    };
  }

  const top = Math.max(margin, Math.min(vh - margin - preferredHeight, rect.bottom + 6));
  return {
    left,
    top,
    width,
    maxHeight,
  };
}

export const EmojiPickerButton: React.FC<EmojiPickerButtonProps> = ({
  value,
  onChange,
  lang,
  disabled = false,
  onHaptic,
  testId = 'emoji-picker-btn',
  iconOnly = false,
}) => {
  const [open, setOpen] = useState(false);
  const [activeCatId, setActiveCatId] = useState<EmojiCategory['id']>('work');
  const [panelRevealed, setPanelRevealed] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const pointerSelectedRef = useRef(false);
  const pointerClearedRef = useRef(false);
  const pointerTabRef = useRef<EmojiCategory['id'] | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const revealRafRef = useRef<number | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const triggerPanelTransition = useCallback(() => {
    if (revealRafRef.current !== null) {
      window.cancelAnimationFrame(revealRafRef.current);
      revealRafRef.current = null;
    }
    setPanelRevealed(false);
    revealRafRef.current = window.requestAnimationFrame(() => {
      revealRafRef.current = window.requestAnimationFrame(() => {
        setPanelRevealed(true);
        revealRafRef.current = null;
      });
    });
  }, []);

  const labels = {
    emojiBtn: 'Emoji',
    chooseEmoji: lang === 'zh' ? '选择表情符号' : lang === 'en' ? 'Choose emoji' : 'Elegir emoji',
    remove: lang === 'zh' ? '清除' : lang === 'en' ? 'Remove' : 'Quitar',
  };

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    setCoords(measurePopoverCoords(el));
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) {
      clearCloseTimer();
      if (revealRafRef.current !== null) {
        window.cancelAnimationFrame(revealRafRef.current);
        revealRafRef.current = null;
      }
      setPanelRevealed(false);
      pointerSelectedRef.current = false;
      pointerClearedRef.current = false;
      pointerTabRef.current = null;
      return;
    }

    triggerPanelTransition();

    const isInsidePicker = (e: Event): boolean => {
      const target = e.target as Node | null;
      if (target && (containerRef.current?.contains(target) || popoverRef.current?.contains(target))) {
        return true;
      }
      const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
      return path.some((node) => node === containerRef.current || node === popoverRef.current);
    };

    const handleOutsidePress = (e: Event) => {
      if (isInsidePicker(e)) return;
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleReposition = (e: Event) => {
      const target = e.target as Node | null;
      if (target && popoverRef.current?.contains(target)) return;
      updatePosition();
    };

    document.addEventListener('pointerdown', handleOutsidePress);
    document.addEventListener('mousedown', handleOutsidePress);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      clearCloseTimer();
      if (revealRafRef.current !== null) {
        window.cancelAnimationFrame(revealRafRef.current);
        revealRafRef.current = null;
      }
      document.removeEventListener('pointerdown', handleOutsidePress);
      document.removeEventListener('mousedown', handleOutsidePress);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition, clearCloseTimer, triggerPanelTransition]);

  const activeCategory =
    UNICODE_EMOJI_CATEGORIES.find((cat) => cat.id === activeCatId) || UNICODE_EMOJI_CATEGORIES[0];

  const selectCategory = (catId: EmojiCategory['id']) => {
    onHaptic?.();
    if (catId !== activeCatId) {
      setActiveCatId(catId);
      triggerPanelTransition();
    }
  };

  const applyEmojiSelection = (emoji: string) => {
    onHaptic?.();
    onChange(emoji === value ? undefined : emoji);
  };

  const applyClear = () => {
    onHaptic?.();
    onChange(undefined);
  };

  const handleToggleOpen = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    onHaptic?.();
    if (open) {
      setOpen(false);
      return;
    }
    if (triggerRef.current && typeof window !== 'undefined') {
      setCoords(measurePopoverCoords(triggerRef.current));
    }
    setOpen(true);
  };

  const popoverNode =
    open && coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={labels.chooseEmoji}
            data-testid={`${testId}-popover`}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="fixed z-[9999] rounded-2xl border shadow-2xl flex flex-row items-stretch overflow-hidden backdrop-blur-xl"
            style={{
              zIndex: 9999,
              left: `${coords.left}px`,
              ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
              ...(coords.bottom !== undefined ? { bottom: `${coords.bottom}px` } : {}),
              width: `${coords.width}px`,
              maxHeight: `${coords.maxHeight}px`,
              background: 'var(--vico-surface-strong)',
              borderColor: 'var(--vico-border)',
              color: 'var(--vico-text)',
            }}
          >
            {/* Left Vertical Category List */}
            <div
              className="w-[108px] sm:w-[118px] p-1.5 border-r shrink-0 flex flex-col gap-1 overflow-y-auto"
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
              }}
              role="tablist"
              aria-orientation="vertical"
              aria-label={labels.chooseEmoji}
            >
              {UNICODE_EMOJI_CATEGORIES.map((cat) => {
                const isActive = cat.id === activeCategory.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    title={cat.label[lang]}
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      e.preventDefault();
                      e.stopPropagation();
                      pointerTabRef.current = cat.id;
                      selectCategory(cat.id);
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (pointerTabRef.current !== cat.id) {
                        selectCategory(cat.id);
                      }
                      pointerTabRef.current = null;
                    }}
                    className="flex items-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors text-left"
                    style={
                      isActive
                        ? {
                            background: 'var(--vico-accent)',
                            color: 'var(--vico-accent-fg)',
                          }
                        : {
                            color: 'var(--vico-text-muted)',
                          }
                    }
                  >
                    <span className="text-sm leading-none shrink-0" aria-hidden="true">
                      {cat.icon}
                    </span>
                    <span className="truncate leading-tight">
                      {cat.shortLabel[lang]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right Panel (Priority / Category Emojis) with Smooth Side Transition */}
            <div
              className={`flex-1 min-w-0 flex flex-col overflow-hidden transition-all duration-200 ease-out ${
                panelRevealed ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-2'
              }`}
            >
              {/* Active Category Title & Remove Action */}
              <div
                className="px-2.5 py-1.5 flex items-center justify-between gap-2 border-b shrink-0"
                style={{ borderColor: 'var(--vico-border)' }}
              >
                <span
                  className="text-[11px] font-semibold truncate"
                  style={{ color: 'var(--vico-text-muted)' }}
                >
                  {activeCategory.label[lang]}
                </span>
                {value && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      e.preventDefault();
                      e.stopPropagation();
                      pointerClearedRef.current = true;
                      applyClear();
                      clearCloseTimer();
                      closeTimerRef.current = window.setTimeout(() => {
                        pointerClearedRef.current = false;
                        setOpen(false);
                      }, 120);
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      clearCloseTimer();
                      if (!pointerClearedRef.current) {
                        applyClear();
                      }
                      pointerClearedRef.current = false;
                      setOpen(false);
                    }}
                    data-testid={`${testId}-clear-in-popover`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3" />
                    <span>{labels.remove}</span>
                  </button>
                )}
              </div>

              {/* Compact 4x3 Unicode Emoji Grid */}
              <div className="p-2 overflow-y-auto grid grid-cols-4 gap-1 flex-1 content-start">
                {activeCategory.emojis.map((em) => {
                  const selected = value === em;
                  return (
                    <button
                      key={em}
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onMouseDown={(e) => {
                        if (e.button !== 0) return;
                        e.preventDefault();
                        e.stopPropagation();
                        pointerSelectedRef.current = true;
                        applyEmojiSelection(em);
                        clearCloseTimer();
                        closeTimerRef.current = window.setTimeout(() => {
                          pointerSelectedRef.current = false;
                          setOpen(false);
                        }, 120);
                      }}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        clearCloseTimer();
                        if (!pointerSelectedRef.current) {
                          applyEmojiSelection(em);
                        }
                        pointerSelectedRef.current = false;
                        setOpen(false);
                      }}
                      aria-label={em}
                      aria-pressed={selected}
                      className="h-9 rounded-lg flex items-center justify-center text-lg leading-none cursor-pointer transition-transform hover:scale-110 active:scale-95 border"
                      style={
                        selected
                          ? {
                              background: 'var(--vico-accent-soft)',
                              borderColor: 'var(--vico-accent)',
                            }
                          : {
                              background: 'transparent',
                              borderColor: 'transparent',
                            }
                      }
                    >
                      {em}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className="inline-flex items-center gap-1">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={value ? `${labels.chooseEmoji}: ${value}` : labels.chooseEmoji}
        title={labels.chooseEmoji}
        data-testid={testId}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
        }}
        onClick={handleToggleOpen}
        className={`inline-flex items-center justify-center rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-45 hover:opacity-90 transition-colors whitespace-nowrap ${
          iconOnly ? 'w-7 h-7 p-0' : 'gap-1.5 px-2.5 min-h-[34px] rounded-xl'
        }`}
        style={
          open || value
            ? {
                background: 'var(--vico-accent-soft)',
                borderColor: 'var(--vico-accent)',
                color: 'var(--vico-text)',
              }
            : {
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
                color: 'var(--vico-text)',
              }
        }
      >
        {value ? (
          <span className={iconOnly ? 'text-sm leading-none' : 'text-base leading-none'} aria-hidden="true">
            {value}
          </span>
        ) : (
          <Smile className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
        )}
        {!iconOnly && <span>{labels.emojiBtn}</span>}
        {!iconOnly && (
          <ChevronDown
            className={`w-3 h-3 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        )}
      </button>

      {value && !disabled && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            applyClear();
            setOpen(false);
          }}
          title={labels.remove}
          aria-label={labels.remove}
          data-testid={`${testId}-remove`}
          className={`inline-flex items-center justify-center w-7 border text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 cursor-pointer transition-colors shrink-0 ${
            iconOnly ? 'h-7 rounded-lg' : 'h-[34px] rounded-xl'
          }`}
          style={{
            background: 'var(--vico-surface-subtle)',
            borderColor: 'var(--vico-border)',
          }}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}

      {popoverNode}
    </div>
  );
};
