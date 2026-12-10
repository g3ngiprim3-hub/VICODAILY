import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  Lock,
  Mail,
  MessageCircle,
  Monitor,
  MonitorOff,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AuthSession,
  CollabRoom,
  Collaborator,
  LangCode,
  RoleType,
  RoomLiveScreenState,
  SavedContact,
} from '../types';
import type { Translations } from '../data/i18n';
import { generateId } from '../utils/core';
import {
  generateSecureInviteCode,
  generateSecureRoomId,
  verifyRoomInviteCode,
} from '../utils/collabSecurity';
import { signInWithGooglePopup } from '../utils/firebase';

interface BoardCard {
  id: string;
  author: string;
  text: string;
  time: string;
}

interface CollaborationViewProps {
  t: Translations;
  lang: LangCode;
  auth: AuthSession;
  airGap: boolean;
  sessionId: string;
  activeRole: RoleType;
  collaborators: Collaborator[];
  rooms: CollabRoom[];
  savedContacts: SavedContact[];
  liveState: RoomLiveScreenState | null;
  joinedViaLink: boolean;
  canEdit: boolean;
  onChangeSessionId: (next: string) => void;
  onChangeActiveRole: (role: RoleType) => void;
  onSaveRoom: (room: CollabRoom) => void;
  onDeleteRoom: (roomId: string) => void;
  onSaveCollaborator: (col: Collaborator) => void;
  onDeleteCollaborator: (id: string) => void;
  onSaveContact: (contact: SavedContact) => void;
  onDeleteContact: (id: string) => void;
  onPublishBoardCards: (cards: BoardCard[]) => void;
  onUpgradeToGoogle: (session: AuthSession) => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const CollaborationView: React.FC<CollaborationViewProps> = ({
  t,
  lang,
  auth,
  airGap,
  sessionId,
  activeRole,
  collaborators,
  rooms,
  savedContacts,
  liveState,
  joinedViaLink,
  canEdit,
  onChangeSessionId,
  onChangeActiveRole,
  onSaveRoom,
  onDeleteRoom,
  onSaveCollaborator,
  onDeleteCollaborator,
  onSaveContact,
  onDeleteContact,
  onPublishBoardCards,
  onUpgradeToGoogle,
  onNotify,
  onHaptic,
}) => {
  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const [copied, setCopied] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [inviteChannel, setInviteChannel] = useState<'email' | 'whatsapp'>('email');
  const [role, setRole] = useState<RoleType>('viewer');

  // Room Create / Edit modal state
  const [showRoomForm, setShowRoomForm] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [roomName, setRoomName] = useState('');
  const [roomTopic, setRoomTopic] = useState('');
  const [roomMaxParticipants, setRoomMaxParticipants] = useState(8);
  const [roomRequireLogin, setRoomRequireLogin] = useState(true);
  const [roomAccessPin, setRoomAccessPin] = useState('');

  const [waCodeInput, setWaCodeInput] = useState('');
  const [waVerified, setWaVerified] = useState(false);

  const [sharingScreen, setSharingScreen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [boardText, setBoardText] = useState('');
  const [localCards, setLocalCards] = useState<BoardCard[]>([
    {
      id: 'bc_1',
      author: 'Elena Morales (Editor)',
      text: L(
        'Revisar calendario de esta semana y fijar nota de auditoría.',
        'Review this week’s schedule and pin the audit note.',
        '审查本周日历并置顶审计笔记。'
      ),
      time: '09:14',
    },
  ]);

  const channelRef = useRef<BroadcastChannel | null>(null);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === sessionId),
    [rooms, sessionId]
  );

