import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookmarkPlus,
  Bot,
  Download,
  GitBranch,
  LayoutTemplate,
  Maximize2,
  Minimize2,
  Plus,
  Printer,
  RotateCcw,
  RotateCw,
  Save,
  Share2,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CustomMindMapTemplate,
  LangCode,
  MindMapBranchStyle,
  MindMapDoc,
  MindMapNode,
  MindMapNodeShape,
} from '../types';
import type { Translations } from '../data/i18n';
import { getMindMapTemplates } from '../data/mindmapTemplates';
import { generateId } from '../utils/core';

interface BrainMindMapProps {
  t: Translations;
  lang: LangCode;
  maps: MindMapDoc[];
  customTemplates?: CustomMindMapTemplate[];
  canEdit: boolean;
  agentOpen?: boolean;
  onToggleAgentDrawer?: () => void;
  onSaveMap: (doc: MindMapDoc) => void;
  onDeleteMap: (id: string) => void;
  onSaveCustomTemplate?: (tpl: CustomMindMapTemplate) => void;
  onDeleteCustomTemplate?: (id: string) => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

const NODE_COLORS = [
  '#0284c7',
  '#4f46e5',
  '#7c3aed',
  '#059669',
  '#d97706',
  '#e11d48',
  '#0891b2',
  '#334155',
];

async function saveFileChoosingLocation(
  blob: Blob,
  suggestedName: string,
  description: string,
  ext: string
): Promise<boolean> {
  const w = window as unknown as {
    showSaveFilePicker?: (opts: {
      suggestedName: string;
      types: Array<{ description: string; accept: Record<string, string[]> }>;
    }) => Promise<{
      createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }>;
    }>;
  };
  if (typeof w.showSaveFilePicker === 'function') {
    try {
      const handle = await w.showSaveFilePicker({
        suggestedName,
        types: [{ description, accept: { [blob.type || 'application/octet-stream']: [ext] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return true;
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1400);
  return true;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function createStarterMindMap(lang: LangCode): MindMapDoc {
  const templates = getMindMapTemplates(lang);
  const tpl = templates[0];
  const now = Date.now();
  return {
    id: generateId('mmap'),
    title: tpl.name,
    templateId: tpl.id,
    branchStyle: tpl.branchStyle,
    nodes: tpl.buildNodes(),
    createdAt: now,
    updatedAt: now,
  };
}

export const BrainMindMap: React.FC<BrainMindMapProps> = ({
  lang,
  maps,
  customTemplates = [],
  canEdit,
  agentOpen,
  onToggleAgentDrawer,
  onSaveMap,
  onDeleteMap,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
  onNotify,
  onHaptic,
}) => {
  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const templates = useMemo(() => getMindMapTemplates(lang), [lang]);
  const fallbackMap = useMemo(() => createStarterMindMap(lang), [lang]);
  const [selectedMapId, setSelectedMapId] = useState('');
  const currentMap = useMemo(
    () => maps.find((m) => m.id === selectedMapId) || maps[0] || fallbackMap,
    [fallbackMap, maps, selectedMapId]
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    () => currentMap.nodes[0]?.id || ''
  );
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 40, y: 20 });
  const [fullscreen, setFullscreen] = useState(false);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [customTplName, setCustomTplName] = useState('');

  const historyRef = useRef<MindMapNode[][]>([]);
  const dragRef = useRef<{
    mode: 'pan' | 'move' | 'resize' | 'rotate';
    nodeId?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRot: number;
  } | null>(null);
  const pinchDistRef = useRef<number | null>(null);

  const commitMap = (next: MindMapDoc, pushUndo = true) => {
    if (pushUndo) {
      historyRef.current = [...historyRef.current.slice(-19), currentMap.nodes];
    }
    onSaveMap({ ...next, updatedAt: Date.now() });
  };

  const selectedNode = useMemo(
    () => currentMap.nodes.find((n) => n.id === selectedNodeId) || currentMap.nodes[0],
    [currentMap.nodes, selectedNodeId]
  );

  const visibleNodes = useMemo(() => {
    const collapsedParents = new Set(
      currentMap.nodes.filter((n) => n.collapsed).map((n) => n.id)
    );
    const isHidden = (node: MindMapNode): boolean => {
      let cur = node.parentId;
      while (cur) {
        if (collapsedParents.has(cur)) return true;
        const p = currentMap.nodes.find((x) => x.id === cur);
        cur = p?.parentId || null;
      }
      return false;
    };
    return currentMap.nodes.filter((n) => !isHidden(n));
  }, [currentMap.nodes]);

  const handleApplyTemplate = (tplId: string) => {
    const customTpl = customTemplates.find((t) => t.id === tplId);
    if (customTpl && canEdit) {
      onHaptic();
      const now = Date.now();
      const fresh: MindMapDoc = {
        id: generateId('mmap'),
        title: customTpl.name,
        templateId: customTpl.id,
        branchStyle: customTpl.branchStyle,
        nodes: customTpl.nodes.map((n) => ({ ...n })),
        createdAt: now,
        updatedAt: now,
      };
      onSaveMap(fresh);
      setSelectedMapId(fresh.id);
      setSelectedNodeId(fresh.nodes[0]?.id || '');
      setShowTemplatesModal(false);
      setPan({ x: 30, y: 15 });
      setZoom(0.92);
      onNotify(
        L(
          `Plantilla "${customTpl.name}" cargada.`,
          `Loaded "${customTpl.name}".`,
          `已加载自定义模板「${customTpl.name}」。`
        )
      );
      return;
    }

    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl || !canEdit) return;
    onHaptic();
    const now = Date.now();
    const fresh: MindMapDoc = {
      id: generateId('mmap'),
      title: tpl.name,
      templateId: tpl.id,
      branchStyle: tpl.branchStyle,
      nodes: tpl.buildNodes(),
      createdAt: now,
      updatedAt: now,
    };
    onSaveMap(fresh);
    setSelectedMapId(fresh.id);
    setSelectedNodeId(fresh.nodes[0]?.id || '');
    setShowTemplatesModal(false);
    setPan({ x: 30, y: 15 });
    setZoom(0.92);
    onNotify(L(`Plantilla "${tpl.name}" cargada.`, `Loaded "${tpl.name}".`, `已加载模板「${tpl.name}」。`));
  };

  const handleSaveAsCustomTemplate = (explicitName?: string) => {
    if (!canEdit || !onSaveCustomTemplate) return;
    onHaptic();
    const name =
      (explicitName || customTplName || currentMap.title).trim() ||
      L('Mi Plantilla', 'My Template', '我的模板');
    const custom: CustomMindMapTemplate = {
      id: generateId('mmtpl'),
      name,
      category: L('Personalizada', 'Custom', '自定义'),
      accent: currentMap.nodes[0]?.color || '#7c3aed',
      branchStyle: currentMap.branchStyle,
      nodes: currentMap.nodes.map((n) => ({ ...n })),
      createdAt: Date.now(),
    };
    onSaveCustomTemplate(custom);
    setCustomTplName('');
    onNotify(
      L(
        `Plantilla "${name}" guardada en Plantillas.`,
        `Saved "${name}" to Templates.`,
        `已将「${name}」保存到模板库。`
      )
    );
  };

  const handleAddChildNode = () => {
    if (!canEdit) return;
    onHaptic();
    const parent = selectedNode || currentMap.nodes[0];
    const angle = Math.random() * Math.PI * 2;
    const child: MindMapNode = {
      id: generateId('mn'),
      parentId: parent ? parent.id : null,
      text: L('Nueva Idea', 'New Idea', '新节点'),
      x: (parent?.x ?? 480) + Math.round(Math.cos(angle) * 200),
      y: (parent?.y ?? 300) + Math.round(Math.sin(angle) * 130),
      width: 152,
      height: 48,
      rotation: 0,
      color: parent?.color || '#0284c7',
      shape: 'pill',
      fontSize: 13,
    };
    commitMap({ ...currentMap, nodes: [...currentMap.nodes, child] });
    setSelectedNodeId(child.id);
  };

  const handleDeleteNode = (id: string) => {
    if (!canEdit) return;
    const target = currentMap.nodes.find((n) => n.id === id);
    if (!target || target.parentId === null) return; // keep root node
    onHaptic();
    const toRemove = new Set<string>([id]);
    let added = true;
    while (added) {
      added = false;
      for (const n of currentMap.nodes) {
        if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
          toRemove.add(n.id);
          added = true;
        }
      }
    }
    const nextNodes = currentMap.nodes.filter((n) => !toRemove.has(n.id));
    commitMap({ ...currentMap, nodes: nextNodes });
    setSelectedNodeId(nextNodes[0]?.id || '');
  };

  const handleUndo = () => {
    const prev = historyRef.current.pop();
    if (!prev) return;
    onHaptic();
    commitMap({ ...currentMap, nodes: prev }, false);
  };

  const updateSelectedNode = (patch: Partial<MindMapNode>) => {
    if (!selectedNode || !canEdit) return;
    commitMap(
      {
        ...currentMap,
        nodes: currentMap.nodes.map((n) =>
          n.id === selectedNode.id ? { ...n, ...patch } : n
        ),
      },
      false
    );
  };

  const export4KPng = async () => {
    onHaptic();
    const W = 3840;
    const H = 2160;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 4K Crisp Dark/Clean Radial Gradient Background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#090e1a');
    bg.addColorStop(0.55, '#0f172a');
    bg.addColorStop(1, '#082f49');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const nodes = visibleNodes;
    if (nodes.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    nodes.forEach((n) => {
      minX = Math.min(minX, n.x - n.width / 2);
      minY = Math.min(minY, n.y - n.height / 2);
      maxX = Math.max(maxX, n.x + n.width / 2);
      maxY = Math.max(maxY, n.y + n.height / 2);
    });

    const spanW = Math.max(400, maxX - minX + 180);
    const spanH = Math.max(300, maxY - minY + 180);
    const scale = Math.min((W - 240) / spanW, (H - 260) / spanH, 3.6);
    const offsetX = W / 2 - ((minX + maxX) / 2) * scale;
    const offsetY = H / 2 - ((minY + maxY) / 2) * scale;

    // Header watermark badge
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = 'bold 48px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`${currentMap.title} · 4K UHD`, 90, 105);

    // Draw Connectors
    nodes.forEach((node) => {
      if (!node.parentId) return;
      const parent = nodes.find((p) => p.id === node.parentId);
      if (!parent) return;
      const x1 = parent.x * scale + offsetX;
      const y1 = parent.y * scale + offsetY;
      const x2 = node.x * scale + offsetX;
      const y2 = node.y * scale + offsetY;

      ctx.strokeStyle = node.color || '#38bdf8';
      ctx.lineWidth = Math.max(4, 3 * scale);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      if (currentMap.branchStyle === 'straight') {
        ctx.lineTo(x2, y2);
      } else if (currentMap.branchStyle === 'orthogonal') {
        const mx = (x1 + x2) / 2;
        ctx.lineTo(mx, y1);
        ctx.lineTo(mx, y2);
        ctx.lineTo(x2, y2);
      } else {
        const mx = (x1 + x2) / 2;
        ctx.bezierCurveTo(mx, y1, mx, y2, x2, y2);
      }
      ctx.stroke();
    });

    // Draw Nodes
    nodes.forEach((node) => {
      const cx = node.x * scale + offsetX;
      const cy = node.y * scale + offsetY;
      const nw = node.width * scale;
      const nh = node.height * scale;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(((node.rotation || 0) * Math.PI) / 180);

      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = node.color || '#0284c7';
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = Math.max(2, 1.5 * scale);

      if (node.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -nh / 2);
        ctx.lineTo(nw / 2, 0);
        ctx.lineTo(0, nh / 2);
        ctx.lineTo(-nw / 2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        drawRoundedRectPath(
          ctx,
          -nw / 2,
          -nh / 2,
          nw,
          nh,
          node.shape === 'pill' ? nh / 2 : 16 * scale
        );
        ctx.fill();
        ctx.stroke();
      }

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round((node.fontSize || 13) * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.text, 0, 0, nw - 16 * scale);
      ctx.restore();
    });

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png', 1)
    );
    if (!blob) return;
    const safeName = (currentMap.title || 'vico-mindmap').replace(/[^a-zA-Z0-9_-]+/g, '-');
    const saved = await saveFileChoosingLocation(
      blob,
      `${safeName}-4K.png`,
      '4K Ultra HD PNG Image (3840x2160)',
      '.png'
    );
    if (saved) {
      onNotify(L('Mapa mental 4K guardado en tu dispositivo.', '4K Mind Map saved to device.', '4K 高清思维导图已保存。'));
    }
  };

  const exportJson = async () => {
    onHaptic();
    const blob = new Blob([JSON.stringify(currentMap, null, 2)], { type: 'application/json' });
    const safeName = (currentMap.title || 'vico-mindmap').replace(/[^a-zA-Z0-9_-]+/g, '-');
    const saved = await saveFileChoosingLocation(blob, `${safeName}.json`, 'Mind Map JSON', '.json');
    if (saved) {
      onNotify(L('Mapa mental JSON guardado.', 'Mind map JSON saved.', '导图 JSON 已保存。'));
    }
  };

  const connectorPath = (p: MindMapNode, c: MindMapNode) => {
    if (currentMap.branchStyle === 'straight') return `M ${p.x} ${p.y} L ${c.x} ${c.y}`;
    if (currentMap.branchStyle === 'orthogonal') {
      const mx = (p.x + c.x) / 2;
      return `M ${p.x} ${p.y} L ${mx} ${p.y} L ${mx} ${c.y} L ${c.x} ${c.y}`;
    }
    const mx = (p.x + c.x) / 2;
    return `M ${p.x} ${p.y} C ${mx} ${p.y}, ${mx} ${c.y}, ${c.x} ${c.y}`;
  };

  const studioEl = (
    <div
      className={
        fullscreen
          ? 'fixed inset-0 z-[105] p-3 sm:p-5 overflow-hidden vico-glass-strong flex flex-col gap-3'
          : 'vico-glass rounded-2xl p-4 sm:p-5 space-y-3'
      }
    >
      {/* Header Toolbar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <GitBranch className="w-5 h-5 text-violet-500 shrink-0" />
          <input
            type="text"
            value={currentMap.title}
            disabled={!canEdit}
            onChange={(e) => commitMap({ ...currentMap, title: e.target.value }, false)}
            aria-label={L('Título mapa mental', 'Mind map title', '思维导图标题')}
            className="font-display font-bold text-base sm:text-lg bg-transparent border-b border-transparent focus:border-violet-500 px-1 py-0.5 outline-none"
          />
          {maps.length > 1 && (
            <select
              value={currentMap.id}
              onChange={(e) => setSelectedMapId(e.target.value)}
              className="px-2 py-1 rounded-lg text-xs border"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            >
              {maps.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {onToggleAgentDrawer && (
            <button
              type="button"
              onClick={() => {
                onHaptic();
                onToggleAgentDrawer();
              }}
              data-testid="mindmap-toggle-agent-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer"
              style={
                agentOpen
                  ? { background: '#7c3aed', color: '#ffffff', borderColor: 'transparent' }
                  : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
              }
            >
              <Bot className="w-3.5 h-3.5" />
              <span>{L('Agente AI', 'AI Agent', 'AI 助手')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onHaptic();
              setShowTemplatesModal(true);
            }}
            data-testid="mindmap-templates-btn"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            <LayoutTemplate className="w-3.5 h-3.5 text-violet-500" />
            <span>{L('Plantillas', 'Templates', '模板库')}</span>
          </button>

          {onSaveCustomTemplate && (
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => handleSaveAsCustomTemplate()}
              data-testid="mindmap-save-template-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-45"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
              title={L('Guardar mapa actual como plantilla reutilizable', 'Save current map as template', '将当前导图保存为模板')}
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-sky-500" />
              <span>{L('Guardar plantilla', 'Save template', '存为模板')}</span>
            </button>
          )}

          <button
            type="button"
            disabled={!canEdit}
            onClick={handleAddChildNode}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-45"
            style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{L('Nodo', 'Node', '节点')}</span>
          </button>

          <button
            type="button"
            onClick={handleUndo}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            title="Undo"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void export4KPng()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{L('Guardar 4K PNG', 'Save 4K PNG', '保存 4K PNG')}</span>
          </button>

          <button
            type="button"
            onClick={() => void exportJson()}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>JSON</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              onHaptic();
              const summary = `${currentMap.title}\n${currentMap.nodes.map((n) => `• ${n.text}`).join('\n')}`;
              if (navigator.share) {
                try {
                  await navigator.share({ title: currentMap.title, text: summary });
                  return;
                } catch {
                  // fallback
                }
              }
              await navigator.clipboard?.writeText(summary).catch(() => undefined);
              onNotify(L('Estructura del mapa copiada.', 'Mind map structure copied.', '导图内容已复制。'));
            }}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            title={L('Compartir', 'Share', '分享')}
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onHaptic();
              window.print();
            }}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            title={L('Imprimir', 'Print', '打印')}
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          {maps.length > 1 && canEdit && (
            <button
              type="button"
              onClick={() => onDeleteMap(currentMap.id)}
              className="p-1.5 rounded-lg text-rose-500 border cursor-pointer"
              style={{ borderColor: 'var(--vico-border)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onHaptic();
              setFullscreen((v) => !v);
            }}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Selected Node Controls + Zoom Slider */}
      <div className="flex items-center justify-between gap-2 flex-wrap p-2 rounded-xl border text-xs" style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}>
        {selectedNode ? (
          <div className="flex items-center gap-2 flex-wrap flex-1">
            <input
              type="text"
              value={selectedNode.text}
              disabled={!canEdit}
              onChange={(e) => updateSelectedNode({ text: e.target.value })}
              className="px-2.5 py-1 rounded-lg border text-xs font-semibold min-w-[140px]"
              style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
            />
            <select
              value={selectedNode.shape}
              disabled={!canEdit}
              onChange={(e) => updateSelectedNode({ shape: e.target.value as MindMapNodeShape })}
              className="px-2 py-1 rounded-lg border text-xs"
              style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
            >
              <option value="pill">{L('Cápsula', 'Pill', '胶囊')}</option>
              <option value="card">{L('Tarjeta', 'Card', '卡片')}</option>
              <option value="diamond">{L('Diamante', 'Diamond', '菱形')}</option>
              <option value="hexagon">{L('Hexágono', 'Hexagon', '六边形')}</option>
            </select>

            <select
              value={currentMap.branchStyle}
              disabled={!canEdit}
              onChange={(e) =>
                commitMap({ ...currentMap, branchStyle: e.target.value as MindMapBranchStyle }, false)
              }
              className="px-2 py-1 rounded-lg border text-xs"
              style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
            >
              <option value="bezier">{L('Curva Orgánica', 'Organic Curve', '贝塞尔曲线')}</option>
              <option value="orthogonal">{L('Ortogonal', 'Orthogonal', '直角折线')}</option>
              <option value="straight">{L('Recta', 'Straight', '直线')}</option>
            </select>

            <div className="flex items-center gap-1">
              {NODE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => updateSelectedNode({ color: c })}
                  aria-label={`Color ${c}`}
                  className={`w-4 h-4 rounded-full cursor-pointer border ${selectedNode.color === c ? 'scale-125 ring-2 ring-white' : ''}`}
                  style={{ background: c, borderColor: 'rgba(255,255,255,0.4)' }}
                />
              ))}
            </div>

            <button
              type="button"
              disabled={!canEdit}
              onClick={() => updateSelectedNode({ rotation: (selectedNode.rotation + 15) % 360 })}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border cursor-pointer"
              style={{ borderColor: 'var(--vico-border)' }}
              title={L('Rotar nodo +15°', 'Rotate node +15°', '旋转 +15°')}
            >
              <RotateCw className="w-3 h-3" /> {selectedNode.rotation}°
            </button>

            {selectedNode.parentId !== null && canEdit && (
              <button
                type="button"
                onClick={() => handleDeleteNode(selectedNode.id)}
                className="p-1 rounded text-rose-500 border cursor-pointer"
                style={{ borderColor: 'var(--vico-border)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : null}

        {/* Zoom Slider + Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.1).toFixed(2))))}
            className="p-1 rounded border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min="0.3"
            max="2.2"
            step="0.05"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            aria-label="Zoom"
            className="w-20 accent-sky-500 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.1).toFixed(2))))}
            className="p-1 rounded border cursor-pointer"
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono-code text-[11px] tabular-nums w-10 text-right">
            {Math.round(zoom * 100)}%
          </span>
        </div>
      </div>

      {/* Interactive Pan/Zoom/Drag/Resize/Rotate 4K Canvas */}
      <div
        id="vico-printable-mindmap"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            dragRef.current = {
              mode: 'pan',
              startX: e.clientX,
              startY: e.clientY,
              origX: pan.x,
              origY: pan.y,
              origW: 0,
              origH: 0,
              origRot: 0,
            };
          }
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d) return;
          const dx = e.clientX - d.startX;
          const dy = e.clientY - d.startY;
          if (d.mode === 'pan') {
            setPan({ x: d.origX + dx, y: d.origY + dy });
          } else if (d.nodeId && canEdit) {
            const scale = zoom || 1;
            const patch: Partial<MindMapNode> =
              d.mode === 'move'
                ? { x: Math.round(d.origX + dx / scale), y: Math.round(d.origY + dy / scale) }
                : d.mode === 'resize'
                ? {
                    width: Math.max(90, Math.min(420, Math.round(d.origW + dx / scale))),
                    height: Math.max(36, Math.min(240, Math.round(d.origH + dy / scale))),
                  }
                : { rotation: Math.round((d.origRot + dx * 0.6) % 360) };
            onSaveMap({
              ...currentMap,
              nodes: currentMap.nodes.map((n) =>
                n.id === d.nodeId ? { ...n, ...patch } : n
              ),
            });
          }
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 2) {
            const dist = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY
            );
            if (pinchDistRef.current !== null) {
              const delta = (dist - pinchDistRef.current) * 0.004;
              setZoom((z) => Math.max(0.3, Math.min(2.2, Number((z + delta).toFixed(2)))));
            }
            pinchDistRef.current = dist;
          }
        }}
        onTouchEnd={() => {
          pinchDistRef.current = null;
        }}
        className={`relative overflow-hidden rounded-xl border select-none touch-none ${
          fullscreen ? 'flex-1' : 'h-[480px]'
        }`}
        style={{
          borderColor: 'var(--vico-border)',
          background:
            'radial-gradient(circle at 20% 20%, rgba(56,189,248,0.09), transparent 50%), radial-gradient(circle at 80% 80%, rgba(124,58,237,0.10), transparent 50%), var(--vico-surface-strong)',
        }}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
          className="relative w-[1200px] h-[760px] pointer-events-none"
        >
          <svg
            width="1200"
            height="760"
            className="absolute inset-0 pointer-events-none"
          >
            {visibleNodes.map((node) => {
              if (!node.parentId) return null;
              const parent = visibleNodes.find((p) => p.id === node.parentId);
              if (!parent) return null;
              return (
                <path
                  key={`edge_${node.id}`}
                  d={connectorPath(parent, node)}
                  fill="none"
                  stroke={node.color || '#38bdf8'}
                  strokeWidth="2.6"
                  strokeOpacity="0.82"
                />
              );
            })}
          </svg>

