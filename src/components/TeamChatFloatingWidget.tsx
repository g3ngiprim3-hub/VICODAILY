import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  Check,
  Copy,
  Download,
  FileCode2,
  History,
  Image as ImageIcon,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  Paperclip,
  PhoneOff,
  RotateCcw,
  Send,
  Settings,
  Trash2,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type {
  LangCode,
  RoleType,
  TeamChatAttachmentKind,
  TeamChatAttachmentMeta,
  TeamChatCheckpoint,
  TeamChatMessage,
} from '../types';
import type { Translations } from '../data/i18n';
import { generateId } from '../utils/core';
import { dbClearChatBlobs, dbGetChatBlob, dbSaveChatBlob } from '../utils/db';
import { sendRoomSignalCloud, subscribeRoomSignalsCloud } from '../utils/firebase';

interface BrainTeamBlockProps {
  t: Translations;
  lang: LangCode;
  roomId: string;
  userUid: string;
  userName: string;
  userEmail: string;
  activeRole: RoleType;
  isRoomAdmin: boolean;
  canSendChat: boolean;
  messages: TeamChatMessage[];
  checkpoints: TeamChatCheckpoint[];
  callActive: boolean;
  onSendMessage: (msg: TeamChatMessage) => void;
  onDeleteMessage: (id: string) => void;
  onClearLocalMessages: () => void;
  onSaveCheckpoint: (cp: TeamChatCheckpoint) => void;
  onRestoreCheckpoint: (cp: TeamChatCheckpoint) => void;
  onOpenVideoCall: () => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

function classifyAttachment(file: File): TeamChatAttachmentKind {
  const name = file.name.toLowerCase();
  if (file.type.startsWith('image/') || /\.(png|jpg|jpeg|webp|gif|svg)$/i.test(name)) {
    return 'image';
  }
  if (/\.(html|htm|json|js|ts|tsx|css|zip)$/i.test(name) || file.type.includes('json') || file.type.includes('html') || file.type.includes('zip')) {
    return 'code';
  }
  return 'document';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const BrainTeamBlock: React.FC<BrainTeamBlockProps> = ({
  lang,
  roomId,
  userUid,
  userName,
  userEmail,
  activeRole,
  isRoomAdmin,
  canSendChat,
  messages,
  checkpoints,
  callActive,
  onSendMessage,
  onDeleteMessage,
  onClearLocalMessages,
  onSaveCheckpoint,
  onRestoreCheckpoint,
  onOpenVideoCall,
  onNotify,
  onHaptic,
}) => {
  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const [draft, setDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<TeamChatAttachmentMeta[]>([]);
  const [loadedBlobs, setLoadedBlobs] = useState<Record<string, { url: string; textPreview?: string }>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showCacheGear, setShowCacheGear] = useState(false);
  const [showCheckpoints, setShowCheckpoints] = useState(false);
  const [checkpointLabel, setCheckpointLabel] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAttachFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const maxLocalQuota = 2 * 1024 * 1024 * 1024; // 2GB logical guard
    const added: TeamChatAttachmentMeta[] = [];

    for (const file of Array.from(files)) {
      if (file.size > maxLocalQuota) {
        onNotify(L('Archivo excede el límite de 2 GB.', 'File exceeds 2 GB cap.', '文件超过 2GB 上限。'));
        continue;
      }
      const id = generateId('cblob');
      const kind = classifyAttachment(file);
      await dbSaveChatBlob({
        id,
        roomId,
        kind,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        blob: file,
        createdAt: Date.now(),
      });
      added.push({
        id,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        kind,
      });
    }

    if (added.length > 0) {
      setPendingAttachments((prev) => [...prev, ...added]);
      onNotify(
        L(
          `${added.length} archivo(s) listos (solo texto/metadatos se sincronizan a Google; usa "Cargar" para ver adjuntos).`,
          `${added.length} file(s) staged (only text/metadata sync to Google; tap "Load" to view binaries).`,
          `已添加 ${added.length} 个附件（仅文本与元数据同步至 Google，点击“加载”按需查看）。`
        )
      );
    }
  };

  const handleLazyLoadAttachment = async (att: TeamChatAttachmentMeta) => {
    onHaptic();
    if (loadedBlobs[att.id]) return;
    const rec = await dbGetChatBlob(att.id);
    if (!rec) {
      onNotify(
        L(
          'Este archivo se guardó localmente en el dispositivo emisor o su caché fue limpiada.',
          'This file is cached on the sender device or its local cache was cleared.',
          '此文件仅缓存在发送端设备，或本地缓存已被清理。'
        )
      );
      return;
    }
    const url = URL.createObjectURL(rec.blob);
    let textPreview: string | undefined;
    if (att.kind === 'code' && /\.(html|htm|json|js|ts|css)$/i.test(att.name) && rec.blob.size < 256_000) {
      textPreview = await rec.blob.text().catch(() => undefined);
    }
    setLoadedBlobs((prev) => ({ ...prev, [att.id]: { url, textPreview } }));
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSendChat) return;
    if (!draft.trim() && pendingAttachments.length === 0) return;
    onHaptic();
    const now = Date.now();
    const msg: TeamChatMessage = {
      id: generateId('tmsg'),
      roomId,
      senderUid: userUid,
      senderName: userName,
      senderEmail: userEmail,
      senderRole: activeRole,
      text: draft.trim(),
      attachments: pendingAttachments,
      createdAt: now,
      updatedAt: now,
    };
    onSendMessage(msg);
    setDraft('');
    setPendingAttachments([]);
  };

