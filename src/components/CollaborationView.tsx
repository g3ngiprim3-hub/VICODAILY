import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Mail,
  MessageCircle,
  Monitor,
  MonitorOff,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { Collaborator, LangCode, RoleType } from '../types';
import type { Translations } from '../data/i18n';
import { generateId } from '../utils/core';

interface BoardCard {
  id: string;
  author: string;
  text: string;
  time: string;
}

interface CollaborationViewProps {
  t: Translations;
  lang: LangCode;
  sessionId: string;
  activeRole: RoleType;
  collaborators: Collaborator[];
  canEdit: boolean;
  onChangeSessionId: (next: string) => void;
  onChangeActiveRole: (role: RoleType) => void;
  onSaveCollaborator: (col: Collaborator) => void;
  onDeleteCollaborator: (id: string) => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const CollaborationView: React.FC<CollaborationViewProps> = ({
  t,
  lang,
  sessionId,
  activeRole,
  collaborators,
  canEdit,
  onChangeSessionId,
  onChangeActiveRole,
  onSaveCollaborator,
  onDeleteCollaborator,
  onNotify,
  onHaptic,
}) => {
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<RoleType>('editor');

  const [sharingScreen, setSharingScreen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [boardText, setBoardText] = useState('');
  const [boardCards, setBoardCards] = useState<BoardCard[]>([
    {
      id: 'bc_1',
      author: 'Elena Morales (Editor)',
      text:
        lang === 'zh'
          ? '审查本周日历并置顶审计笔记。'
          : lang === 'en'
          ? 'Review this week’s schedule and pin the audit note.'
          : 'Revisar calendario de esta semana y fijar nota de auditoría.',
      time: '09:14',
    },
  ]);

  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(`vico-daily-collab-${sessionId}`);
    channelRef.current = ch;
    ch.onmessage = (ev) => {
      if (ev.data?.type === 'BOARD_ADD' && ev.data.card) {
        setBoardCards((prev) =>
          prev.some((c) => c.id === ev.data.card.id) ? prev : [ev.data.card, ...prev]
        );
      }
      if (ev.data?.type === 'BOARD_REMOVE' && ev.data.id) {
        setBoardCards((prev) => prev.filter((c) => c.id !== ev.data.id));
      }
    };
    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, [sessionId]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?autostart=1&section=collab&room=${encodeURIComponent(sessionId)}`
      : `https://vico.daily/?room=${sessionId}`;

  const inviteMsg =
    lang === 'zh'
      ? `加入我的 VICO DAILY 私密协作会话 (${sessionId}): ${shareUrl}`
      : lang === 'en'
      ? `Join my private VICO DAILY live session (${sessionId}): ${shareUrl}`
      : `Únete a mi sesión privada en vivo de VICO DAILY (${sessionId}): ${shareUrl}`;

  const handleCopy = async () => {
    onHaptic();
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify(shareUrl);
    }
  };

  const regenerateRoom = () => {
    onHaptic();
    const code = Math.floor(1000 + Math.random() * 9000);
    onChangeSessionId(`VICO-ROOM-${code}`);
  };

  const toggleScreenShare = async () => {
    onHaptic();
    if (sharingScreen) {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setSharingScreen(false);
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      onNotify(
        lang === 'zh'
          ? '当前浏览器不支持屏幕共享，请使用右侧实时白板。'
          : lang === 'en'
          ? 'Screen capture is unavailable here. Use the live shared board.'
          : 'Tu navegador no permite getDisplayMedia aquí. Usa la pizarra interactiva en vivo.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      streamRef.current = stream;
      setSharingScreen(true);
      stream.getVideoTracks()[0].onended = () => {
        setSharingScreen(false);
      };
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
      }, 60);
    } catch {
      onNotify(
        lang === 'zh'
          ? '屏幕共享已取消或不可用。'
          : lang === 'en'
          ? 'Screen share canceled or unavailable.'
          : 'Captura de pantalla cancelada o no disponible.'
      );
    }
  };