  const isRoomOwner = useMemo(() => {
    if (!activeRoom) return activeRole === 'guest_admin';
    if (auth.mode === 'google' && auth.uid && activeRoom.ownerUid === auth.uid) return true;
    return activeRole === 'guest_admin' && !joinedViaLink;
  }, [activeRoom, activeRole, auth.mode, auth.uid, joinedViaLink]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(`vico-daily-collab-${sessionId}`);
    channelRef.current = ch;
    ch.onmessage = (ev) => {
      if (ev.data?.type === 'BOARD_ADD' && ev.data.card) {
        setLocalCards((prev) =>
          prev.some((c) => c.id === ev.data.card.id) ? prev : [ev.data.card, ...prev]
        );
      }
      if (ev.data?.type === 'BOARD_REMOVE' && ev.data.id) {
        setLocalCards((prev) => prev.filter((c) => c.id !== ev.data.id));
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

  const boardCards =
    !isRoomOwner && liveState?.boardCards && liveState.boardCards.length > 0
      ? liveState.boardCards
      : localCards;

  // Preserve full path (e.g., /VICODAILY/) so GitHub Pages room invite links resolve cleanly!
  const baseAppPath =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://g3ngiprim3-hub.github.io/VICODAILY/';

  const shareUrl = `${baseAppPath}?autostart=1&section=collab&room=${encodeURIComponent(sessionId)}`;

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

  const openCreateRoom = () => {
    onHaptic();
    setEditingRoomId(null);
    setRoomName(L('Sala de Trabajo', 'Team Workspace', '协作工作室'));
    setRoomTopic(L('Sincronización en vivo', 'Live collaboration', '实时同步与讨论'));
    setRoomMaxParticipants(8);
    setRoomRequireLogin(true);
    setRoomAccessPin('');
    setShowRoomForm(true);
  };

  const openEditRoom = (r: CollabRoom) => {
    onHaptic();
    setEditingRoomId(r.id);
    setRoomName(r.name);
    setRoomTopic(r.topic || '');
    setRoomMaxParticipants(r.maxParticipants);
    setRoomRequireLogin(r.requireLogin);
    setRoomAccessPin(r.accessPin || '');
    setShowRoomForm(true);
  };

  const handleSubmitRoom = (e: React.FormEvent) => {
    e.preventDefault();
    onHaptic();
    const id = editingRoomId || generateSecureRoomId();
    const now = Date.now();
    const cleanedPin = roomAccessPin.trim().slice(0, 32);
    const nextRoom: CollabRoom = {
      id,
      name: roomName.trim() || id,
      topic: roomTopic.trim(),
      ownerUid: auth.uid || 'local_host',
      ownerEmail: auth.email || 'host@vico.local',
      ownerName: auth.displayName || 'Anfitrión',
      maxParticipants: Math.max(2, Math.min(50, Number(roomMaxParticipants) || 8)),
      requireLogin: roomRequireLogin,
      defaultRole: 'viewer',
      accessPin: cleanedPin || undefined,
      createdAt: activeRoom?.createdAt || now,
      updatedAt: now,
    };
    onSaveRoom(nextRoom);
    onChangeSessionId(id);
    setShowRoomForm(false);
    onNotify(
      editingRoomId
        ? L(`Sala ${id} actualizada.`, `Room ${id} updated.`, `房间 ${id} 已更新。`)
        : L(`Sala ${id} creada (máx. ${nextRoom.maxParticipants} participantes).`, `Room ${id} created (max ${nextRoom.maxParticipants}).`, `房间 ${id} 已创建（限 ${nextRoom.maxParticipants} 人）。`)
    );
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
        L(
          'Tu navegador no permite getDisplayMedia aquí. Usa la pizarra interactiva en vivo.',
          'Screen capture is unavailable here. Use the live shared board.',
          '当前浏览器不支持屏幕共享，请使用右侧实时白板。'
        )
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
      stream.getVideoTracks()[0].onended = () => setSharingScreen(false);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
      }, 60);
    } catch {
      onNotify(L('Captura cancelada o no disponible.', 'Screen share canceled.', '屏幕共享已取消。'));
    }
  };

