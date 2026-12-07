import React, { useEffect, useRef } from 'react';
import {
  BellRing,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Code2,
  Gem,
  Link2,
  Settings,
  StickyNote,
  Users,
} from 'lucide-react';
import type { AppSection } from '../types';
import type { Translations } from '../data/i18n';

interface SwitchDockProps {
  active: AppSection;
  t: Translations;
  onSelect: (section: AppSection) => void;
  onHaptic: () => void;
}

const ITEMS: Array<{ id: AppSection; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', icon: CalendarDays },
  { id: 'notes', icon: StickyNote },
  { id: 'alarms', icon: BellRing },
  { id: 'voice', icon: Gem },
  { id: 'links', icon: Link2 },
  { id: 'sandbox', icon: Code2 },
  { id: 'collab', icon: Users },
  { id: 'guide', icon: BookOpen },
  { id: 'settings', icon: Settings },
];

/**
 * Nintendo Switch 2 inspired floating glassmorphism bottom dock:
 * - 60% opacity frosted glass + backdrop-filter: blur(18px)
 * - Dynamic specular light halo that tracks both mousemove and scroll position
 */
export const SwitchDock: React.FC<SwitchDockProps> = ({
  active,
  t,
  onSelect,
  onHaptic,
}) => {
  const dockRef = useRef<HTMLDivElement | null>(null);
  const [canScrollRight, setCanScrollRight] = React.useState(false);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);

  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;

    const updateScrollHints = () => {
      setCanScrollLeft(el.scrollLeft > 6);
      setCanScrollRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 6);
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      el.style.setProperty('--halo-x', `${xPct.toFixed(1)}%`);
      el.style.setProperty('--halo-y', `${yPct.toFixed(1)}%`);
    };

    const handleScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = window.scrollY / maxScroll;
      const xPct = 15 + ratio * 70;
      el.style.setProperty('--halo-x', `${xPct.toFixed(1)}%`);
      el.style.setProperty('--halo-y', '20%');
    };

    updateScrollHints();
    el.addEventListener('scroll', updateScrollHints, { passive: true });
    window.addEventListener('resize', updateScrollHints, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', updateScrollHints);
      window.removeEventListener('resize', updateScrollHints);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const scrollDock = (delta: number) => {
    const el = dockRef.current;
    if (!el) return;
    onHaptic();
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none flex justify-center px-2 sm:px-4 safe-bottom">
      <div className="max-w-full flex items-center gap-1.5">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollDock(-160)}
            aria-label="Scroll navigation left"
            data-testid="dock-scroll-left"
            className="pointer-events-auto shrink-0 w-7 h-10 rounded-xl vico-glass-strong flex items-center justify-center shadow-lg cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <nav
          ref={dockRef}
          aria-label="Primary navigation"
          className="switch2-dock pointer-events-auto rounded-2xl sm:rounded-[24px] px-1.5 sm:px-2.5 py-1.5 flex items-center gap-0.5 sm:gap-1 min-w-0 max-w-full overflow-x-auto no-scrollbar"
          style={{
            touchAction: 'pan-x',
            overscrollBehaviorX: 'contain',
          }}
        >
          {ITEMS.map(({ id, icon: Icon }) => {
            const isActive = active === id;
            const isVoice = id === 'voice';
            const label = t.nav[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onHaptic();
                  onSelect(id);
                }}
                aria-current={isActive ? 'page' : undefined}
                aria-label={label}
                className={`relative z-10 flex flex-col items-center justify-center rounded-xl sm:rounded-2xl px-2.5 sm:px-3.5 py-1.5 min-w-[54px] sm:min-w-[66px] transition-all duration-150 cursor-pointer shrink-0 select-none ${
                  isActive ? 'scale-[1.03]' : 'hover:scale-[1.02] opacity-80 hover:opacity-100'
                }`}
                style={
                  isActive
                    ? {
                        background: isVoice
                          ? 'linear-gradient(135deg, var(--vico-accent), var(--vico-accent-2))'
                          : 'var(--vico-accent)',
                        color: 'var(--vico-accent-fg)',
                        boxShadow: '0 6px 18px -6px var(--vico-halo-color)',
                      }
                    : {
                        color: 'var(--vico-text)',
                      }
                }
              >
                <Icon className={`w-[18px] h-[18px] sm:w-5 sm:h-5 ${isVoice && !isActive ? 'text-sky-500' : ''}`} />
                <span className="text-[10px] sm:text-[11px] font-semibold leading-none mt-1 whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollDock(160)}
            aria-label="Scroll navigation right"
            data-testid="dock-scroll-right"
            className="pointer-events-auto shrink-0 w-7 h-10 rounded-xl vico-glass-strong flex items-center justify-center shadow-lg cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