  const handleAddBoardCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!boardText.trim() || !canEdit) return;
    onHaptic();
    const selfName = lang === 'zh' ? '你' : lang === 'en' ? 'You' : 'Tú';
    const card: BoardCard = {
      id: generateId('bc'),
      author: `${selfName} (${roleLabel(activeRole)})`,
      text: boardText.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setBoardCards((prev) => [card, ...prev]);
    channelRef.current?.postMessage({ type: 'BOARD_ADD', card });
    setBoardText('');
  };

  const handleRemoveBoardCard = (id: string) => {
    if (!canEdit) return;
    setBoardCards((prev) => prev.filter((c) => c.id !== id));
    channelRef.current?.postMessage({ type: 'BOARD_REMOVE', id });
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    onHaptic();
    const palette = ['#0284c7', '#4f46e5', '#059669', '#d97706', '#e11d48'];
    onSaveCollaborator({
      id: generateId('col'),
      name: name.trim(),
      email: email.trim(),
      role,
      status: 'invited',
      joinedAt: Date.now(),
      color: palette[collaborators.length % palette.length],
    });
    setName('');
    setEmail('');
  };

  const roleLabel = (r: RoleType) => {
    if (r === 'viewer') return t.collab.roleViewer;
    if (r === 'editor') return t.collab.roleEditor;
    return t.collab.roleAdmin;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
          {t.collab.title}
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--vico-text-muted)' }}>
          {t.collab.subtitle}
        </p>
      </div>

      {/* Invite Session Card */}
      <section className="vico-glass rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-semibold" style={{ color: 'var(--vico-text-muted)' }}>
            {t.collab.sessionLinkLabel} · <strong className="font-mono-code">{sessionId}</strong>
          </span>
          <button
            type="button"
            onClick={regenerateRoom}
            className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer"
            style={{ color: 'var(--vico-accent)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.collab.newSession}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            readOnly
            value={shareUrl}
            aria-label={t.collab.sessionLinkLabel}
            className="flex-1 min-w-[220px] px-3.5 py-2.5 rounded-xl text-xs font-mono-code border"
            style={{
              background: 'var(--vico-surface-subtle)',
              borderColor: 'var(--vico-border)',
              color: 'var(--vico-text)',
            }}
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
            style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? t.sandbox.copied : t.collab.copyLink}</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <a
            href={`mailto:?subject=${encodeURIComponent(`VICO DAILY Invite — ${sessionId}`)}&body=${encodeURIComponent(inviteMsg)}`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border hover:opacity-85"
            style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
          >
            <Mail className="w-4 h-4 text-sky-500" />
            <span>{t.collab.inviteEmail}</span>
          </a>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(inviteMsg)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-500"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t.collab.inviteWhatsApp}</span>
          </a>
          <span className="text-xs opacity-70">{t.collab.broadcastHint}</span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* RBAC Role Switcher & Members */}
        <section className="lg:col-span-6 vico-glass rounded-2xl p-5 space-y-4">
          <h2 className="font-display font-bold text-lg flex items-center gap-2">
            <Shield className="w-4 h-4 text-sky-500" />
            <span>{t.collab.rbacTitle}</span>
          </h2>

          {/* Interactive Role Simulator for instant RBAC testing */}
          <div className="space-y-2">
            <p className="text-xs font-semibold" style={{ color: 'var(--vico-text-muted)' }}>
              {t.collab.activeRoleLabel}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  ['viewer', t.collab.roleViewer, t.collab.roleViewerDesc],
                  ['editor', t.collab.roleEditor, t.collab.roleEditorDesc],
                  ['guest_admin', t.collab.roleAdmin, t.collab.roleAdminDesc],
                ] as const
              ).map(([rid, label, desc]) => {
                const active = activeRole === rid;
                return (
                  <button
                    key={rid}
                    type="button"
                    onClick={() => {
                      onHaptic();
                      onChangeActiveRole(rid);
                    }}
                    aria-pressed={active}
                    className="p-3 rounded-xl border text-left transition-all cursor-pointer"
                    style={
                      active
                        ? {
                            background: 'var(--vico-accent-soft)',
                            borderColor: 'var(--vico-accent)',
                          }
                        : {
                            background: 'var(--vico-surface-subtle)',
                            borderColor: 'var(--vico-border)',
                          }
                    }
                  >
                    <p className="text-xs font-bold">{label}</p>
                    <p className="text-[10px] mt-1 leading-snug opacity-75">{desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Collaborators List */}
          <div className="divide-y" style={{ borderColor: 'var(--vico-border)' }}>
            {collaborators.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-8 h-8 rounded-full text-xs font-bold text-white flex items-center justify-center shrink-0"
                    style={{ background: c.color }}
                    aria-hidden="true"
                  >
                    {c.name[0]?.toUpperCase() || 'U'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{c.name}</p>
                    <p className="text-[11px] opacity-65 truncate">
                      {c.email} · {c.status}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <select
                    value={c.role}
                    disabled={activeRole !== 'guest_admin'}
                    onChange={(e) => {
                      onHaptic();
                      onSaveCollaborator({ ...c, role: e.target.value as RoleType });
                    }}
                    aria-label={`Role for ${c.name}`}
                    className="px-2 py-1 rounded-lg text-xs border"
                    style={{
                      background: 'var(--vico-surface-subtle)',
                      borderColor: 'var(--vico-border)',
                    }}
                  >
                    <option value="viewer">{t.collab.roleViewer}</option>
                    <option value="editor">{t.collab.roleEditor}</option>
                    <option value="guest_admin">{t.collab.roleAdmin}</option>
                  </select>
                  {activeRole === 'guest_admin' && c.id !== 'col_1' && (
                    <button
                      type="button"
                      onClick={() => onDeleteCollaborator(c.id)}
                      aria-label={`${t.delete} ${c.name}`}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {activeRole === 'guest_admin' && (
            <form onSubmit={handleAddMember} className="pt-3 border-t grid grid-cols-1 sm:grid-cols-3 gap-2" style={{ borderColor: 'var(--vico-border)' }}>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.collab.memberNamePlaceholder}
                className="px-3 py-2 rounded-xl text-xs border"
                style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.collab.memberEmailPlaceholder}
                className="px-3 py-2 rounded-xl text-xs border"
                style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
              />
              <div className="flex gap-1.5">
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as RoleType)}
                  aria-label="New member role"
                  className="px-2 py-2 rounded-xl text-xs border flex-1"
                  style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                >
                  <option value="viewer">{t.collab.roleViewer}</option>
                  <option value="editor">{t.collab.roleEditor}</option>
                  <option value="guest_admin">{t.collab.roleAdmin}</option>
                </select>
                <button
                  type="submit"
                  aria-label={t.collab.addMember}
                  className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                >
                  <UserPlus className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Interactive Screen Share + Live BroadcastChannel Board */}
        <section className="lg:col-span-6 vico-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="font-display font-bold text-lg">{t.collab.screenShareTitle}</h2>
            <button
              type="button"
              onClick={toggleScreenShare}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                sharingScreen ? 'bg-rose-600 text-white' : ''
              }`}
              style={
                sharingScreen
                  ? undefined
                  : { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              }
            >
              {sharingScreen ? <MonitorOff className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
              <span>{sharingScreen ? t.collab.stopScreenShare : t.collab.startScreenShare}</span>
            </button>
          </div>

          {sharingScreen && (
            <div className="rounded-xl overflow-hidden border bg-black aspect-video" style={{ borderColor: 'var(--vico-border)' }}>
              <video ref={videoRef} muted playsInline className="w-full h-full object-contain" />
            </div>
          )}

          <div className="space-y-3 pt-1">
            <p className="text-xs font-semibold" style={{ color: 'var(--vico-text-muted)' }}>
              {t.collab.interactiveBoardTitle} · BroadcastChannel P2P
            </p>
            <form onSubmit={handleAddBoardCard} className="flex gap-2">
              <input
                type="text"
                disabled={!canEdit}
                value={boardText}
                onChange={(e) => setBoardText(e.target.value)}
                placeholder={t.collab.addStickyBoard}
                className="flex-1 px-3 py-2 rounded-xl text-sm border"
                style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
              />
              <button
                type="submit"
                disabled={!canEdit || !boardText.trim()}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45"
                style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {boardCards.map((card) => (
                <div
                  key={card.id}
                  className="p-3 rounded-xl border flex items-start justify-between gap-3"
                  style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                >
                  <div>
                    <p className="text-[11px] font-semibold opacity-70">
                      {card.author} · <span className="font-mono-code tabular-nums">{card.time}</span>
                    </p>
                    <p className="text-sm mt-0.5">{card.text}</p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleRemoveBoardCard(card.id)}
                      aria-label={t.delete}
                      className="p-1 text-rose-500 hover:bg-rose-500/15 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
