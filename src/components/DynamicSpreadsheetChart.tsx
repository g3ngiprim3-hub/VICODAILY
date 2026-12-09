import React, { useMemo, useState } from 'react';
import { BarChart3, Link2, Trash2 } from 'lucide-react';
import type { LangCode } from '../types';
import {
  buildChartSeriesFromSheet,
  SPREADSHEET_CHART_TEMPLATES,
  type ChartSeriesItem,
} from '../data/spreadsheetCharts';

interface DynamicSpreadsheetChartProps {
  chartId: string;
  templateId: string;
  customTitle?: string;
  dataRange?: string;
  initialUseLiveCells?: boolean;
  lang: LangCode;
  cells: Record<string, string>;
  evaluateFn: (raw: string | undefined, cells: Record<string, string>) => string;
  canEdit: boolean;
  onToggleLiveCells?: (chartId: string, useLive: boolean) => void;
  onDuplicate?: (chartId: string) => void;
  onRemove: (chartId: string) => void;
}

function formatMetric(val: number, prefix = '', suffix = ''): string {
  const formatted =
    Math.abs(val) >= 1000
      ? Math.round(val).toLocaleString()
      : Number.isInteger(val)
      ? String(val)
      : val.toFixed(1);
  return `${prefix}${formatted}${suffix}`;
}