          {visibleNodes.map((node) => {
            const isSel = selectedNode?.id === node.id;
            const radiusClass =
              node.shape === 'pill'
                ? 'rounded-full'
                : node.shape === 'diamond'
                ? 'rounded-sm'
                : 'rounded-2xl';
            return (
              <div
                key={node.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedNodeId(node.id);
                  dragRef.current = {
                    mode: 'move',
                    nodeId: node.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: node.x,
                    origY: node.y,
                    origW: node.width,
                    origH: node.height,
                    origRot: node.rotation,
                  };
                }}
                style={{
                  left: `${node.x - node.width / 2}px`,
                  top: `${node.y - node.height / 2}px`,
                  width: `${node.width}px`,
                  height: `${node.height}px`,
                  transform: `rotate(${node.rotation || 0}deg)`,
                  background: node.color,
                }}
                className={`pointer-events-auto absolute flex items-center justify-center px-3 text-center text-white font-semibold shadow-lg cursor-grab active:cursor-grabbing border-2 ${radiusClass} ${
                  isSel ? 'border-white ring-4 ring-sky-400/50 z-20' : 'border-white/35 z-10'
                }`}
              >
                <span className="truncate leading-tight" style={{ fontSize: `${node.fontSize || 13}px` }}>
                  {node.text}
                </span>

                {isSel && canEdit && (
                  <>
                    {/* Stretch / Resize Handle */}
                    <button
                      type="button"
                      aria-label="Resize node"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        dragRef.current = {
                          mode: 'resize',
                          nodeId: node.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: node.x,
                          origY: node.y,
                          origW: node.width,
                          origH: node.height,
                          origRot: node.rotation,
                        };
                      }}
                      className="absolute -bottom-2 -right-2 w-5 h-5 rounded-full bg-white text-slate-900 text-[10px] font-bold flex items-center justify-center shadow cursor-nwse-resize"
                    >
                      ↘
                    </button>

                    {/* Rotate Handle */}
                    <button
                      type="button"
                      aria-label="Rotate node"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        dragRef.current = {
                          mode: 'rotate',
                          nodeId: node.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: node.x,
                          origY: node.y,
                          origW: node.width,
                          origH: node.height,
                          origRot: node.rotation,
                        };
                      }}
                      className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-violet-500 text-white text-[10px] font-bold flex items-center justify-center shadow cursor-ew-resize"
                    >
                      ↻
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <span className="absolute bottom-2 left-3 text-[10px] opacity-65 pointer-events-none">
          {L(
            'Arrastra fondo o nodos · Estira (↘) · Rota (↻) · Pellizca para zoom · Exportación 4K (3840×2160)',
            'Drag canvas or nodes · Stretch (↘) · Rotate (↻) · Pinch zoom · 4K Export (3840×2160)',
            '拖动画布或节点 · 拉伸 (↘) · 旋转 (↻) · 双指缩放 · 4K 超清导出'
          )}
        </span>
      </div>

      {/* Predefined + Custom User Templates Picker Modal (Portaled to body above SwitchDock) */}
      {showTemplatesModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="vico-glass-strong w-full max-w-3xl max-h-[85vh] rounded-2xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-lg">
                    {L('Plantillas de Mapas Mentales', 'Mind Map Templates', '思维导图模板库')}
                  </h3>
                  <p className="text-[11px] opacity-70">
                    {L(
                      `${templates.length} predefinidas · ${customTemplates.length} guardadas por ti`,
                      `${templates.length} presets · ${customTemplates.length} saved by you`,
                      `${templates.length} 套预设 · ${customTemplates.length} 套自定义保存`
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTemplatesModal(false)}
                  className="px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                  style={{ borderColor: 'var(--vico-border)' }}
                >
                  {L('Cerrar', 'Close', '关闭')}
                </button>
              </div>

              {/* Save Current Map as New User Template */}
              {onSaveCustomTemplate && canEdit && (
                <div
                  className="flex items-center gap-2 flex-wrap p-2.5 rounded-xl border"
                  style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                >
                  <input
                    type="text"
                    value={customTplName}
                    onChange={(e) => setCustomTplName(e.target.value)}
                    placeholder={L(
                      'Nombre para guardar este mapa como plantilla...',
                      'Name to save current map as a template...',
                      '输入名称将当前导图存为新模板...'
                    )}
                    className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg text-xs border"
                    style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveAsCustomTemplate(customTplName)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                    style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>{L('Guardar actual como plantilla', 'Save as template', '保存为模板')}</span>
                  </button>
                </div>
              )}

              <div className="overflow-y-auto pr-1 space-y-4">
                {customTemplates.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sky-500">
                      {L('Tus Plantillas Guardadas', 'Your Saved Templates', '我保存的模板')}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {customTemplates.map((ctpl) => (
                        <div
                          key={ctpl.id}
                          className="p-3 rounded-xl border flex items-start justify-between gap-2"
                          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border-strong)' }}
                        >
                          <button
                            type="button"
                            onClick={() => handleApplyTemplate(ctpl.id)}
                            className="flex-1 text-left cursor-pointer min-w-0"
                          >
                            <span
                              className="text-[10px] px-2 py-0.5 rounded-full text-white font-semibold"
                              style={{ background: ctpl.accent || '#0284c7' }}
                            >
                              {ctpl.category}
                            </span>
                            <p className="font-display font-bold text-sm mt-1 truncate">{ctpl.name}</p>
                            <p className="text-[10px] opacity-65">
                              {ctpl.nodes.length} {L('nodos', 'nodes', '节点')}
                            </p>
                          </button>
                          {onDeleteCustomTemplate && canEdit && (
                            <button
                              type="button"
                              onClick={() => onDeleteCustomTemplate(ctpl.id)}
                              aria-label={L('Borrar plantilla', 'Delete template', '删除模板')}
                              className="p-1 rounded text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {templates.map((tpl, idx) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleApplyTemplate(tpl.id)}
                      className="p-3 rounded-xl border text-left hover:scale-[1.01] transition-transform cursor-pointer"
                      style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-code text-[10px] opacity-65">#{idx + 1}</span>
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full text-white font-semibold"
                          style={{ background: tpl.accent }}
                        >
                          {tpl.category}
                        </span>
                      </div>
                      <p className="font-display font-bold text-sm mt-1">{tpl.name}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );

  return fullscreen && typeof document !== 'undefined'
    ? createPortal(studioEl, document.body)
    : studioEl;
};
