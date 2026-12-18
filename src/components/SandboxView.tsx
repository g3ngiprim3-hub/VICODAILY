import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ClipboardPaste,
  Code2,
  Columns2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FolderHeart,
  History,
  Maximize2,
  RotateCcw,
  Share2,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { LangCode, SandboxApp, SandboxCheckpoint } from '../types';
import type { Translations } from '../data/i18n';
import { SANDBOX_TEMPLATES } from '../data/seedData';
import { generateId } from '../utils/core';
import { loadSandboxFiles } from '../utils/sandboxLoader';

interface AiProvider {
  id: string;
  name: string;
  url: string;
  note: string;
}

const AI_PROVIDERS: AiProvider[] = [
  { id: 'deepai', name: 'DeepAI', url: 'https://deepai.org/chat', note: 'Chat & code assistant' },
  { id: 'duck', name: 'Duck.ai', url: 'https://duckduckgo.com/?q=DuckDuckGo+AI+Chat&ia=chat&duckai=1', note: 'Privacy-first multi-model' },
  { id: 'gemini', name: 'Gemini AI', url: 'https://gemini.google.com/app', note: 'Multimodal reasoning' },
  { id: 'arena', name: 'Arena AI', url: 'https://lmarena.ai/', note: 'Side-by-side model arena' },
];

interface SandboxViewProps {
  t: Translations;
  lang: LangCode;
  airGap: boolean;
  canEdit: boolean;
  checkpoints: SandboxCheckpoint[];
  library: SandboxApp[];
  onSaveCheckpoint: (cp: SandboxCheckpoint) => void;
  onDeleteCheckpoint: (id: string) => void;
  onSaveApp: (app: SandboxApp) => void;
  onDeleteApp: (id: string) => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const SandboxView: React.FC<SandboxViewProps> = ({
  t,
  lang,
  airGap,
  canEdit,
  checkpoints,
  library,
  onSaveCheckpoint,
  onDeleteCheckpoint,
  onSaveApp,
  onDeleteApp,
  onNotify,
  onHaptic,
}) => {
  const [providerId, setProviderId] = useState<string>('deepai');
  const [tryEmbed, setTryEmbed] = useState(false);

  const [rightTab, setRightTab] = useState<'editor' | 'checkpoints' | 'library'>('editor');
  const [viewMode, setViewMode] = useState<'split' | 'code' | 'preview'>('split');
  const [code, setCode] = useState<string>(SANDBOX_TEMPLATES[0].code);
  const [copied, setCopied] = useState(false);

  const [cpTitle, setCpTitle] = useState('');
  const [editingCpId, setEditingCpId] = useState<string | null>(null);
  const [editingCpTitle, setEditingCpTitle] = useState('');

  const [showSaveAppModal, setShowSaveAppModal] = useState(false);
  const [appTitle, setAppTitle] = useState('');
  const [appDesc, setAppDesc] = useState('');
  const [appCat, setAppCat] = useState<SandboxApp['category']>('tool');

  const [fullscreenApp, setFullscreenApp] = useState<{ title: string; code: string } | null>(null);
  const [fullscreenAiProvider, setFullscreenAiProvider] = useState<AiProvider | null>(null);
  const [loadedTitle, setLoadedTitle] = useState<string | null>(null);
  const [isLoadingArtifact, setIsLoadingArtifact] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const artifactFileRef = useRef<HTMLInputElement | null>(null);
  const fullscreenAppContainerRef = useRef<HTMLDivElement | null>(null);
  const fullscreenAiContainerRef = useRef<HTMLDivElement | null>(null);

  const activeProvider = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
  const loadBtnLabel = lang === 'zh' ? '加载' : lang === 'en' ? 'Load' : 'Cargar';

  const handleLoadArtifactFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    onHaptic();
    setIsLoadingArtifact(true);
    try {
      const bundle = await loadSandboxFiles(files);
      setCode(bundle.html);
      setLoadedTitle(bundle.title);
      setAppTitle(bundle.title);
      setRightTab('editor');
      setViewMode('preview');
      onNotify(
        lang === 'zh'
          ? `已加载 "${bundle.title}" (${bundle.fileCount})`
          : lang === 'en'
          ? `Loaded "${bundle.title}" (${bundle.fileCount})`
          : `"${bundle.title}" cargado en Sandbox (${bundle.fileCount})`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cargar el archivo.';
      onNotify(msg);
    } finally {
      setIsLoadingArtifact(false);
      e.target.value = '';
    }
  };

  const toggleNativeFullscreen = async (el: HTMLElement | null) => {
    onHaptic();
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // Fallback CSS fixed inset-0 fullscreen remains active
    }
  };

