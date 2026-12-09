import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GitBranch,
  Maximize2,
  Plus,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  LangCode,
  MindMapBranchStyle,
  MindMapNode,
  SpreadsheetAttachedMindMap,
} from '../types';
import { generateId } from '../utils/core';
import { computeMindMapBoundingBox } from '../utils/spreadsheetEngine';

interface EmbeddedMindMapEditorProps {
  mindMap: SpreadsheetAttachedMindMap;
  lang: LangCode;
  canEdit: boolean;
  onChange: (updated: SpreadsheetAttachedMindMap) => void;
  onDuplicate?: () => void;
  onRemove?: () => void;
}

const NODE_COLORS = ['#0284c7', '#4f46e5', '#059669', '#d97706', '#e11d48', '#7c3aed'];

export const EmbeddedMindMapEditor: React.FC<EmbeddedMindMapEditorProps> = ({
  mindMap,
  lang,
  canEdit,
  onChange,
  onDuplicate,
  onRemove,
}) => {
  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(mindMap.nodes[0]?.id || '');
  const [zoom, setZoom] = useState<number>(0.78);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const pinchDistRef = useRef<number | null>(null);

  const dragRef = useRef<{
    mode: 'pan' | 'node';
    nodeId?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const selectedNode = useMemo(
    () => mindMap.nodes.find((n) => n.id === selectedNodeId) || mindMap.nodes[0],
    [mindMap.nodes, selectedNodeId]
  );

  const bbox = useMemo(() => computeMindMapBoundingBox(mindMap.nodes, 56), [mindMap.nodes]);

  /**
   * Computes exact pan + zoom so the entire node bounding box fits cleanly inside
   * the viewport container with zero clipping on top, bottom, left, or right.
   */
  const fitToView = useCallback(() => {
    const el = viewportRef.current;
    const vw = el?.clientWidth || Math.max(320, (mindMap.width || 560) - 24);
    const vh = el?.clientHeight || Math.max(220, (mindMap.height || 360) - 110);
    const box = computeMindMapBoundingBox(mindMap.nodes, 56);
    const nextZoom = Math.max(
      0.22,
      Math.min(1.6, Number(Math.min(vw / box.width, vh / box.height).toFixed(3)))
    );
    const nextPanX = vw / 2 - box.cx * nextZoom;
    const nextPanY = vh / 2 - box.cy * nextZoom;
    setZoom(nextZoom);
    setPan({ x: Math.round(nextPanX), y: Math.round(nextPanY) });
  }, [mindMap.height, mindMap.nodes, mindMap.width]);

  useEffect(() => {
    const id = window.setTimeout(() => fitToView(), 30);
    return () => window.clearTimeout(id);
    // Fit on initial mount and whenever nodes count changes due to external attach/replace
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mindMap.id]);

  const updateNode = (nodeId: string, patch: Partial<MindMapNode>) => {
    if (!canEdit) return;
    onChange({
      ...mindMap,
      nodes: mindMap.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
    });
  };

  const handleAddBranch = () => {
    if (!canEdit || !selectedNode) return;
    const siblings = mindMap.nodes.filter((n) => n.parentId === selectedNode.id).length;
    const angle = (siblings - 1) * 0.55;
    const child: MindMapNode = {
      id: generateId('mmn'),
      parentId: selectedNode.id,
      text: L('Nueva rama', 'New branch', '新分支'),
      x: Math.round(selectedNode.x + Math.cos(angle) * 200),
      y: Math.round(selectedNode.y + Math.sin(angle) * 105 + 35),
      width: 144,
      height: 44,
      rotation: 0,
      color: NODE_COLORS[(mindMap.nodes.length + 1) % NODE_COLORS.length],
      shape: 'pill',
    };
    onChange({
      ...mindMap,
      nodes: [...mindMap.nodes, child],
    });
    setSelectedNodeId(child.id);
  };

  const handleDeleteNode = () => {
    if (!canEdit || !selectedNode || selectedNode.parentId === null) return;
    const toDelete = new Set<string>([selectedNode.id]);
    let added = true;
    while (added) {
      added = false;
      for (const n of mindMap.nodes) {
        if (n.parentId && toDelete.has(n.parentId) && !toDelete.has(n.id)) {
          toDelete.add(n.id);
          added = true;
        }
      }
    }
    const remaining = mindMap.nodes.filter((n) => !toDelete.has(n.id));
    onChange({ ...mindMap, nodes: remaining });
    setSelectedNodeId(remaining[0]?.id || '');
  };

  const edgePath = (p: MindMapNode, c: MindMapNode) => {
    if (mindMap.branchStyle === 'straight') return `M ${p.x} ${p.y} L ${c.x} ${c.y}`;
    const mx = (p.x + c.x) / 2;
    if (mindMap.branchStyle === 'orthogonal') {
      return `M ${p.x} ${p.y} L ${mx} ${p.y} L ${mx} ${c.y} L ${c.x} ${c.y}`;
    }
    return `M ${p.x} ${p.y} C ${mx} ${p.y}, ${mx} ${c.y}, ${c.x} ${c.y}`;
  };

  return (
    <div
      data-testid={`embedded-mindmap-${mindMap.id}`}
      className="flex flex-col h-full w-full space-y-2"
    >
      {/* Inline Direct Editor Controls */}
      <div
        className="flex items-center justify-between gap-1.5 flex-wrap px-2 py-1.5 rounded-xl border text-[11px]"
        style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
      >
        <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
          <GitBranch className="w-3.5 h-3.5 text-violet-500 shrink-0" />
          <span className="font-bold truncate max-w-[140px]">{mindMap.title}</span>

          {selectedNode && canEdit && (
            <>
              <input
                type="text"
                value={selectedNode.text}
                onChange={(e) => updateNode(selectedNode.id, { text: e.target.value })}
                aria-label={L('Texto del nodo', 'Node label', '节点文本')}
                data-testid="embedded-mm-node-input"
                className="px-2 py-0.5 rounded-md border text-[11px] font-semibold min-w-[105px] max-w-[155px]"
                style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
              />
              <button
                type="button"
                onClick={handleAddBranch}
                data-testid="embedded-mm-add-branch"
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md font-semibold cursor-pointer"
                style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
              >
                <Plus className="w-3 h-3" />
                <span>{L('Rama', 'Branch', '分支')}</span>
              </button>

              <div className="flex items-center gap-1">
                {NODE_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => updateNode(selectedNode.id, { color: col })}
                    aria-label={`Node color ${col}`}
                    className={`w-3.5 h-3.5 rounded-full cursor-pointer border ${
                      selectedNode.color === col ? 'ring-2 ring-sky-400 scale-110' : ''
                    }`}
                    style={{ background: col, borderColor: 'rgba(255,255,255,0.5)' }}
                  />
                ))}
              </div>

              <select
                value={mindMap.branchStyle}
                onChange={(e) =>
                  onChange({ ...mindMap, branchStyle: e.target.value as MindMapBranchStyle })
                }
                aria-label={L('Estilo de rama', 'Branch style', '连线样式')}
                className="px-1.5 py-0.5 rounded border text-[10px]"
                style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
              >
                <option value="bezier">{L('Curva', 'Curve', '曲线')}</option>
                <option value="orthogonal">{L('Ortogonal', 'Ortho', '折线')}</option>
                <option value="straight">{L('Recta', 'Line', '直线')}</option>
              </select>

              {selectedNode.parentId !== null && (
                <button
                  type="button"
                  onClick={handleDeleteNode}
                  aria-label={L('Eliminar nodo', 'Delete node', '删除节点')}
                  className="p-1 rounded text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </>
          )}
        </div>

        {/* Continuous Zoom + Mandatory Fit-to-View */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.2, Number((z - 0.1).toFixed(2))))}
            aria-label={L('Alejar mapa', 'Zoom out', '缩小')}
            className="p-1 rounded border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <ZoomOut className="w-3 h-3" />
          </button>
          <input
            type="range"
            min="0.2"
            max="2.2"
            step="0.05"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            aria-label={L('Zoom continuo', 'Continuous zoom', '连续缩放')}
            className="w-16 accent-sky-500 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.1).toFixed(2))))}
            aria-label={L('Acercar mapa', 'Zoom in', '放大')}
            className="p-1 rounded border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <ZoomIn className="w-3 h-3" />
          </button>
          <span className="font-mono-code text-[10px] w-8 text-right">{Math.round(zoom * 100)}%</span>

          <button
            type="button"
            onClick={fitToView}
            data-testid="mindmap-fit-view-btn"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-violet-600 text-white hover:bg-violet-500 cursor-pointer"
            title={L(
              'Auto-encuadrar todo el mapa para evitar recortes',
              'Fit entire mind map inside view without cropping',
              '自动居中缩放全图避免裁切'
            )}
          >
            <Maximize2 className="w-3 h-3" />
            <span>{L('Ajustar todo', 'Fit to View', '自适应全图')}</span>
          </button>

          {onDuplicate && canEdit && (
            <button
              type="button"
              onClick={onDuplicate}
              className="px-1.5 py-0.5 rounded border text-[10px] font-semibold cursor-pointer"
              style={{ borderColor: 'var(--vico-border)' }}
            >
              {L('Duplicar', 'Duplicate', '复制')}
            </button>
          )}
          {onRemove && canEdit && (
            <button
              type="button"
              onClick={onRemove}
              aria-label={L('Quitar mapa adjunto', 'Remove attached map', '移除导图')}
              className="p-1 rounded text-rose-500 border cursor-pointer"
              style={{ borderColor: 'var(--vico-border)' }}
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Infinite Pan & Zoom Interactive Canvas */}
      <div
        ref={viewportRef}
        data-testid="embedded-mm-canvas"
        data-bbox={`${bbox.minX},${bbox.minY},${bbox.width},${bbox.height}`}
        onWheel={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const delta = e.deltaY < 0 ? 0.08 : -0.08;
          setZoom((z) => Math.max(0.2, Math.min(2.4, Number((z + delta).toFixed(2)))));
        }}
        onTouchStart={(e) => {
          if (e.touches.length === 2) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            pinchDistRef.current = Math.hypot(dx, dy);
          }
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 2 && pinchDistRef.current) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const dist = Math.hypot(dx, dy);
            const ratio = dist / pinchDistRef.current;
            pinchDistRef.current = dist;
            setZoom((z) => Math.max(0.2, Math.min(2.4, Number((z * ratio).toFixed(2)))));
          }
        }}
        onTouchEnd={() => {
          pinchDistRef.current = null;
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          dragRef.current = {
            mode: 'pan',
            startX: e.clientX,
            startY: e.clientY,
            origX: pan.x,
            origY: pan.y,
          };
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d) return;
          const dx = e.clientX - d.startX;
          const dy = e.clientY - d.startY;
          if (d.mode === 'pan') {
            setPan({ x: d.origX + dx, y: d.origY + dy });
          } else if (d.nodeId && canEdit) {
            updateNode(d.nodeId, {
              x: Math.round(d.origX + dx / zoom),
              y: Math.round(d.origY + dy / zoom),
            });
          }
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerLeave={() => {
          dragRef.current = null;
        }}
        className="relative flex-1 min-h-[230px] rounded-xl border overflow-hidden select-none cursor-grab active:cursor-grabbing bg-slate-950/92"
        style={{
          borderColor: 'var(--vico-border)',
          backgroundImage:
            'radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
          touchAction: 'none',
        }}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
            width: '1px',
            height: '1px',
            position: 'relative',
          }}
        >
          <svg
            style={{
              position: 'absolute',
              left: `${bbox.minX - 400}px`,
              top: `${bbox.minY - 400}px`,
              width: `${bbox.width + 800}px`,
              height: `${bbox.height + 800}px`,
              overflow: 'visible',
              pointerEvents: 'none',
            }}
            viewBox={`${bbox.minX - 400} ${bbox.minY - 400} ${bbox.width + 800} ${bbox.height + 800}`}
          >
            {mindMap.nodes.map((node) => {
              if (!node.parentId) return null;
              const p = mindMap.nodes.find((x) => x.id === node.parentId);
              if (!p) return null;
              return (
                <path
                  key={`edge-${node.id}`}
                  d={edgePath(p, node)}
                  fill="none"
                  stroke={node.color || '#38bdf8'}
                  strokeWidth={2.5}
                  opacity={0.85}
                />
              );
            })}
          </svg>

          {mindMap.nodes.map((node) => {
            const isSelected = selectedNode?.id === node.id;
            return (
              <div
                key={node.id}
                role="button"
                tabIndex={0}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedNodeId(node.id);
                  if (!canEdit) return;
                  dragRef.current = {
                    mode: 'node',
                    nodeId: node.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: node.x,
                    origY: node.y,
                  };
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedNodeId(node.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelectedNodeId(node.id);
                }}
                style={{
                  position: 'absolute',
                  left: `${node.x}px`,
                  top: `${node.y}px`,
                  width: `${node.width}px`,
                  height: `${node.height}px`,
                  transform: `translate(-50%, -50%) rotate(${node.rotation || 0}deg)`,
                  background: node.color || '#0284c7',
                  borderRadius: node.shape === 'pill' ? '9999px' : '12px',
                }}
                className={`flex items-center justify-center px-2.5 text-center text-white text-xs font-bold shadow-lg border cursor-move select-none ${
                  isSelected
                    ? 'ring-2 ring-amber-300 border-white'
                    : 'border-white/40 hover:border-white/80'
                }`}
              >
                <span className="truncate">{node.text}</span>
              </div>
            );
          })}
        </div>

        <span className="pointer-events-none absolute bottom-1.5 left-2.5 text-[10px] text-slate-300/75">
          {L(
            'Arrastra fondo o nodos · Rueda/pellizco para zoom · "Ajustar todo" evita recortes',
            'Drag canvas or nodes · Wheel/pinch zoom · "Fit to View" prevents clipping',
            '拖动画布或节点 · 滚轮/双指缩放 · 点击“自适应全图”避免裁切'
          )}
        </span>
      </div>
    </div>
  );
};