  const handleAddBoardCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!boardText.trim() || !canEdit) return;
    onHaptic();
    const selfName = auth.displayName || L('Tú', 'You', '你');
    const card: BoardCard = {
      id: generateId('bc'),
      author: `${selfName} (${roleLabel(activeRole)})`,
      text: boardText.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const next = [card, ...localCards];
    setLocalCards(next);
    channelRef.current?.postMessage({ type: 'BOARD_ADD', card });
    onPublishBoardCards(next);
    setBoardText('');
  };

  const handleRemoveBoardCard = (id: string) => {
    if (!canEdit) return;
    const next = localCards.filter((c) => c.id !== id);
    setLocalCards(next);
    channelRef.current?.postMessage({ type: 'BOARD_REMOVE', id });
    onPublishBoardCards(next);
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (inviteChannel === 'email' && !email.trim()) return;
    if (inviteChannel === 'whatsapp' && !phone.trim()) return;

    const maxCap = activeRoom?.maxParticipants ?? 10;
    if (collaborators.length >= maxCap) {
      onNotify(
        L(
          `Límite de sala alcanzado (${maxCap} participantes). Edita la sala si necesitas ampliar el límite.`,
          `Room capacity reached (${maxCap} participants). Edit room limit to add more.`,
          `房间人数已达上限 (${maxCap} 人)，请编辑房间扩容。`
        )
      );
      return;
    }

    onHaptic();
    const palette = ['#0284c7', '#4f46e5', '#059669', '#d97706', '#e11d48'];
    const verifyCode =
      inviteChannel === 'whatsapp'
        ? generateSecureInviteCode()
        : undefined;

    const member: Collaborator = {
      id: generateId('col'),
      name: name.trim(),
      email: inviteChannel === 'email' ? email.trim() : `${phone.replace(/\D/g, '')}@whatsapp.guest`,
      phone: inviteChannel === 'whatsapp' ? phone.trim() : undefined,
      channel: inviteChannel,
      role,
      status: 'invited',
      verifyCode,
      joinedAt: Date.now(),
      color: palette[collaborators.length % palette.length],
    };
    onSaveCollaborator(member);

    if (inviteChannel === 'whatsapp' && phone.trim()) {
      const cleanPhone = phone.replace(/[^0-9]/g, '');
      const waText = L(
        `Hola ${member.name}, entra a mi sala "${sessionId}" de VICO DAILY. Código de verificación: ${verifyCode} · Enlace: ${shareUrl}`,
        `Hi ${member.name}, join my VICO DAILY room "${sessionId}". Verification code: ${verifyCode} · Link: ${shareUrl}`,
        `你好 ${member.name}，欢迎加入我的 VICO DAILY 协作房间「${sessionId}」，验证码：${verifyCode} · 链接：${shareUrl}`
      );
      window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(waText)}`, '_blank', 'noopener,noreferrer');
    } else if (inviteChannel === 'email' && email.trim()) {
      const subject = encodeURIComponent(`VICO DAILY · Invitación a sala ${sessionId}`);
      const body = encodeURIComponent(inviteMsg);
      window.location.href = `mailto:${encodeURIComponent(email.trim())}?subject=${subject}&body=${body}`;
    }

    setName('');
    setEmail('');
    setPhone('');
  };

  const handleSaveAsContact = (c: Collaborator) => {
    onHaptic();
    onSaveContact({
      id: `ct_${(c.email || c.phone || c.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`,
      name: c.name,
      email: c.email.includes('@whatsapp.guest') ? undefined : c.email,
      phone: c.phone,
      preferredRole: c.role,
      channel: c.channel || 'email',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    onNotify(
      L(
        `Contacto "${c.name}" y su rol (${roleLabel(c.role)}) guardados.`,
        `Contact "${c.name}" and preferred role saved.`,
        `联系人「${c.name}」及默认权限已保存。`
      )
    );
  };

  const roleLabel = (r: RoleType) => {
    if (r === 'viewer') return t.collab.roleViewer;
    if (r === 'editor') return t.collab.roleEditor;
    return t.collab.roleAdmin;
  };

  const maxCap = activeRoom?.maxParticipants ?? 10;
  const requiresAuthGate =
    joinedViaLink && (activeRoom?.requireLogin ?? true) && auth.mode !== 'google' && !waVerified;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
            {t.collab.title}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--vico-text-muted)' }}>
            {t.collab.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateRoom}
          data-testid="create-room-btn"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer shadow-md"
          style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
        >
          <Plus className="w-4 h-4" />
          <span>{t.collab.newSession}</span>
        </button>
      </div>

      {/* Security Gate for Guests Entering via Invite Link */}
      {requiresAuthGate && (
        <section className="vico-glass-strong rounded-2xl p-5 border-2 border-amber-500/45 space-y-3">
          <div className="flex items-start gap-3">
            <Lock className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="font-display font-bold text-base">
                {L(
                  'Sala Protegida: Inicia sesión con Google para entrar (Solo Ver por defecto)',
                  'Protected Room: Sign in with Google to enter (Viewer mode by default)',
                  '受保护的协作房间：请使用 Google 登录进入（默认仅查看权限）'
                )}
              </h2>
              <p className="text-xs" style={{ color: 'var(--vico-text-muted)' }}>
                {L(
                  'Por seguridad, el administrador verificará tu correo de Google antes de darte permisos de edición. O introduce tu código de invitación de WhatsApp.',
                  'For security, the room admin verifies your Google email before granting edit access. Or enter your WhatsApp invite code.',
                  '为保障安全，管理员将核验你的 Google 邮箱后再分配编辑权限；或输入 WhatsApp 邀请验证码。'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={airGap}
              onClick={async () => {
                onHaptic();
                try {
                  const res = await signInWithGooglePopup();
                  if (res.status === 'signed_in') {
                    onUpgradeToGoogle(res.session);
                    onChangeActiveRole('viewer');
                  }
                } catch {
                  onNotify(L('No se pudo abrir Google Login.', 'Google sign-in failed.', '无法完成 Google 登录。'));
                }
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 text-white cursor-pointer"
            >
              {t.welcome.googleBtn}
            </button>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={waCodeInput}
                onChange={(e) => setWaCodeInput(e.target.value)}
                placeholder={L('Código WhatsApp (6 dígitos)', 'WhatsApp code', 'WhatsApp 验证码')}
                className="px-3 py-2 rounded-xl text-xs border font-mono-code"
                style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
              />
              <button
                type="button"
                data-testid="verify-wa-code-btn"
                onClick={() => {
                  const res = verifyRoomInviteCode({
                    inputCode: waCodeInput,
                    collaborators,
                    roomAccessPin: activeRoom?.accessPin,
                  });
                  if (res.valid) {
                    setWaVerified(true);
                    onChangeActiveRole('viewer');
                    onNotify(L('Código verificado · Entrando como Solo Ver.', 'Code verified · Joined as Viewer.', '验证码通过 · 已以仅查看身份加入。'));
                  } else {
                    onNotify(
                      L(
                        'Código inválido: debe coincidir exactamente con el código asignado a tu invitación o el PIN de la sala.',
                        'Invalid code: must match your assigned invite verification code or the room PIN.',
                        '验证码无效：必须与受邀验证码或房间 PIN 完全匹配。'
                      )
                    );
                  }
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--vico-border)' }}
              >
                {L('Verificar', 'Verify', '验证')}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Room Create / Edit Form */}
      {showRoomForm && (
        <form
          onSubmit={handleSubmitRoom}
          className="vico-glass-strong rounded-2xl p-5 border space-y-3 animate-blur-reveal"
          style={{ borderColor: 'var(--vico-border-strong)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-base">
              {editingRoomId
                ? L(`Editar Sala · ${editingRoomId}`, `Edit Room · ${editingRoomId}`, `编辑房间 · ${editingRoomId}`)
                : L('Configurar Nueva Sala Segura', 'Configure New Secure Room', '创建新协作房间')}
            </h2>
            <button
              type="button"
              onClick={() => setShowRoomForm(false)}
              className="text-xs font-semibold opacity-70 hover:opacity-100 cursor-pointer"
            >
              {t.cancel}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder={L('Nombre de la sala', 'Room name', '房间名称')}
              className="px-3 py-2 rounded-xl text-sm border"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            />
            <input
              type="text"
              value={roomTopic}
              onChange={(e) => setRoomTopic(e.target.value)}
              placeholder={L('Descripción / tema', 'Topic / agenda', '主题说明')}
              className="px-3 py-2 rounded-xl text-sm border"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            />
            <input
              type="text"
              maxLength={32}
              value={roomAccessPin}
              onChange={(e) => setRoomAccessPin(e.target.value)}
              placeholder={L('PIN acceso sala (opcional)', 'Optional room PIN', '房间访问 PIN（可选）')}
              className="px-3 py-2 rounded-xl text-sm border font-mono-code"
              style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
            />
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-semibold" style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}>
              <span>{L('Máx. participantes:', 'Max participants:', '最大人数：')}</span>
              <input
                type="number"
                min={2}
                max={50}
                value={roomMaxParticipants}
                onChange={(e) => setRoomMaxParticipants(Number(e.target.value))}
                className="w-14 px-2 py-0.5 rounded border text-center font-mono-code"
                style={{ background: 'var(--vico-surface-strong)', borderColor: 'var(--vico-border)' }}
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={roomRequireLogin}
                onChange={(e) => setRoomRequireLogin(e.target.checked)}
                className="accent-sky-500"
              />
              <span>
                {L(
                  'Exigir cuenta Google para entrar por enlace (máxima seguridad · entran como Solo Ver)',
                  'Require Google Login on invite links (recommended · guests enter as Viewer)',
                  '要求受邀者先登录 Google（强烈推荐安全模式 · 默认仅查看）'
                )}
              </span>
            </label>

            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
            >
              {editingRoomId ? t.save : L('Crear Sala', 'Create Room', '立即创建')}
            </button>
          </div>
        </form>
      )}

      {/* Active Rooms List + Invite Link Card */}
      <section className="vico-glass rounded-2xl p-5 space-y-4">
        {rooms.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {rooms.map((r) => {
              const active = r.id === sessionId;
              return (
                <div
                  key={r.id}
                  className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-xl border text-xs"
                  style={
                    active
                      ? { background: 'var(--vico-accent-soft)', borderColor: 'var(--vico-accent)' }
                      : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
                  }
                >
                  <button
                    type="button"
                    onClick={() => {
                      onHaptic();
                      onChangeSessionId(r.id);
                    }}
                    className="font-bold cursor-pointer"
                  >
                    {r.name} <span className="font-mono-code opacity-65">({r.maxParticipants})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditRoom(r)}
                    aria-label={`${t.edit} ${r.name}`}
                    className="p-1 rounded hover:bg-black/10 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onHaptic();
                      onDeleteRoom(r.id);
                    }}
                    aria-label={`${t.delete} ${r.name}`}
                    className="p-1 rounded text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-semibold" style={{ color: 'var(--vico-text-muted)' }}>
            {t.collab.sessionLinkLabel} · <strong className="font-mono-code">{sessionId}</strong> ·{' '}
            <span className="font-mono-code">
              {collaborators.length}/{maxCap} {L('participantes', 'participants', '成员')}
            </span>
          </span>
          <div className="flex items-center gap-3">
            {activeRoom && (
              <button
                type="button"
                onClick={() => openEditRoom(activeRoom)}
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{t.edit}</span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreateRoom}
              className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--vico-accent)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t.collab.newSession}</span>
            </button>
          </div>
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
            href={`https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(`VICO DAILY · Sala ${sessionId}`)}&body=${encodeURIComponent(inviteMsg)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border hover:opacity-85"
            style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
          >
            <Mail className="w-4 h-4 text-sky-500" />
            <span>{t.collab.inviteEmail} (Gmail)</span>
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
        {/* RBAC Role Switcher, Pending Guest Approval, & Saved Contacts */}
        <section className="lg:col-span-6 vico-glass rounded-2xl p-5 space-y-4">
          <h2 className="font-display font-bold text-lg flex items-center gap-2">
            <Shield className="w-4 h-4 text-sky-500" />
            <span>{t.collab.rbacTitle}</span>
          </h2>

          {/* Interactive Role Simulator */}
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
                    disabled={joinedViaLink && !isRoomOwner}
                    onClick={() => {
                      onHaptic();
                      onChangeActiveRole(rid);
                    }}
                    aria-pressed={active}
                    className="p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-60"
                    style={
                      active
                        ? { background: 'var(--vico-accent-soft)', borderColor: 'var(--vico-accent)' }
                        : { background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }
                    }
                  >
                    <p className="text-xs font-bold">{label}</p>
                    <p className="text-[10px] mt-1 leading-snug opacity-75">{desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Room Members + Accept / Role / Save Contact / Delete */}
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
                    <p className="text-[11px] opacity-70 truncate">
                      {c.phone ? `${c.phone} (WhatsApp)` : c.email} · <strong>{c.status}</strong>
                      {c.verifyCode ? ` · #${c.verifyCode}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {isRoomOwner && (c.status === 'pending' || c.status === 'invited') && (
                    <button
                      type="button"
                      onClick={() => {
                        onHaptic();
                        onSaveCollaborator({ ...c, status: 'online' });
                      }}
                      title={L('Aceptar participante', 'Accept member', '同意加入')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 text-white cursor-pointer"
                    >
                      <UserCheck className="w-3 h-3" />
                      <span>{L('Aceptar', 'Accept', '允许')}</span>
                    </button>
                  )}

                  <select
                    value={c.role}
                    disabled={!isRoomOwner}
                    onChange={(e) => {
                      onHaptic();
                      onSaveCollaborator({ ...c, role: e.target.value as RoleType });
                    }}
                    aria-label={`Role for ${c.name}`}
                    className="px-2 py-1 rounded-lg text-xs border"
                    style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                  >
                    <option value="viewer">{t.collab.roleViewer}</option>
                    <option value="editor">{t.collab.roleEditor}</option>
                    <option value="guest_admin">{t.collab.roleAdmin}</option>
                  </select>

                  {isRoomOwner && c.id !== 'col_1' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSaveAsContact(c)}
                        title={L('Guardar contacto y preferencia de rol', 'Save contact & role preference', '保存联系人与角色偏好')}
                        className="p-1.5 rounded-lg text-sky-500 hover:bg-sky-500/15 cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCollaborator(c.id)}
                        aria-label={`${t.delete} ${c.name}`}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Invite by Gmail or WhatsApp with Verification Code */}
          {isRoomOwner && (
            <form onSubmit={handleAddMember} className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--vico-border)' }}>
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span>{L('Invitar vía:', 'Invite via:', '邀请方式：')}</span>
                <button
                  type="button"
                  onClick={() => setInviteChannel('email')}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer ${inviteChannel === 'email' ? 'bg-sky-600 text-white border-transparent' : ''}`}
                  style={inviteChannel !== 'email' ? { borderColor: 'var(--vico-border)' } : undefined}
                >
                  Gmail / Email
                </button>
                <button
                  type="button"
                  onClick={() => setInviteChannel('whatsapp')}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer ${inviteChannel === 'whatsapp' ? 'bg-emerald-600 text-white border-transparent' : ''}`}
                  style={inviteChannel !== 'whatsapp' ? { borderColor: 'var(--vico-border)' } : undefined}
                >
                  WhatsApp (+Código)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.collab.memberNamePlaceholder}
                  className="px-3 py-2 rounded-xl text-xs border"
                  style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                />
                {inviteChannel === 'email' ? (
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.collab.memberEmailPlaceholder}
                    className="px-3 py-2 rounded-xl text-xs border"
                    style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                  />
                ) : (
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={L('+34 600 000 000', '+1 555 000 0000', '+86 138 0000 0000')}
                    className="px-3 py-2 rounded-xl text-xs border"
                    style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
                  />
                )}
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
              </div>
            </form>
          )}

          {/* Saved Contacts with Preferred Roles */}
          {savedContacts.length > 0 && (
            <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--vico-border)' }}>
              <p className="text-xs font-bold flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-sky-500" />
                <span>{L('Contactos Guardados y Preferencias', 'Saved Contacts & Preferred Roles', '已保存联系人及默认权限')}</span>
              </p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {savedContacts.map((ct) => (
                  <div
                    key={ct.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
                    style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                  >
                    <div className="min-w-0">
                      <span className="font-bold">{ct.name}</span>
                      <span className="opacity-65 ml-1.5">{ct.email || ct.phone}</span>
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-500 text-[10px] font-semibold">
                        {roleLabel(ct.preferredRole)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onHaptic();
                          onSaveCollaborator({
                            id: generateId('col'),
                            name: ct.name,
                            email: ct.email || `${(ct.phone || '').replace(/\D/g, '')}@whatsapp.guest`,
                            phone: ct.phone,
                            channel: ct.channel,
                            role: ct.preferredRole,
                            status: 'invited',
                            joinedAt: Date.now(),
                            color: '#0284c7',
                          });
                        }}
                        className="px-2 py-1 rounded-lg text-[10px] font-bold bg-sky-600 text-white cursor-pointer"
                      >
                        + {L('Sala', 'Add', '拉入')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteContact(ct.id)}
                        className="p-1 text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Interactive Screen Share + Live Admin Mirror Workspace */}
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

          {/* Live Admin Telemetry Mirror for Guests */}
          {liveState && (
            <div
              className="p-3 rounded-xl border text-xs flex items-center justify-between gap-2"
              style={{ background: 'var(--vico-accent-soft)', borderColor: 'var(--vico-border-strong)' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 text-sky-500 shrink-0" />
                <div className="truncate">
                  <span className="font-bold">{liveState.adminName}</span>{' '}
                  {L('en pantalla en vivo:', 'live on:', '当前正在浏览：')}{' '}
                  <strong className="uppercase">{liveState.activeSection}</strong> · {liveState.activeSummary}
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            </div>
          )}

          {sharingScreen && (
            <div className="rounded-xl overflow-hidden border bg-black aspect-video" style={{ borderColor: 'var(--vico-border)' }}>
              <video ref={videoRef} muted playsInline className="w-full h-full object-contain" />
            </div>
          )}

          <div className="space-y-3 pt-1">
            <p className="text-xs font-semibold" style={{ color: 'var(--vico-text-muted)' }}>
              {t.collab.interactiveBoardTitle} · BroadcastChannel P2P & Cloud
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