  const handleCopyCode = async () => {
    onHaptic();
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      textareaRef.current?.select();
    }
  };

  const handleSelectAll = () => {
    onHaptic();
    if (viewMode === 'preview') setViewMode('split');
    setTimeout(() => {
      textareaRef.current?.focus();
      textareaRef.current?.select();
    }, 30);
  };

  const handlePasteCode = async () => {
    if (!canEdit) return;
    onHaptic();
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setCode(text);
        onNotify(t.sandbox.pastedOk);
      }
    } catch {
      onNotify(t.sandbox.pasteShortcut);
    }
  };

  const exportHtmlFile = async (htmlContent: string, fileNameBase: string, preferShare: boolean) => {
    onHaptic();
    const safeName = `${fileNameBase.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'vico-sandbox'}.html`;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });

    if (preferShare && navigator.share && navigator.canShare) {
      const file = new File([blob], safeName, { type: 'text/html' });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ title: fileNameBase, files: [file] });
          return;
        } catch {
          // fallback to download
        }
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(lang === 'zh' ? `已下载 ${safeName}。` : lang === 'en' ? `Downloaded ${safeName}.` : `Archivo ${safeName} descargado.`);
  };

  const handleSaveCheckpoint = () => {
    if (!canEdit) return;
    onHaptic();
    const label =
      cpTitle.trim() ||
      `Checkpoint ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    onSaveCheckpoint({
      id: generateId('cp'),
      title: label,
      code,
      createdAt: Date.now(),
    });
    setCpTitle('');
    onNotify(lang === 'zh' ? `检查点 "${label}" 已保存。` : lang === 'en' ? `Checkpoint "${label}" saved.` : `Checkpoint "${label}" guardado.`);
  };

  const handleConfirmSaveApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appTitle.trim()) return;
    onHaptic();
    onSaveApp({
      id: generateId('app'),
      title: appTitle.trim(),
      description: appDesc.trim() || 'Built in VICO DAILY Live Sandbox.',
      category: appCat,
      code,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    setShowSaveAppModal(false);
    setAppTitle('');
    setAppDesc('');
    setRightTab('library');
    onNotify(lang === 'zh' ? '应用已保存到本地应用库。' : lang === 'en' ? 'App saved to local App Library.' : 'App guardada en Biblio Apps (IndexedDB).');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
          {t.sandbox.title}
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--vico-text-muted)' }}>
          {t.sandbox.subtitle}
        </p>
      </div>

      {/* Responsive Split: Left Multi-Chat AI Hub | Right Live Interactive Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* LEFT: Embedded Multi-Chat AI Hub */}
        <section className="xl:col-span-4 vico-glass rounded-2xl flex flex-col overflow-hidden min-h-[540px]">
          <div className="p-3.5 border-b space-y-2.5" style={{ borderColor: 'var(--vico-border)' }}>
            <h2 className="font-display font-bold text-sm">{t.sandbox.chatHubTitle}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-1">
              {AI_PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onHaptic();
                    setProviderId(p.id);
                    setTryEmbed(false);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border text-left truncate"
                  style={
                    providerId === p.id
                      ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'transparent' }
                      : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
                  }
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {airGap ? (
            <div className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-3">
              <ShieldAlert className="w-9 h-9 text-emerald-500" />
              <p className="font-display font-bold text-base">{t.airGapOn}</p>
              <p className="text-xs max-w-xs leading-relaxed" style={{ color: 'var(--vico-text-muted)' }}>
                {t.sandbox.airGapBlocked}
              </p>
            </div>
          ) : tryEmbed ? (
            <div className="flex-1 flex flex-col">
              <div
                className="px-3 py-1.5 text-[11px] flex items-center justify-between gap-2 border-b"
                style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
              >
                <span className="truncate opacity-75">{activeProvider.url}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setFullscreenAiProvider(activeProvider)}
                    title={t.sandbox.runFullscreen}
                    aria-label={t.sandbox.runFullscreen}
                    className="p-1 rounded border cursor-pointer hover:bg-black/10 dark:hover:bg-white/10 inline-flex items-center justify-center"
                    style={{ borderColor: 'var(--vico-border)' }}
                  >
                    <Maximize2 className="w-3 h-3" />
                  </button>
                  <a
                    href={activeProvider.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    {t.sandbox.openExternal}
                  </a>
                  <button
                    type="button"
                    onClick={() => setTryEmbed(false)}
                    className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>
              {activeProvider.url && (
                <iframe
                  key={activeProvider.id}
                  src={activeProvider.url}
                  title={activeProvider.name}
                  referrerPolicy="no-referrer"
                  className="w-full flex-1 bg-white border-0 min-h-[420px]"
                />
              )}
            </div>
          ) : (
            <div className="flex-1 p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="p-4 rounded-xl border space-y-1.5" style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}>
                  <p className="font-display font-bold text-lg">{activeProvider.name}</p>
                  <p className="text-xs" style={{ color: 'var(--vico-text-muted)' }}>{activeProvider.note}</p>
                  <p className="text-[11px] font-mono-code opacity-60 truncate">{activeProvider.url}</p>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--vico-text-muted)' }}>
                  {t.sandbox.iframeNotice}
                </p>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    onHaptic();
                    setTryEmbed(true);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer hover:opacity-85"
                  style={{ borderColor: 'var(--vico-border-strong)', background: 'var(--vico-accent-soft)' }}
                >
                  {t.sandbox.loadEmbedded}: {activeProvider.name}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onHaptic();
                      setFullscreenAiProvider(activeProvider);
                    }}
                    title={t.sandbox.runFullscreen}
                    aria-label={t.sandbox.runFullscreen}
                    className="py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer inline-flex items-center justify-center"
                    style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface)' }}
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                  <a
                    href={activeProvider.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
                    style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>{t.sandbox.openDocked}</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT: Claude Artifacts-Style Live Interactive Sandbox */}
        <section className="xl:col-span-8 vico-glass rounded-2xl flex flex-col overflow-hidden min-h-[580px]">
          {/* Sandbox Top Tabs & Controls */}
          <div className="p-3 border-b flex items-center justify-between gap-2 flex-wrap" style={{ borderColor: 'var(--vico-border)' }}>
            <div className="flex items-center gap-1 p-0.5 rounded-xl border" style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}>
              <button
                type="button"
                onClick={() => setRightTab('editor')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                style={
                  rightTab === 'editor'
                    ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                    : { color: 'var(--vico-text-muted)' }
                }
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>{t.sandbox.editorTab}</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab('checkpoints')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                style={
                  rightTab === 'checkpoints'
                    ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                    : { color: 'var(--vico-text-muted)' }
                }
              >
                <History className="w-3.5 h-3.5" />
                <span>{t.sandbox.checkpointsTab} ({checkpoints.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab('library')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                style={
                  rightTab === 'library'
                    ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                    : { color: 'var(--vico-text-muted)' }
                }
              >
                <FolderHeart className="w-3.5 h-3.5" />
                <span>{t.sandbox.libraryTab} ({library.length})</span>
              </button>
            </div>

            <input
              ref={artifactFileRef}
              type="file"
              accept=".html,.htm,.xhtml,.zip,.json,.webmanifest,.js,.css,.svg"
              multiple
              onChange={(e) => void handleLoadArtifactFiles(e)}
              className="hidden"
            />

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                disabled={isLoadingArtifact}
                onClick={() => artifactFileRef.current?.click()}
                data-testid="sandbox-load-artifact-btn"
                title={
                  lang === 'zh'
                    ? '加载 HTML / HTML5 / PWA / ZIP'
                    : lang === 'en'
                    ? 'Load HTML / HTML5 / PWA / ZIP'
                    : 'Cargar HTML / HTML5 / PWA / ZIP'
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 hover:opacity-85"
                style={{
                  borderColor: 'var(--vico-border-strong)',
                  background: 'var(--vico-accent-soft)',
                  color: 'var(--vico-accent)',
                }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isLoadingArtifact ? '...' : loadBtnLabel}</span>
              </button>

              {rightTab === 'editor' && (
                <>
                  {/* Split / Code / Preview toggle */}
                  <div className="flex p-0.5 rounded-lg border text-[11px]" style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => setViewMode('split')}
                      title={t.sandbox.viewSplit}
                      className="px-2 py-1 rounded-md font-semibold cursor-pointer inline-flex items-center gap-1"
                      style={viewMode === 'split' ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' } : undefined}
                    >
                      <Columns2 className="w-3 h-3" />
                      <span className="hidden sm:inline">{t.sandbox.viewSplit}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('code')}
                      className="px-2 py-1 rounded-md font-semibold cursor-pointer inline-flex items-center gap-1"
                      style={viewMode === 'code' ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' } : undefined}
                    >
                      <Code2 className="w-3 h-3" />
                      <span className="hidden sm:inline">{t.sandbox.viewCode}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('preview')}
                      className="px-2 py-1 rounded-md font-semibold cursor-pointer inline-flex items-center gap-1"
                      style={viewMode === 'preview' ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' } : undefined}
                    >
                      <Eye className="w-3 h-3" />
                      <span className="hidden sm:inline">{t.sandbox.viewPreview}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                    style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? t.sandbox.copied : t.sandbox.copyCode}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFullscreenApp({ title: loadedTitle || 'Live Sandbox Preview', code })}
                    aria-label={t.sandbox.runFullscreen}
                    title={t.sandbox.runFullscreen}
                    data-testid="sandbox-editor-fullscreen-btn"
                    className="p-1.5 rounded-lg border cursor-pointer hover:opacity-85"
                    style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {rightTab === 'editor' && (
            <>
              {/* Secondary Toolbar: Templates, Select All, Paste, Checkpoint, Share HTML, Biblio Apps */}
              <div
                className="px-3 py-2 border-b flex items-center justify-between gap-2 flex-wrap text-xs"
                style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
              >
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="opacity-65">{t.sandbox.templatesLabel}</span>
                  {SANDBOX_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => {
                        onHaptic();
                        setCode(tpl.code);
                      }}
                      className="px-2 py-0.5 rounded-md border text-[11px] font-medium hover:opacity-80 cursor-pointer"
                      style={{ borderColor: 'var(--vico-border)' }}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer"
                    style={{ borderColor: 'var(--vico-border)' }}
                  >
                    {t.sandbox.selectAll}
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={handlePasteCode}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer"
                      style={{ borderColor: 'var(--vico-border)' }}
                    >
                      <ClipboardPaste className="w-3 h-3" />
                      <span>{t.sandbox.pasteCode}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => exportHtmlFile(code, 'vico-artifact', true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--vico-border)' }}
                  >
                    <Share2 className="w-3 h-3" />
                    <span>{t.sandbox.shareHtml}</span>
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        onHaptic();
                        setShowSaveAppModal(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer"
                      style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                    >
                      <FolderHeart className="w-3 h-3" />
                      <span>{t.sandbox.saveToLibrary}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Editor + Isolated Preview Iframe */}
              <div
                className={`flex-1 grid min-h-[420px] ${
                  viewMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {viewMode !== 'preview' && (
                  <textarea
                    ref={textareaRef}
                    value={code}
                    readOnly={!canEdit}
                    spellCheck={false}
                    onChange={(e) => setCode(e.target.value)}
                    aria-label="Sandbox HTML CSS JS code editor"
                    className="w-full h-full min-h-[380px] p-3.5 font-mono-code text-xs leading-relaxed bg-slate-950 text-sky-100 border-0 border-r resize-none focus:outline-none"
                    style={{ borderColor: 'var(--vico-border)' }}
                  />
                )}
                {viewMode !== 'code' && (
                  <div className="relative w-full h-full min-h-[380px] bg-slate-950">
                    <button
                      type="button"
                      onClick={() => setFullscreenApp({ title: loadedTitle || 'Live Sandbox Preview', code })}
                      title={t.sandbox.runFullscreen}
                      aria-label={t.sandbox.runFullscreen}
                      data-testid="sandbox-canvas-fullscreen-btn"
                      className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white text-[11px] font-semibold border border-white/20 backdrop-blur-sm cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span className="hidden sm:inline">{t.sandbox.runFullscreen}</span>
                    </button>
                    <iframe
                      title={loadedTitle || 'VICO Sandbox Live Preview'}
                      srcDoc={code || undefined}
                      sandbox="allow-scripts allow-modals allow-forms"
                      className="w-full h-full min-h-[380px] border-0 bg-slate-950 block"
                    />
                  </div>
                )}
              </div>

              {/* Quick Checkpoint Bar */}
              {canEdit && (
                <div
                  className="p-2.5 border-t flex items-center gap-2"
                  style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                >
                  <input
                    type="text"
                    value={cpTitle}
                    onChange={(e) => setCpTitle(e.target.value)}
                    placeholder={t.sandbox.checkpointPlaceholder}
                    aria-label={t.sandbox.checkpointPlaceholder}
                    className="flex-1 px-3 py-1.5 rounded-lg text-xs border"
                    style={{
                      background: 'var(--vico-surface)',
                      borderColor: 'var(--vico-border)',
                      color: 'var(--vico-text)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleSaveCheckpoint}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                    style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>{t.sandbox.saveCheckpoint}</span>
                  </button>
                </div>
              )}
            </>
          )}

          {rightTab === 'checkpoints' && (
            <div className="p-5 space-y-3 flex-1 overflow-y-auto">
              {checkpoints.length === 0 ? (
                <p className="text-sm text-center py-12" style={{ color: 'var(--vico-text-muted)' }}>
                  {t.sandbox.emptyCheckpoints}
                </p>
              ) : (
                checkpoints
                  .slice()
                  .sort((a, b) => b.createdAt - a.createdAt)
                  .map((cp) => (
                    <div
                      key={cp.id}
                      className="p-3.5 rounded-xl border flex items-center justify-between gap-3 flex-wrap"
                      style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                    >
                      <div className="min-w-0 flex-1">
                        {editingCpId === cp.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editingCpTitle}
                              onChange={(e) => setEditingCpTitle(e.target.value)}
                              className="px-2.5 py-1 rounded-lg text-xs border flex-1"
                              style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onSaveCheckpoint({ ...cp, title: editingCpTitle.trim() || cp.title });
                                setEditingCpId(null);
                              }}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                              style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                            >
                              {t.save}
                            </button>
                          </div>
                        ) : (
                          <p className="text-sm font-bold truncate">{cp.title}</p>
                        )}
                        <p className="font-mono-code text-[11px] opacity-65 tabular-nums mt-0.5">
                          {new Date(cp.createdAt).toLocaleString()} · {cp.code.length} chars
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onHaptic();
                            setFullscreenApp({ title: cp.title, code: cp.code });
                          }}
                          aria-label={`${t.sandbox.runFullscreen} ${cp.title}`}
                          title={t.sandbox.runFullscreen}
                          data-testid={`checkpoint-fullscreen-${cp.id}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                          style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onHaptic();
                            setCode(cp.code);
                            setLoadedTitle(cp.title);
                            setRightTab('editor');
                            onNotify(
                              lang === 'zh'
                                ? `检查点 "${cp.title}" 已恢复。`
                                : lang === 'en'
                                ? `Checkpoint "${cp.title}" restored.`
                                : `Checkpoint "${cp.title}" restaurado.`
                            );
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                          style={{ borderColor: 'var(--vico-border)' }}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t.sandbox.restore}</span>
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCpId(cp.id);
                                setEditingCpTitle(cp.title);
                              }}
                              aria-label={`${t.edit} ${cp.title}`}
                              className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCheckpoint(cp.id)}
                              aria-label={`${t.delete} ${cp.title}`}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}

          {rightTab === 'library' && (
            <div className="p-5 flex-1 overflow-y-auto">
              {library.length === 0 ? (
                <p className="text-sm text-center py-12" style={{ color: 'var(--vico-text-muted)' }}>
                  {t.sandbox.emptyLibrary}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {library.map((app) => (
                    <article
                      key={app.id}
                      className="rounded-2xl border overflow-hidden flex flex-col"
                      style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                    >
                      <div className="p-4 space-y-1 flex-1">
                        <p className="text-[11px] font-semibold uppercase opacity-65">
                          {app.category} · {new Date(app.updatedAt).toLocaleDateString()}
                        </p>
                        <h3 className="font-display font-bold text-base">{app.title}</h3>
                        <p className="text-xs opacity-80 leading-relaxed">{app.description}</p>
                      </div>
                      <div className="px-4 py-2.5 border-t flex items-center justify-between gap-2 flex-wrap" style={{ borderColor: 'var(--vico-border)' }}>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onHaptic();
                              setFullscreenApp({ title: app.title, code: app.code });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                            style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                          >
                            <Maximize2 className="w-3 h-3" />
                            <span>{t.sandbox.runFullscreen}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onHaptic();
                              setCode(app.code);
                              setRightTab('editor');
                            }}
                            className="px-2 py-1 rounded-lg text-xs border cursor-pointer"
                            style={{ borderColor: 'var(--vico-border)' }}
                          >
                            {t.edit}
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => exportHtmlFile(app.code, app.title, false)}
                            aria-label={`${t.sandbox.downloadHtml} ${app.title}`}
                            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => exportHtmlFile(app.code, app.title, true)}
                            aria-label={`${t.share} ${app.title}`}
                            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onDeleteApp(app.id)}
                              aria-label={`${t.delete} ${app.title}`}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Save to Biblio Apps Modal */}
      {showSaveAppModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form onSubmit={handleConfirmSaveApp} className="vico-glass-strong w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">{t.sandbox.saveToLibrary}</h3>
              <button type="button" onClick={() => setShowSaveAppModal(false)} aria-label={t.close} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={appTitle}
              onChange={(e) => setAppTitle(e.target.value)}
              placeholder={t.links.titlePlaceholder}
              className="w-full px-3 py-2 rounded-xl text-sm border"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            />
            <input
              type="text"
              value={appDesc}
              onChange={(e) => setAppDesc(e.target.value)}
              placeholder={t.links.descPlaceholder}
              className="w-full px-3 py-2 rounded-xl text-sm border"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            />
            <select
              value={appCat}
              onChange={(e) => setAppCat(e.target.value as SandboxApp['category'])}
              className="w-full px-3 py-2 rounded-xl text-sm border"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            >
              <option value="tool">Tool / Herramienta</option>
              <option value="game">Mini-Game / Juego</option>
              <option value="web">Web / Landing</option>
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSaveAppModal(false)}
                className="px-4 py-2 rounded-xl text-sm border cursor-pointer"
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
      )}

      {/* Fullscreen App Runner Modal */}
      {fullscreenApp && (
        <div
          ref={fullscreenAppContainerRef}
          className="fixed inset-0 z-[85] bg-slate-950 flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={fullscreenApp.title}
        >
          <div className="safe-top px-4 py-2.5 bg-slate-900 border-b border-white/10 text-white flex items-center justify-between gap-2">
            <span className="font-display font-bold text-sm truncate">{fullscreenApp.title}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void toggleNativeFullscreen(fullscreenAppContainerRef.current)}
                title={t.sandbox.runFullscreen}
                aria-label={t.sandbox.runFullscreen}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer inline-flex items-center justify-center"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => exportHtmlFile(fullscreenApp.code, fullscreenApp.title, false)}
                className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
              >
                {t.sandbox.downloadHtml}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (document.fullscreenElement) {
                    void document.exitFullscreen().catch(() => undefined);
                  }
                  setFullscreenApp(null);
                }}
                className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                {t.close}
              </button>
            </div>
          </div>
          <iframe
            title={fullscreenApp.title}
            srcDoc={fullscreenApp.code || undefined}
            sandbox="allow-scripts allow-modals allow-forms"
            className="flex-1 w-full border-0 bg-white"
          />
        </div>
      )}

      {/* Fullscreen AI Provider Modal */}
      {fullscreenAiProvider && (
        <div
          ref={fullscreenAiContainerRef}
          className="fixed inset-0 z-[90] bg-slate-950 flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={fullscreenAiProvider.name}
        >
          <div className="safe-top px-4 py-3 bg-slate-900 border-b border-white/10 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-display font-bold text-base truncate">{fullscreenAiProvider.name}</span>
              <span className="text-xs text-slate-400 font-mono-code hidden sm:inline truncate">{fullscreenAiProvider.url}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void toggleNativeFullscreen(fullscreenAiContainerRef.current)}
                title={t.sandbox.runFullscreen}
                aria-label={t.sandbox.runFullscreen}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer inline-flex items-center justify-center"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <a
                href={fullscreenAiProvider.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{t.sandbox.openExternal}</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  if (document.fullscreenElement) {
                    void document.exitFullscreen().catch(() => undefined);
                  }
                  setFullscreenAiProvider(null);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t.close}</span>
              </button>
            </div>
          </div>
          {fullscreenAiProvider.url && (
            <iframe
              title={fullscreenAiProvider.name}
              src={fullscreenAiProvider.url}
              referrerPolicy="no-referrer"
              className="flex-1 w-full border-0 bg-white"
            />
          )}
        </div>
      )}
    </div>
  );
};