  const handleCopyText = async (id: string, text: string) => {
    onHaptic();
    await navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleClearCache = async (kind: 'text' | 'image' | 'code' | 'all') => {
    onHaptic();
    if (kind === 'text') {
      onClearLocalMessages();
      onNotify(L('Caché de texto del chat limpiada.', 'Chat text cache cleared.', '聊天文本缓存已清理。'));
      return;
    }
    if (kind === 'all') {
      await dbClearChatBlobs(roomId);
      onClearLocalMessages();
      setLoadedBlobs({});
      onNotify(L('Toda la caché del chat fue limpiada.', 'All chat cache cleared.', '已清空全部聊天缓存。'));
      return;
    }
    await dbClearChatBlobs(
      roomId,
      kind === 'image' ? ['image'] : ['code', 'document']
    );
    setLoadedBlobs({});
    onNotify(
      kind === 'image'
        ? L('Caché de archivos multimedia (PNG/img) limpiada.', 'Media files cache cleared.', '图片/媒体缓存已清理。')
        : L('Caché de código (HTML/JSON/ZIP) limpiada.', 'Code files cache cleared.', '代码/压缩包缓存已清理。')
    );
  };

  return (
    <div className="vico-glass rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-lg leading-tight">
              Team · <span className="font-mono-code text-sm text-sky-500">{roomId}</span>
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--vico-text-muted)' }}>
              {L(
                'Chat del equipo (texto y checkpoints sincronizan con Google · archivos carga bajo demanda)',
                'Team chat (text & checkpoints sync via Google · files load on demand)',
                '团队实时聊天（文本与检查点云同步 · 文件按需加载）'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Admin-only Purple-Blue Gradient Camera Video Chat Button */}
          {isRoomAdmin && (
            <button
              type="button"
              onClick={() => {
                onHaptic();
                onOpenVideoCall();
              }}
              data-testid="admin-camera-btn"
              className="btn-admin-camera inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>
                {callActive
                  ? L('Videollamada Activa', 'Call Active', '通话中')
                  : L('Cámara Team', 'Team Camera', '团队视频')}
              </span>
            </button>
          )}

          {!isRoomAdmin && callActive && (
            <button
              type="button"
              onClick={() => {
                onHaptic();
                onOpenVideoCall();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white cursor-pointer animate-pulse"
            >
              <Video className="w-4 h-4" />
              <span>{L('Unirse a llamada', 'Join call', '加入通话')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onHaptic();
              setShowCheckpoints((v) => !v);
              setShowCacheGear(false);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            <History className="w-3.5 h-3.5 text-indigo-500" />
            <span>Checkpoints ({checkpoints.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onHaptic();
              setShowCacheGear((v) => !v);
              setShowCheckpoints(false);
            }}
            aria-label={L('Ajustes de caché del chat', 'Chat cache settings', '聊天缓存设置')}
            className="p-2 rounded-xl border cursor-pointer"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Gear Cache Controls */}
      {showCacheGear && (
        <div
          className="p-3.5 rounded-xl border space-y-2.5 animate-blur-reveal"
          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border-strong)' }}
        >
          <p className="text-xs font-bold">
            {L('Gestión selectiva de caché local del Chat (hasta 2 GB en IndexedDB)', 'Selective Chat Local Cache Control (up to 2 GB IndexedDB)', '聊天本地缓存精细清理（支持最高 2GB）')}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleClearCache('text')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
            >
              {L('Limpiar caché de texto', 'Clear text cache', '清理文本缓存')}
            </button>
            <button
              type="button"
              onClick={() => void handleClearCache('image')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
            >
              {L('Limpiar archivos media (PNG/Img)', 'Clear media cache', '清理图片/媒体缓存')}
            </button>
            <button
              type="button"
              onClick={() => void handleClearCache('code')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
            >
              {L('Limpiar archivos código (HTML/JSON/ZIP)', 'Clear code cache', '清理代码/压缩包缓存')}
            </button>
            <button
              type="button"
              onClick={() => void handleClearCache('all')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white cursor-pointer hover:bg-rose-500"
            >
              {L('Borrar todo', 'Clear all', '清空全部')}
            </button>
          </div>
        </div>
      )}

      {/* Checkpoints Drawer */}
      {showCheckpoints && (
        <div
          className="p-3.5 rounded-xl border space-y-2.5 animate-blur-reveal"
          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border-strong)' }}
        >
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="text"
              value={checkpointLabel}
              onChange={(e) => setCheckpointLabel(e.target.value)}
              placeholder={L('Nombre del checkpoint de chat...', 'Chat checkpoint name...', '输入聊天检查点名称...')}
              className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg text-xs border"
              style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
            />
            <button
              type="button"
              onClick={() => {
                onHaptic();
                onSaveCheckpoint({
                  id: generateId('tcp'),
                  roomId,
                  label: checkpointLabel.trim() || `Checkpoint ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
                  messageCount: messages.length,
                  messages,
                  createdAt: Date.now(),
                });
                setCheckpointLabel('');
                onNotify(L('Checkpoint del chat guardado.', 'Chat checkpoint saved.', '聊天检查点已保存。'));
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{L('Guardar Checkpoint', 'Save Checkpoint', '保存检查点')}</span>
            </button>
          </div>

          {checkpoints.length > 0 && (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {checkpoints.map((cp) => (
                <div
                  key={cp.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs"
                  style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
                >
                  <div>
                    <span className="font-bold">{cp.label}</span>
                    <span className="opacity-65 ml-2 font-mono-code">
                      {cp.messageCount} msgs · {new Date(cp.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onHaptic();
                      onRestoreCheckpoint(cp);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--vico-border)' }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{L('Restaurar', 'Restore', '恢复')}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Messages History */}
      <div
        className="rounded-xl border p-3 space-y-2.5 max-h-[380px] overflow-y-auto"
        style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
      >
        {messages.length === 0 ? (
          <p className="text-xs text-center py-8 opacity-70">
            {L(
              'Sin mensajes aún en esta sala. Envía texto, fotos PNG, HTML, JSON o ZIP.',
              'No messages yet in this room. Send text, PNG images, HTML, JSON, or ZIP.',
              '此房间暂无消息，可发送文字、PNG 图片、HTML、JSON 或 ZIP 文件。'
            )}
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className="p-3 rounded-xl border space-y-1.5"
              style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold truncate">{m.senderName}</span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-500 font-semibold uppercase text-[9px]">
                    {m.senderRole}
                  </span>
                  <span className="opacity-55 font-mono-code tabular-nums">
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {m.text && (
                    <button
                      type="button"
                      onClick={() => void handleCopyText(m.id, m.text)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer"
                      style={{ borderColor: 'var(--vico-border)' }}
                    >
                      {copiedId === m.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId === m.id ? L('Copiado', 'Copied', '已复制') : L('Copiar', 'Copy', '复制')}</span>
                    </button>
                  )}
                  {(isRoomAdmin || m.senderUid === userUid) && (
                    <button
                      type="button"
                      onClick={() => onDeleteMessage(m.id)}
                      className="p-1 rounded text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      aria-label="Delete message"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {m.text && <p className="text-sm whitespace-pre-wrap break-words">{m.text}</p>}

              {m.attachments && m.attachments.length > 0 && (
                <div className="space-y-2 pt-1">
                  {m.attachments.map((att) => {
                    const loaded = loadedBlobs[att.id];
                    return (
                      <div
                        key={att.id}
                        className="p-2 rounded-lg border flex flex-col gap-2"
                        style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            {att.kind === 'image' ? (
                              <ImageIcon className="w-4 h-4 text-emerald-500 shrink-0" />
                            ) : (
                              <FileCode2 className="w-4 h-4 text-violet-500 shrink-0" />
                            )}
                            <span className="font-semibold truncate">{att.name}</span>
                            <span className="font-mono-code text-[10px] opacity-65 shrink-0">
                              {formatBytes(att.size)}
                            </span>
                          </div>
                          {!loaded ? (
                            <button
                              type="button"
                              onClick={() => void handleLazyLoadAttachment(att)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer shrink-0"
                              style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                            >
                              {L('Cargar', 'Load', '加载')}
                            </button>
                          ) : (
                            <a
                              href={loaded.url}
                              download={att.name}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 text-white"
                            >
                              <Download className="w-3 h-3" />
                              <span>{L('Guardar', 'Save', '保存')}</span>
                            </a>
                          )}
                        </div>

                        {loaded && loaded.url && att.kind === 'image' && (
                          <img
                            src={loaded.url}
                            alt={att.name}
                            className="max-h-60 rounded-lg object-contain border"
                            style={{ borderColor: 'var(--vico-border)' }}
                          />
                        )}
                        {loaded?.textPreview && (
                          <pre className="text-[11px] font-mono-code p-2 rounded bg-black/80 text-emerald-300 overflow-x-auto max-h-40">
                            {loaded.textPreview.slice(0, 2000)}
                          </pre>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Pending Attachments Chips */}
      {pendingAttachments.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          {pendingAttachments.map((att) => (
            <span
              key={att.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border"
              style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
            >
              <Paperclip className="w-3 h-3" />
              <span className="max-w-[140px] truncate">{att.name}</span>
              <button
                type="button"
                onClick={() =>
                  setPendingAttachments((prev) => prev.filter((x) => x.id !== att.id))
                }
                className="text-rose-500 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Composer */}
      <form onSubmit={handleSend} className="flex items-center gap-2">
        <button
          type="button"
          disabled={!canSendChat}
          onClick={() => fileInputRef.current?.click()}
          className="p-2.5 rounded-xl border cursor-pointer disabled:opacity-45"
          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          title={L('Adjuntar PNG, HTML, JSON o ZIP', 'Attach PNG, HTML, JSON, or ZIP', '上传 PNG/HTML/JSON/ZIP')}
        >
          <Paperclip className="w-4 h-4" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".png,.jpg,.jpeg,.webp,.gif,.html,.htm,.json,.zip,image/*"
          className="hidden"
          onChange={(e) => {
            void handleAttachFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          type="text"
          disabled={!canSendChat}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            canSendChat
              ? L('Escribe al equipo o adjunta archivos...', 'Message team or attach files...', '给团队发送消息或附件...')
              : L('Rol Solo Ver: solicita permiso al administrador para escribir.', 'Viewer role: ask admin for chat permission.', '仅查看角色：请联系管理员授权发言。')
          }
          className="flex-1 px-3.5 py-2.5 rounded-xl text-sm border"
          style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
        />
        <button
          type="submit"
          disabled={!canSendChat || (!draft.trim() && pendingAttachments.length === 0)}
          className="px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">{L('Enviar', 'Send', '发送')}</span>
        </button>
      </form>
    </div>
  );
};

// =========================================================================
// Floating Over-Everything Team Video Call + Live Chat Overlay
// =========================================================================

function translateCallText(lang: LangCode, es: string, en: string, zh: string): string {
  return lang === 'zh' ? zh : lang === 'en' ? en : es;
}

interface FloatingVideoCallOverlayProps {
  visible: boolean;
  cloudEnabled?: boolean;
  lang: LangCode;
  roomId: string;
  callId?: string;
  userUid: string;
  userName: string;
  userEmail?: string;
  activeRole?: RoleType;
  canSendChat?: boolean;
  messages: TeamChatMessage[];
  onSendMessage: (msg: TeamChatMessage) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const FloatingVideoCallOverlay: React.FC<FloatingVideoCallOverlayProps> = ({
  visible,
  cloudEnabled = false,
  lang,
  roomId,
  callId = 'default',
  userUid,
  userName,
  userEmail,
  activeRole = 'viewer',
  canSendChat,
  messages,
  onSendMessage,
  onClose,
  onNotify,
  onHaptic,
}) => {
  const L = React.useCallback(
    (es: string, en: string, zh: string) => translateCallText(lang, es, en, zh),
    [lang]
  );

  const [minimized, setMinimized] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [quickMsg, setQuickMsg] = useState('');
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [floatingBlobs, setFloatingBlobs] = useState<Record<string, string>>({});

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const videoSenderRef = useRef<RTCRtpSender | null>(null);
  const hungUpManuallyRef = useRef(false);

  // Latest prop/state refs so WebRTC lifecycle effect never restarts on UI state or callback identity changes
  const langRef = useRef<LangCode>(lang);
  langRef.current = lang;
  const userNameRef = useRef(userName);
  userNameRef.current = userName;
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const micOnRef = useRef(micOn);
  micOnRef.current = micOn;
  const camOnRef = useRef(camOn);
  camOnRef.current = camOn;

  const canWriteInFloatingChat = Boolean((canSendChat ?? activeRole !== 'viewer') && activeRole !== 'viewer');

  const stopScreenShare = React.useCallback(async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((tr) => {
        tr.onended = null;
        tr.stop();
      });
      screenStreamRef.current = null;
    }

    const cameraTrack = cameraTrackRef.current;
    const pc = pcRef.current;
    const sender =
      pc?.getSenders().find((s) => s.track?.kind === 'video') ||
      videoSenderRef.current;

    if (sender && cameraTrack && cameraTrack.readyState === 'live') {
      try {
        await sender.replaceTrack(cameraTrack);
      } catch {
        // ignore if peer connection already closed
      }
    }

    if (cameraTrack) {
      cameraTrack.enabled = camOnRef.current;
    }

    if (localVideoRef.current && streamRef.current) {
      localVideoRef.current.srcObject = streamRef.current;
      localVideoRef.current.play().catch(() => {});
    }

    setScreenSharing(false);
  }, []);

  const handleToggleScreenShare = async () => {
    onHaptic();
    if (screenSharing) {
      await stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      onNotifyRef.current(
        translateCallText(
          langRef.current,
          'Compartir pantalla no está disponible en este navegador.',
          'Screen sharing is unavailable in this browser.',
          '当前浏览器不支持共享屏幕。'
        )
      );
      return;
    }
    try {
      const scr = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = scr.getVideoTracks()[0];
      if (!screenTrack) {
        scr.getTracks().forEach((t) => t.stop());
        return;
      }
      screenStreamRef.current = scr;
      const pc = pcRef.current;
      const sender =
        pc?.getSenders().find((s) => s.track?.kind === 'video') ||
        videoSenderRef.current;
      if (sender) {
        await sender.replaceTrack(screenTrack);
      }
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = scr;
        localVideoRef.current.play().catch(() => {});
      }
      screenTrack.onended = () => {
        void stopScreenShare();
      };
      setScreenSharing(true);
    } catch {
      // user canceled screen picker
    }
  };

  const cleanupCallMedia = React.useCallback((sendHangupSignal: boolean) => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((tr) => {
        tr.onended = null;
        tr.stop();
      });
      screenStreamRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    cameraTrackRef.current = null;
    videoSenderRef.current = null;
    remoteStreamRef.current = null;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (sendHangupSignal && cloudEnabled) {
      void sendRoomSignalCloud(
        roomId,
        generateId('hangup'),
        userUid,
        userNameRef.current,
        'hangup',
        { reason: 'user_hangup', callId }
      );
    }
    setRemoteConnected(false);
    setScreenSharing(false);
  }, [callId, cloudEnabled, roomId, userUid]);

  const handleHangup = () => {
    onHaptic();
    hungUpManuallyRef.current = true;
    cleanupCallMedia(true);
    onCloseRef.current();
  };

  useEffect(() => {
    if (!visible) return;
    let active = true;
    let initializedMedia = false;
    hungUpManuallyRef.current = false;

    const startCall = async () => {
      try {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true,
          });
          if (!active) {
            stream.getTracks().forEach((tr) => tr.stop());
            return;
          }
          initializedMedia = true;
          stream.getAudioTracks().forEach((tr) => {
            tr.enabled = micOnRef.current;
          });
          stream.getVideoTracks().forEach((tr) => {
            tr.enabled = camOnRef.current;
          });
          streamRef.current = stream;
          cameraTrackRef.current = stream.getVideoTracks()[0] || null;

          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
            localVideoRef.current.play().catch(() => {});
          }

          if (typeof RTCPeerConnection !== 'undefined') {
            const pc = new RTCPeerConnection({
              iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
            });
            pcRef.current = pc;
            stream.getTracks().forEach((tr) => {
              const sender = pc.addTrack(tr, stream);
              if (tr.kind === 'video') {
                videoSenderRef.current = sender;
              }
            });

            pc.ontrack = (ev) => {
              const remoteStream =
                ev.streams[0] ||
                (() => {
                  const fallback = new MediaStream();
                  fallback.addTrack(ev.track);
                  return fallback;
                })();
              remoteStreamRef.current = remoteStream;
              if (remoteVideoRef.current) {
                remoteVideoRef.current.srcObject = remoteStream;
                remoteVideoRef.current.play().catch(() => {});
              }
              setRemoteConnected(true);
            };

            pc.onconnectionstatechange = () => {
              if (
                pc.connectionState === 'disconnected' ||
                pc.connectionState === 'failed' ||
                pc.connectionState === 'closed'
              ) {
                if (remoteVideoRef.current) {
                  remoteVideoRef.current.srcObject = null;
                }
                remoteStreamRef.current = null;
                setRemoteConnected(false);
              }
            };

            pc.onicecandidate = (ev) => {
              if (ev.candidate && cloudEnabled) {
                void sendRoomSignalCloud(
                  roomId,
                  generateId('ice'),
                  userUid,
                  userNameRef.current,
                  'ice',
                  { candidate: ev.candidate.toJSON() }
                );
              }
            };

            if (cloudEnabled) {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              await sendRoomSignalCloud(
                roomId,
                generateId('offer'),
                userUid,
                userNameRef.current,
                'offer',
                {
                  sdp: offer.sdp,
                  type: offer.type,
                }
              );
            }
          }
        }
      } catch {
        onNotifyRef.current(
          translateCallText(
            langRef.current,
            'Cámara o micrófono sin permiso: modo audio/chat flotante activo.',
            'Camera/mic unavailable: floating chat mode remains active.',
            '未获取摄像头/麦克风权限，已保持悬浮聊天与音频模式。'
          )
        );
      }
    };

    void startCall();

    const unsubSignals = cloudEnabled
      ? subscribeRoomSignalsCloud(roomId, async (sig) => {
          if (sig.senderUid === userUid || !pcRef.current) return;
          const pc = pcRef.current;
          try {
            if (sig.kind === 'hangup') {
              if (remoteVideoRef.current) {
                remoteVideoRef.current.srcObject = null;
              }
              remoteStreamRef.current = null;
              setRemoteConnected(false);
              onNotifyRef.current(
                translateCallText(
                  langRef.current,
                  `${sig.senderName} finalizó la llamada.`,
                  `${sig.senderName} left the call.`,
                  `${sig.senderName} 已结束通话。`
                )
              );
              return;
            }
            if (sig.kind === 'offer' && sig.payload.sdp) {
              if (pc.signalingState !== 'stable') {
                await pc.setLocalDescription({ type: 'rollback' } as RTCSessionDescriptionInit).catch(() => undefined);
              }
              await pc.setRemoteDescription(
                new RTCSessionDescription({ type: 'offer', sdp: String(sig.payload.sdp) })
              );
              const ans = await pc.createAnswer();
              await pc.setLocalDescription(ans);
              if (cloudEnabled) {
                await sendRoomSignalCloud(
                  roomId,
                  generateId('ans'),
                  userUid,
                  userNameRef.current,
                  'answer',
                  {
                    sdp: ans.sdp,
                    type: ans.type,
                  }
                );
              }
            } else if (sig.kind === 'answer' && sig.payload.sdp) {
              if (pc.signalingState === 'have-local-offer') {
                await pc.setRemoteDescription(
                  new RTCSessionDescription({ type: 'answer', sdp: String(sig.payload.sdp) })
                );
              }
            } else if (sig.kind === 'ice' && sig.payload.candidate) {
              await pc.addIceCandidate(
                new RTCIceCandidate(sig.payload.candidate as RTCIceCandidateInit)
              );
            }
          } catch {
            // ignore stale WebRTC signals
          }
        })
      : () => {};

    return () => {
      active = false;
      unsubSignals();
      cleanupCallMedia(Boolean(cloudEnabled && !hungUpManuallyRef.current && initializedMedia));
    };
  }, [visible, roomId, callId, cloudEnabled, userUid, cleanupCallMedia]);

  const handleFloatingLoadAttachment = async (att: TeamChatAttachmentMeta) => {
    onHaptic();
    if (floatingBlobs[att.id]) return;
    const rec = await dbGetChatBlob(att.id);
    if (!rec) {
      onNotify(
        L(
          'Este archivo se guardó localmente en el dispositivo emisor o su caché fue limpiada.',
          'This file is cached on the sender device or its local cache was cleared.',
          '此文件仅缓存在发送端设备，或本地缓存已被清理。'
        )
      );
      return;
    }
    const url = URL.createObjectURL(rec.blob);
    setFloatingBlobs((prev) => ({ ...prev, [att.id]: url }));
  };

  if (!visible) return null;

  return (
    <>
      {minimized && (
        <div
          data-testid="floating-videocall-minimized"
          className="fixed bottom-24 right-4 z-[92] vico-glass-strong rounded-full px-4 py-2.5 flex items-center gap-3 shadow-2xl border"
          style={{ borderColor: 'var(--vico-border-strong)' }}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-bold">{L('Audio Team Activo', 'Team Audio Live', '团队语音进行中')}</span>
          <button
            type="button"
            onClick={() => {
              onHaptic();
              const next = !micOn;
              setMicOn(next);
              streamRef.current?.getAudioTracks().forEach((t) => {
                t.enabled = next;
              });
            }}
            aria-label={micOn ? L('Silenciar micrófono', 'Mute microphone', '静音麦克风') : L('Activar micrófono', 'Unmute microphone', '开启麦克风')}
            className="p-1.5 rounded-full bg-white/10 cursor-pointer"
          >
            {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5 text-rose-500" />}
          </button>
          <button
            type="button"
            onClick={() => setMinimized(false)}
            aria-label={L('Expandir video y chat', 'Expand video & chat', '展开视频与聊天')}
            className="p-1.5 rounded-full bg-sky-500 text-white cursor-pointer"
            title={L('Expandir video y chat', 'Expand video & chat', '展开视频与聊天')}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleHangup}
            aria-label={L('Colgar llamada', 'End call', '挂断通话')}
            className="p-1.5 rounded-full bg-rose-600 text-white cursor-pointer"
            title={L('Colgar', 'End call', '挂断')}
          >
            <PhoneOff className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Keep video stage mounted in DOM across minimize/expand so streams never unmount */}
      <div
        data-testid="floating-videocall-overlay"
        className={
          minimized
            ? 'hidden'
            : fullscreen
            ? 'fixed inset-0 z-[94] vico-glass-strong p-4 flex flex-col gap-3'
            : 'fixed bottom-20 right-4 z-[92] w-[calc(100vw-2rem)] sm:w-[440px] max-h-[82vh] rounded-2xl vico-glass-strong p-4 shadow-2xl border flex flex-col gap-3'
        }
        style={{ borderColor: 'var(--vico-border-strong)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-display font-bold text-sm">
              Team Video & Chat · <span className="font-mono-code text-xs text-sky-500">{roomId}</span>
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMinimized(true)}
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--vico-border)' }}
              aria-label={L('Minimizar a solo audio', 'Minimize to audio pill', '最小化为语音浮条')}
              title={L('Minimizar a solo audio para ver la app', 'Minimize to audio pill', '最小化为语音浮条')}
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setFullscreen((v) => !v)}
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--vico-border)' }}
              aria-label={L('Alternar pantalla completa', 'Toggle fullscreen', '切换全屏')}
              title={L('Pantalla completa', 'Fullscreen', '全屏')}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleHangup}
              data-testid="close-videocall-btn"
              aria-label={L('Cerrar videollamada', 'End video call', '关闭视频通话')}
              className="p-1.5 rounded-lg bg-rose-600 text-white cursor-pointer"
              title={L('Finalizar llamada', 'End call', '结束通话')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Video Stage (remote video remains mounted in DOM from start, hidden until connected) */}
        <div className={`grid ${remoteConnected ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
          <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-video border" style={{ borderColor: 'var(--vico-border)' }}>
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              data-testid="local-call-video"
              className="w-full h-full object-cover"
            />
            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/65 text-white text-[10px] font-semibold">
              {userName} ({L('Tú', 'You', '你')})
              {screenSharing ? ` · ${L('Pantalla', 'Screen', '共享屏幕')}` : ''}
            </span>
          </div>
          <div
            data-testid="remote-video-container"
            className={
              remoteConnected
                ? 'relative rounded-xl overflow-hidden bg-slate-950 aspect-video border'
                : 'hidden'
            }
            style={{ borderColor: 'var(--vico-border)' }}
          >
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              data-testid="remote-call-video"
              className="w-full h-full object-cover"
            />
            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/65 text-white text-[10px] font-semibold">
              {L('Remoto', 'Remote', '远程')}
            </span>
          </div>
        </div>

        {/* Media Controls + Google Meet bridge */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = !micOn;
                setMicOn(next);
                streamRef.current?.getAudioTracks().forEach((tr) => {
                  tr.enabled = next;
                });
              }}
              aria-label={micOn ? L('Silenciar micrófono', 'Mute mic', '静音') : L('Activar micrófono', 'Unmute mic', '取消静音')}
              className={`p-2 rounded-xl border cursor-pointer ${!micOn ? 'bg-rose-600 text-white border-transparent' : ''}`}
              style={micOn ? { borderColor: 'var(--vico-border)' } : undefined}
            >
              {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !camOn;
                setCamOn(next);
                streamRef.current?.getVideoTracks().forEach((tr) => {
                  tr.enabled = next;
                });
                if (cameraTrackRef.current) {
                  cameraTrackRef.current.enabled = next;
                }
              }}
              aria-label={camOn ? L('Apagar cámara', 'Turn off camera', '关闭摄像头') : L('Encender cámara', 'Turn on camera', '开启摄像头')}
              className={`p-2 rounded-xl border cursor-pointer ${!camOn ? 'bg-rose-600 text-white border-transparent' : ''}`}
              style={camOn ? { borderColor: 'var(--vico-border)' } : undefined}
            >
              {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleToggleScreenShare()}
              data-testid="floating-screenshare-btn"
              aria-pressed={screenSharing}
              aria-label={screenSharing ? L('Dejar de compartir pantalla', 'Stop screen share', '停止共享屏幕') : L('Compartir pantalla', 'Share screen', '共享屏幕')}
              className={`p-2 rounded-xl border cursor-pointer ${screenSharing ? 'bg-sky-600 text-white border-transparent' : ''}`}
              style={!screenSharing ? { borderColor: 'var(--vico-border)' } : undefined}
              title={screenSharing ? L('Dejar de compartir pantalla', 'Stop screen share', '停止共享屏幕') : L('Compartir pantalla', 'Share screen', '共享屏幕')}
            >
              <Monitor className="w-4 h-4" />
            </button>
          </div>

          <a
            href="https://meet.google.com/new"
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border hover:opacity-85"
            style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
          >
            Google Meet ↗
          </a>
        </div>

        {/* Live Overlay Chat Drawer */}
        <div
          data-testid="floating-chat-drawer"
          className="flex-1 min-h-[120px] max-h-[210px] overflow-y-auto rounded-xl border p-2.5 space-y-2"
          style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
        >
          {messages.slice(-15).map((m) => (
            <div key={m.id} className="text-xs space-y-1">
              <div>
                <span className="font-bold text-sky-500">{m.senderName}</span>
                <span className="ml-1 px-1 py-0.2 rounded bg-sky-500/10 text-[9px] uppercase opacity-75">
                  {m.senderRole}
                </span>
                <span className="font-bold text-sky-500">: </span>
                {m.text && <span>{m.text}</span>}
              </div>

              {m.attachments && m.attachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pl-1">
                  {m.attachments.map((att) => {
                    const blobUrl = floatingBlobs[att.id];
                    const previewHref = blobUrl || (att.inlinePreview?.startsWith('data:') ? att.inlinePreview : undefined);
                    return (
                      <div
                        key={att.id}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px]"
                        style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-strong)' }}
                      >
                        {att.kind === 'image' ? (
                          <ImageIcon className="w-3 h-3 text-emerald-500 shrink-0" />
                        ) : att.kind === 'code' ? (
                          <FileCode2 className="w-3 h-3 text-violet-500 shrink-0" />
                        ) : (
                          <Paperclip className="w-3 h-3 text-sky-500 shrink-0" />
                        )}
                        <span className="max-w-[130px] truncate font-medium">{att.name}</span>
                        <span className="font-mono-code text-[9px] opacity-65">
                          {formatBytes(att.size)}
                        </span>
                        {previewHref ? (
                          <a
                            href={previewHref}
                            download={att.name}
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-500 hover:underline"
                          >
                            <Download className="w-3 h-3" />
                            <span>{L('Guardar', 'Save', '保存')}</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleFloatingLoadAttachment(att)}
                            className="text-[10px] font-bold text-sky-500 hover:underline cursor-pointer"
                          >
                            {L('Cargar', 'Load', '加载')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!canWriteInFloatingChat || !quickMsg.trim()) return;
            const now = Date.now();
            onSendMessage({
              id: generateId('tmsg'),
              roomId,
              senderUid: userUid,
              senderName: userName,
              senderEmail: userEmail,
              senderRole: activeRole,
              text: quickMsg.trim(),
              createdAt: now,
              updatedAt: now,
            });
            setQuickMsg('');
          }}
          className="flex gap-1.5"
        >
          <input
            type="text"
            disabled={!canWriteInFloatingChat}
            value={quickMsg}
            onChange={(e) => setQuickMsg(e.target.value)}
            data-testid="floating-chat-input"
            placeholder={
              canWriteInFloatingChat
                ? L('Mensaje rápido en llamada...', 'Quick message in call...', '通话中快捷消息...')
                : L('Rol Solo Ver: no puedes enviar mensajes.', 'Viewer role: chat disabled.', '仅查看角色：无法发送消息。')
            }
            className="flex-1 px-3 py-2 rounded-xl text-xs border disabled:opacity-55"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          />
          <button
            type="submit"
            disabled={!canWriteInFloatingChat || !quickMsg.trim()}
            data-testid="floating-chat-send-btn"
            aria-label={L('Enviar mensaje', 'Send message', '发送消息')}
            className="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-45"
            style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </>
  );
};