export const DynamicSpreadsheetChart: React.FC<DynamicSpreadsheetChartProps> = ({
  chartId,
  templateId,
  customTitle,
  dataRange,
  initialUseLiveCells = false,
  lang,
  cells,
  evaluateFn,
  canEdit,
  onToggleLiveCells,
  onDuplicate,
  onRemove,
}) => {
  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const template = useMemo(
    () =>
      SPREADSHEET_CHART_TEMPLATES.find((t) => t.id === templateId) ||
      SPREADSHEET_CHART_TEMPLATES[0],
    [templateId]
  );

  const [useLiveCells, setUseLiveCells] = useState(initialUseLiveCells);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const items: ChartSeriesItem[] = useMemo(
    () => buildChartSeriesFromSheet(template, lang, cells, evaluateFn, useLiveCells, dataRange),
    [cells, dataRange, evaluateFn, lang, template, useLiveCells]
  );

  const prefix = useLiveCells ? '' : template.unitPrefix || '';
  const suffix = useLiveCells ? '' : template.unitSuffix || '';

  const totalAbs = Math.max(
    1,
    items.reduce((acc, it) => acc + Math.abs(it.value), 0)
  );
  const avgVal = items.length > 0 ? items.reduce((acc, it) => acc + it.value, 0) / items.length : 0;
  const maxVal = Math.max(
    1,
    ...items.map((it) =>
      template.kind === 'stacked_bar'
        ? Math.abs(it.value) + Math.abs(it.secondaryValue || 0)
        : Math.max(Math.abs(it.value), Math.abs(it.secondaryValue || 0))
    )
  );

  const hovered = hoverIdx !== null ? items[hoverIdx] : null;
  const hoveredShare = hovered ? ((Math.abs(hovered.value) / totalAbs) * 100).toFixed(1) : '0';

  const W = 420;
  const H = 200;

  const renderChartBody = () => {
    const kind = template.kind;

    // 1. PIE / DONUT
    if (kind === 'pie' || kind === 'donut') {
      const cx = 130;
      const cy = 100;
      const rOuter = 74;
      const rInner = kind === 'donut' ? 42 : 0;
      let startAngle = -Math.PI / 2;

      return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48 select-none overflow-visible">
          {items.map((it, idx) => {
            const sliceAngle = (Math.abs(it.value) / totalAbs) * Math.PI * 2;
            const endAngle = startAngle + sliceAngle;
            const midAngle = (startAngle + endAngle) / 2;
            const largeArc = sliceAngle > Math.PI ? 1 : 0;
            const isHovered = hoverIdx === idx;
            const pull = isHovered ? 7 : 0;
            const tx = Math.cos(midAngle) * pull;
            const ty = Math.sin(midAngle) * pull;

            const x1 = cx + Math.cos(startAngle) * rOuter;
            const y1 = cy + Math.sin(startAngle) * rOuter;
            const x2 = cx + Math.cos(endAngle) * rOuter;
            const y2 = cy + Math.sin(endAngle) * rOuter;

            let d: string;
            if (rInner > 0) {
              const ix1 = cx + Math.cos(endAngle) * rInner;
              const iy1 = cy + Math.sin(endAngle) * rInner;
              const ix2 = cx + Math.cos(startAngle) * rInner;
              const iy2 = cy + Math.sin(startAngle) * rInner;
              d = `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${rInner} ${rInner} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;
            } else {
              d = `M ${cx} ${cy} L ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2} ${y2} Z`;
            }

            startAngle = endAngle;
            return (
              <path
                key={it.label}
                d={d}
                fill={it.color}
                transform={`translate(${tx}, ${ty})`}
                opacity={hoverIdx !== null && !isHovered ? 0.45 : 0.94}
                stroke="rgba(255,255,255,0.65)"
                strokeWidth={isHovered ? 2.5 : 1.2}
                style={{
                  transition: 'all 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                  filter: isHovered ? `drop-shadow(0 6px 12px ${it.color}66)` : undefined,
                  cursor: 'pointer',
                }}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                onClick={() => setHoverIdx(idx === hoverIdx ? null : idx)}
              />
            );
          })}

          {kind === 'donut' && (
            <text
              x={cx}
              y={cy + 4}
              textAnchor="middle"
              className="text-[11px] font-bold fill-current"
              style={{ color: 'var(--vico-text)' }}
            >
              {hovered ? `${hoveredShare}%` : formatMetric(totalAbs, prefix, suffix)}
            </text>
          )}

          {/* Legend */}
          {items.map((it, idx) => {
            const ly = 36 + idx * 32;
            const active = hoverIdx === idx;
            return (
              <g
                key={it.label}
                transform={`translate(232, ${ly})`}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                style={{ cursor: 'pointer', opacity: hoverIdx !== null && !active ? 0.55 : 1 }}
              >
                <rect x={0} y={-8} width={11} height={11} rx={3} fill={it.color} />
                <text
                  x={18}
                  y={1}
                  className="text-[11px] font-semibold fill-current"
                  style={{ color: 'var(--vico-text)' }}
                >
                  {it.label}
                </text>
                <text
                  x={178}
                  y={1}
                  textAnchor="end"
                  className="text-[11px] font-mono-code fill-current opacity-80"
                  style={{ color: 'var(--vico-text)' }}
                >
                  {formatMetric(it.value, prefix, suffix)}
                </text>
              </g>
            );
          })}
        </svg>
      );
    }

    // 2. GAUGE
    if (kind === 'gauge') {
      const score = Math.max(0, Math.min(100, items[0]?.value ?? 85));
      const angle = (-180 + (score / 100) * 180) * (Math.PI / 180);
      const cx = 210;
      const cy = 148;
      const r = 98;
      const nx = cx + Math.cos(angle) * (r - 14);
      const ny = cy + Math.sin(angle) * (r - 14);
      const isHovered = hoverIdx === 0;

      return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48 select-none">
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="rgba(148,163,184,0.25)"
            strokeWidth={22}
            strokeLinecap="round"
          />
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + Math.cos(angle) * r} ${cy + Math.sin(angle) * r}`}
            fill="none"
            stroke={template.accent}
            strokeWidth={isHovered ? 26 : 22}
            strokeLinecap="round"
            style={{
              transition: 'all 220ms ease',
              filter: isHovered ? `drop-shadow(0 0 10px ${template.accent})` : undefined,
              cursor: 'pointer',
            }}
            onMouseEnter={() => setHoverIdx(0)}
            onMouseLeave={() => setHoverIdx(null)}
          />
          <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
          <circle cx={cx} cy={cy} r={6} fill={template.accent} />
          <text x={cx} y={cy - 22} textAnchor="middle" className="text-2xl font-bold font-mono-code fill-current">
            {score}%
          </text>
          <text x={cx} y={cy + 26} textAnchor="middle" className="text-[11px] fill-current opacity-70">
            {items[0]?.label} · {items[1] ? `${items[1].label}: ${items[1].value}%` : ''}
          </text>
        </svg>
      );
    }

    // 3. RADAR
    if (kind === 'radar') {
      const cx = 210;
      const cy = 102;
      const maxR = 72;
      const n = Math.max(3, items.length);
      const pts = items.map((it, idx) => {
        const ang = (idx / n) * Math.PI * 2 - Math.PI / 2;
        const ratio = Math.min(1, Math.max(0.1, Math.abs(it.value) / Math.max(100, maxVal)));
        return {
          x: cx + Math.cos(ang) * maxR * ratio,
          y: cy + Math.sin(ang) * maxR * ratio,
          lx: cx + Math.cos(ang) * (maxR + 18),
          ly: cy + Math.sin(ang) * (maxR + 18),
          it,
        };
      });
      const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');

      return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48 select-none overflow-visible">
          {[0.33, 0.66, 1].map((scale) => (
            <polygon
              key={scale}
              points={items
                .map((_, idx) => {
                  const ang = (idx / n) * Math.PI * 2 - Math.PI / 2;
                  return `${cx + Math.cos(ang) * maxR * scale},${cy + Math.sin(ang) * maxR * scale}`;
                })
                .join(' ')}
              fill="none"
              stroke="rgba(148,163,184,0.28)"
              strokeWidth={1}
            />
          ))}
          <polygon
            points={poly}
            fill={`${template.accent}33`}
            stroke={template.accent}
            strokeWidth={2.5}
          />
          {pts.map((p, idx) => {
            const active = hoverIdx === idx;
            return (
              <g
                key={p.it.label}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={active ? 7 : 4.5}
                  fill={active ? '#fff' : template.accent}
                  stroke={template.accent}
                  strokeWidth={2.5}
                  style={{ transition: 'all 160ms ease' }}
                />
                <text
                  x={p.lx}
                  y={p.ly + 4}
                  textAnchor="middle"
                  className="text-[10px] font-semibold fill-current"
                >
                  {p.it.label}
                </text>
              </g>
            );
          })}
        </svg>
      );
    }

    // 4. HORIZONTAL BAR OR FUNNEL
    if (kind === 'horizontal_bar' || kind === 'funnel') {
      const rowH = Math.min(34, 150 / Math.max(1, items.length));
      return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48 select-none">
          {items.map((it, idx) => {
            const y = 20 + idx * (rowH + 6);
            const ratio = Math.abs(it.value) / maxVal;
            const barW = Math.max(16, ratio * 230);
            const xStart = kind === 'funnel' ? 120 + (230 - barW) / 2 : 112;
            const active = hoverIdx === idx;
            return (
              <g
                key={it.label}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                style={{ cursor: 'pointer', opacity: hoverIdx !== null && !active ? 0.52 : 1 }}
              >
                <text
                  x={104}
                  y={y + rowH / 2 + 4}
                  textAnchor="end"
                  className="text-[11px] font-semibold fill-current"
                >
                  {it.label}
                </text>
                <rect
                  x={xStart}
                  y={y}
                  width={barW}
                  height={rowH}
                  rx={6}
                  fill={it.color}
                  transform={active ? 'translate(3, -1)' : undefined}
                  style={{
                    transition: 'all 180ms ease',
                    filter: active ? `drop-shadow(0 4px 10px ${it.color}77)` : undefined,
                  }}
                />
                <text
                  x={kind === 'funnel' ? xStart + barW / 2 : xStart + barW + 8}
                  y={y + rowH / 2 + 4}
                  textAnchor={kind === 'funnel' ? 'middle' : 'start'}
                  className={`text-[11px] font-mono-code font-bold ${
                    kind === 'funnel' ? 'fill-white' : 'fill-current'
                  }`}
                >
                  {formatMetric(it.value, prefix, suffix)}
                </text>
              </g>
            );
          })}
        </svg>
      );
    }

    // 5. LINE / AREA
    if (kind === 'line' || kind === 'area') {
      const padL = 36;
      const padR = 24;
      const plotW = W - padL - padR;
      const plotH = 132;
      const baseY = 160;
      const stepX = items.length > 1 ? plotW / (items.length - 1) : plotW;

      const coords = items.map((it, idx) => ({
        x: padL + idx * stepX,
        y: baseY - (Math.abs(it.value) / maxVal) * plotH,
        it,
      }));
      const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
      const areaD = `${pathD} L ${coords[coords.length - 1]?.x ?? padL} ${baseY} L ${coords[0]?.x ?? padL} ${baseY} Z`;

      return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48 select-none overflow-visible">
          {[0.25, 0.5, 0.75, 1].map((g) => (
            <line
              key={g}
              x1={padL}
              y1={baseY - plotH * g}
              x2={W - padR}
              y2={baseY - plotH * g}
              stroke="rgba(148,163,184,0.22)"
              strokeDasharray="3 3"
            />
          ))}
          {kind === 'area' && <path d={areaD} fill={`${template.accent}2e`} />}
          <path d={pathD} fill="none" stroke={template.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />

          {hoverIdx !== null && coords[hoverIdx] && (
            <line
              x1={coords[hoverIdx].x}
              y1={20}
              x2={coords[hoverIdx].x}
              y2={baseY}
              stroke={template.accent}
              strokeDasharray="4 3"
              strokeWidth={1.5}
              opacity={0.75}
            />
          )}

          {coords.map((c, idx) => {
            const active = hoverIdx === idx;
            return (
              <g
                key={c.it.label}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={active ? 7.5 : 4.5}
                  fill={active ? '#fff' : template.accent}
                  stroke={template.accent}
                  strokeWidth={2.5}
                  style={{ transition: 'all 160ms ease' }}
                />
                <text x={c.x} y={182} textAnchor="middle" className="text-[10px] font-semibold fill-current opacity-80">
                  {c.it.label}
                </text>
              </g>
            );
          })}
        </svg>
      );
    }

    // 6. BAR / STACKED BAR / COMBO / WATERFALL (Default rich vertical chart)
    const padL = 24;
    const padR = 20;
    const plotW = W - padL - padR;
    const baseY = 160;
    const plotH = 130;
    const slotW = plotW / Math.max(1, items.length);
    const barW = Math.min(44, slotW * 0.56);

    let running = 0;

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48 select-none overflow-visible">
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line
            key={g}
            x1={padL}
            y1={baseY - plotH * g}
            x2={W - padR}
            y2={baseY - plotH * g}
            stroke="rgba(148,163,184,0.22)"
            strokeDasharray="3 3"
          />
        ))}
        {items.map((it, idx) => {
          const x = padL + idx * slotW + (slotW - barW) / 2;
          const active = hoverIdx === idx;
          let y = baseY;
          let h = 0;

          if (kind === 'waterfall') {
            if (idx === 0 || idx === items.length - 1) {
              h = (Math.abs(it.value) / maxVal) * plotH;
              y = baseY - h;
              running = it.value;
            } else {
              const prev = running;
              running += it.value;
              const topVal = Math.max(prev, running);
              const botVal = Math.min(prev, running);
              y = baseY - (topVal / maxVal) * plotH;
              h = Math.max(6, ((topVal - botVal) / maxVal) * plotH);
            }
          } else {
            h = Math.max(6, (Math.abs(it.value) / maxVal) * plotH);
            y = baseY - h;
          }

          const secH =
            it.secondaryValue !== undefined
              ? Math.max(4, (Math.abs(it.secondaryValue) / maxVal) * plotH)
              : 0;

          return (
            <g
              key={it.label}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{
                cursor: 'pointer',
                opacity: hoverIdx !== null && !active ? 0.55 : 1,
                transition: 'opacity 160ms ease',
              }}
            >
              <rect
                x={x}
                y={active ? y - 3 : y}
                width={barW}
                height={active ? h + 3 : h}
                rx={6}
                fill={it.color}
                style={{
                  transition: 'all 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                  filter: active ? `drop-shadow(0 6px 14px ${it.color}88)` : undefined,
                }}
              />
              {kind === 'stacked_bar' && secH > 0 && (
                <rect
                  x={x}
                  y={(active ? y - 3 : y) - secH - 2}
                  width={barW}
                  height={secH}
                  rx={5}
                  fill="rgba(148,163,184,0.65)"
                />
              )}
              {kind === 'combo' && secH > 0 && (
                <circle
                  cx={x + barW / 2}
                  cy={baseY - secH}
                  r={active ? 6.5 : 4.5}
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth={2}
                />
              )}
              <text x={x + barW / 2} y={180} textAnchor="middle" className="text-[10px] font-semibold fill-current opacity-85">
                {it.label}
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <div
      data-testid={`spreadsheet-chart-${chartId}`}
      className="relative h-full flex flex-col justify-between rounded-2xl border p-3 transition-all hover:shadow-lg"
      style={{
        background: 'var(--vico-surface-strong)',
        borderColor: hovered ? template.accent : 'var(--vico-border)',
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 shrink-0" style={{ color: template.accent }} />
            <h4 className="font-display font-bold text-xs sm:text-sm truncate">
              {customTitle || template.name[lang]}
            </h4>
            <span
              className="text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase text-white shrink-0"
              style={{ background: template.accent }}
            >
              {template.category === 'accounting'
                ? L('Contabilidad', 'Accounting', '财务')
                : L('Productividad', 'Productivity', '效率')}
            </span>
          </div>
          <p className="text-[11px] opacity-65 truncate mt-0.5">
            {dataRange ? `${L('Rango', 'Range', '范围')}: ${dataRange}` : template.subtitle[lang]}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !useLiveCells;
              setUseLiveCells(next);
              onToggleLiveCells?.(chartId, next);
            }}
            title={L(
              'Vincular valores dinámicos de la tabla actual',
              'Bind live values from current sheet rows',
              '绑定当前工作表实时数据'
            )}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer ${
              useLiveCells ? 'text-white border-transparent' : ''
            }`}
            style={
              useLiveCells
                ? { background: template.accent }
                : { borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }
            }
          >
            <Link2 className="w-3 h-3" />
            <span>{useLiveCells ? L('En vivo', 'Live', '实时') : L('Plantilla', 'Preset', '预设')}</span>
          </button>

          {canEdit && onDuplicate && (
            <button
              type="button"
              onClick={() => onDuplicate(chartId)}
              className="px-1.5 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer"
              style={{ borderColor: 'var(--vico-border)' }}
              title={L('Duplicar gráfico', 'Duplicate chart', '复制图表')}
            >
              {L('Dup', 'Dup', '复制')}
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => onRemove(chartId)}
              aria-label={L('Quitar gráfico', 'Remove chart', '移除图表')}
              className="p-1 rounded-lg text-rose-500 border cursor-pointer hover:bg-rose-500/10"
              style={{ borderColor: 'var(--vico-border)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive Chart Canvas */}
      <div className="relative flex-1 flex items-center">
        {renderChartBody()}

        {/* Excel-style Floating Dynamic Hover Callout */}
        {hovered && (
          <div
            data-testid="chart-hover-tooltip"
            className="pointer-events-none absolute top-1 right-1 px-2.5 py-1.5 rounded-xl border shadow-xl text-[11px] backdrop-blur-md animate-blur-reveal"
            style={{
              background: 'var(--vico-surface-strong)',
              borderColor: template.accent,
            }}
          >
            <div className="flex items-center gap-1.5 font-bold">
              <span className="w-2 h-2 rounded-full" style={{ background: hovered.color }} />
              <span>{hovered.label}</span>
            </div>
            <div className="font-mono-code mt-0.5 flex items-center gap-2">
              <span className="font-bold">{formatMetric(hovered.value, prefix, suffix)}</span>
              {hovered.secondaryValue !== undefined && (
                <span className="opacity-70">
                  / {formatMetric(hovered.secondaryValue, prefix, suffix)}
                </span>
              )}
              <span className="opacity-65">({hoveredShare}%)</span>
            </div>
            <div className="text-[10px] opacity-65 font-mono-code">
              {hovered.value >= avgVal ? '▲' : '▼'}{' '}
              {L('Prom.', 'Avg', '均值')}: {formatMetric(avgVal, prefix, suffix)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
