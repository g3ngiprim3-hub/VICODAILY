import React, { useEffect, useRef } from 'react';

interface WheelColumnProps {
  label: string;
  items: Array<{ value: number; display: string }>;
  selected: number;
  onChange: (value: number) => void;
  onTick?: () => void;
}

const ITEM_HEIGHT = 38;

const WheelColumn: React.FC<WheelColumnProps> = ({
  label,
  items,
  selected,
  onChange,
  onTick,
}) => {
  const listRef = useRef<HTMLDivElement | null>(null);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const idx = items.findIndex((i) => i.value === selected);
    if (idx >= 0) {
      el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'auto' });
    }
  }, [selected, items]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => {
      const idx = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ITEM_HEIGHT)));
      const item = items[idx];
      if (item && item.value !== selected) {
        onChange(item.value);
        onTick?.();
      }
      el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
    }, 90);
  };

  return (
    <div className="flex flex-col items-center flex-1 min-w-[54px]">
      <span className="text-[10px] font-semibold mb-1.5" style={{ color: 'var(--vico-text-muted)' }}>
        {label}
      </span>
      <div
        className="relative w-full h-[152px] overflow-hidden rounded-xl border"
        style={{
          borderColor: 'var(--vico-border)',
          background: 'var(--vico-surface-subtle)',
          perspective: '420px',
        }}
      >
        {/* Center selection highlight band */}
        <div
          className="pointer-events-none absolute left-1 right-1 rounded-lg border"
          style={{
            top: `${ITEM_HEIGHT * 1.5}px`,
            height: `${ITEM_HEIGHT}px`,
            background: 'var(--vico-accent-soft)',
            borderColor: 'var(--vico-border-strong)',
          }}
        />
        <div
          ref={listRef}
          onScroll={handleScroll}
          role="listbox"
          aria-label={label}
          className="h-full overflow-y-auto no-scrollbar snap-y snap-mandatory"
          style={{
            paddingTop: `${ITEM_HEIGHT * 1.5}px`,
            paddingBottom: `${ITEM_HEIGHT * 1.5}px`,
          }}
        >
          {items.map((item) => {
            const isSel = item.value === selected;
            return (
              <button
                key={item.value}
                type="button"
                role="option"
                aria-selected={isSel}
                onClick={() => {
                  onChange(item.value);
                  onTick?.();
                  const idx = items.findIndex((i) => i.value === item.value);
                  listRef.current?.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
                }}
                style={{
                  height: `${ITEM_HEIGHT}px`,
                  transform: isSel ? 'scale(1.06)' : 'scale(0.88) rotateX(18deg)',
                  color: isSel ? 'var(--vico-text)' : 'var(--vico-text-soft)',
                }}
                className={`w-full snap-center flex items-center justify-center font-mono-code tabular-nums transition-all cursor-pointer select-none ${
                  isSel ? 'text-base font-bold' : 'text-xs opacity-60 hover:opacity-90'
                }`}
              >
                {item.display}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface WheelPickerProps {
  value: string; // 'YYYY-MM-DDTHH:mm'
  labels: { year: string; month: string; day: string; hour: string; minute: string };
  onChange: (nextIsoLocal: string) => void;
  onTick?: () => void;
}

export const WheelPicker: React.FC<WheelPickerProps> = ({
  value,
  labels,
  onChange,
  onTick,
}) => {
  const [datePart, timePart] = (value || '2026-12-06T09:00').split('T');
  const [yStr, mStr, dStr] = (datePart || '2026-12-06').split('-');
  const [hStr, minStr] = (timePart || '09:00').split(':');

  const year = parseInt(yStr, 10) || 2026;
  const month = parseInt(mStr, 10) || 1;
  const day = parseInt(dStr, 10) || 1;
  const hour = parseInt(hStr, 10) || 0;
  const minute = parseInt(minStr, 10) || 0;

  const daysInMonth = new Date(year, month, 0).getDate();
  const safeDay = Math.min(day, daysInMonth);

  const emit = (ny: number, nm: number, nd: number, nh: number, nmin: number) => {
    const maxD = new Date(ny, nm, 0).getDate();
    const clampedD = Math.min(nd, maxD);
    const out = `${ny}-${String(nm).padStart(2, '0')}-${String(clampedD).padStart(2, '0')}T${String(nh).padStart(2, '0')}:${String(nmin).padStart(2, '0')}`;
    onChange(out);
  };

  const years = Array.from({ length: 66 }, (_, i) => ({
    value: 2025 + i,
    display: String(2025 + i),
  }));
  const months = Array.from({ length: 12 }, (_, i) => ({
    value: i + 1,
    display: String(i + 1).padStart(2, '0'),
  }));
  const days = Array.from({ length: daysInMonth }, (_, i) => ({
    value: i + 1,
    display: String(i + 1).padStart(2, '0'),
  }));
  const hours = Array.from({ length: 24 }, (_, i) => ({
    value: i,
    display: String(i).padStart(2, '0'),
  }));
  const minutes = Array.from({ length: 60 }, (_, i) => ({
    value: i,
    display: String(i).padStart(2, '0'),
  }));

  return (
    <div className="flex items-center gap-1.5 sm:gap-2.5 w-full">
      <WheelColumn label={labels.year} items={years} selected={year} onChange={(v) => emit(v, month, safeDay, hour, minute)} onTick={onTick} />
      <WheelColumn label={labels.month} items={months} selected={month} onChange={(v) => emit(year, v, safeDay, hour, minute)} onTick={onTick} />
      <WheelColumn label={labels.day} items={days} selected={safeDay} onChange={(v) => emit(year, month, v, hour, minute)} onTick={onTick} />
      <span className="font-mono-code font-bold opacity-35 pt-4 select-none">·</span>
      <WheelColumn label={labels.hour} items={hours} selected={hour} onChange={(v) => emit(year, month, safeDay, v, minute)} onTick={onTick} />
      <span className="font-mono-code font-bold opacity-55 pt-4 select-none">:</span>
      <WheelColumn label={labels.minute} items={minutes} selected={minute} onChange={(v) => emit(year, month, safeDay, hour, v)} onTick={onTick} />
    </div>
  );
};
