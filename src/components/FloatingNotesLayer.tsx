import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  PictureInPicture2,
  Plus,
  Smartphone,
  Unlock,
  X,
} from 'lucide-react';
import type { LangCode, NoteColorId, NoteItem, ThemeId } from '../types';
import type { Translations } from '../data/i18n';
import { NOTE_COLORS } from './NotesView';
import { getFirstTwoWords } from '../utils/core';

declare global {
  interface Window {
    documentPictureInPicture?: {
      requestWindow: (opts?: { width?: number; height?: number }) => Promise<Window>;
    };
    AndroidOverlayBridge?: {
      requestOverlayPermission?: () => boolean;
      openFloatingNote?: (payloadJson: string) => void;
    };
  }
}

interface FloatingNotesLayerProps {
  t: Translations;
  lang: LangCode;
  theme: ThemeId;
  notes: NoteItem[];
  visible: boolean;
  canEdit: boolean;
  onUpdateNote: (note: NoteItem) => void;
  onCreateFloatingNote: () => void;
  onEnterAppWithNote: (noteId: string) => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const FloatingNotesLayer: React.FC<FloatingNotesLayerProps> = ({
  t,
  lang,
  theme,
  notes,
  visible,
  canEdit,
  onUpdateNote,
  onCreateFloatingNote,
  onEnterAppWithNote,
  onNotify,
  onHaptic,
}) => {
  const isDark = theme !== 'crystal';
  const [pipNote, setPipNote] = useState<NoteItem | null>(null);
  const [zOrder, setZOrder] = useState<string[]>([]);
  const dragState = useRef<{
    id: string;
    mode: 'drag' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const latestRef = useRef({
    onUpdateNote,
    onCreateFloatingNote,
    onEnterAppWithNote,
    onNotify,
    canEdit,
    t,
    lang,
    isDark,
  });
  latestRef.current = {
    onUpdateNote,
    onCreateFloatingNote,
    onEnterAppWithNote,
    onNotify,
    canEdit,
    t,
    lang,
    isDark,
  };

  const pipWindowsRef = useRef<Map<string, { win: Window; syncFromApp: (note: NoteItem) => void }>>(
    new Map()
  );

  // Sync changes from main app / cloud sync into any open Desktop PiP windows seamlessly
  useEffect(() => {
    for (const [id, entry] of pipWindowsRef.current.entries()) {
      if (entry.win.closed) {
        pipWindowsRef.current.delete(id);
        continue;
      }
      const fresh = notes.find((n) => n.id === id);
      if (fresh) {
        entry.syncFromApp(fresh);
      }
    }
  }, [notes]);

  if (!visible) return null;

  const floatingNotes = notes.filter((n) => n.floating);
  if (floatingNotes.length === 0) return null;

  const bringToFront = (id: string) => {
    setZOrder((prev) => [...prev.filter((x) => x !== id), id]);
  };

  const launchDesktopPiP = async (note: NoteItem): Promise<boolean> => {
    onHaptic();
    const existingEntry = pipWindowsRef.current.get(note.id);
    if (existingEntry && !existingEntry.win.closed) {
      existingEntry.win.focus();
      setPipNote(null);
      return true;
    }

    if (window.documentPictureInPicture?.requestWindow) {
      try {
        const pipWin = await window.documentPictureInPicture.requestWindow({
          width: 380,
          height: 340,
        });
        let liveNote = { ...note };
        const pal = NOTE_COLORS[liveNote.color] || NOTE_COLORS.sky;
        const darkNow = latestRef.current.isDark;
        pipWin.document.title = `VICO Note · ${liveNote.title}`;
        pipWin.document.body.style.cssText =
          `margin:0;height:100vh;display:flex;flex-direction:column;font-family:system-ui,-apple-system,sans-serif;background:${darkNow ? '#0b1220' : '#f8fafc'};color:${darkNow ? '#f8fafc' : '#0f172a'};border-top:4px solid ${pal.swatch};box-sizing:border-box;`;

        const bar = pipWin.document.createElement('div');
        bar.style.cssText =
          'display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-bottom:1px solid rgba(148,163,184,0.25);gap:6px;flex-wrap:wrap;';

        const dots = pipWin.document.createElement('div');
        dots.style.cssText = 'display:flex;align-items:center;gap:6px;';
        const dotButtons = new Map<NoteColorId, HTMLButtonElement>();

        const renderDotStates = () => {
          dotButtons.forEach((btn, cid) => {
            btn.style.border = cid === liveNote.color ? '2px solid currentColor' : 'none';
            btn.style.transform = cid === liveNote.color ? 'scale(1.18)' : 'scale(1)';
          });
        };

        (Object.keys(NOTE_COLORS) as NoteColorId[]).forEach((cid) => {
          const d = pipWin.document.createElement('button');
          d.type = 'button';
          d.setAttribute('aria-label', `Color ${NOTE_COLORS[cid].label}`);
          d.style.cssText = `width:14px;height:14px;border-radius:999px;background:${NOTE_COLORS[cid].swatch};cursor:pointer;padding:0;transition:transform 120ms ease;`;
          d.onclick = () => {
            if (liveNote.floatLocked || !latestRef.current.canEdit) return;
            liveNote = { ...liveNote, color: cid, updatedAt: Date.now() };
            pipWin.document.body.style.borderTop = `4px solid ${NOTE_COLORS[cid].swatch}`;
            renderDotStates();
            latestRef.current.onUpdateNote(liveNote);
          };
          dotButtons.set(cid, d);
          dots.appendChild(d);
        });
        renderDotStates();

        const actions = pipWin.document.createElement('div');
        actions.style.cssText = 'display:flex;align-items:center;gap:4px;';

        const addBtn = pipWin.document.createElement('button');
        addBtn.type = 'button';
        addBtn.textContent = '+';
        addBtn.title = latestRef.current.t.notes.newNote;
        addBtn.style.cssText =
          'padding:3px 8px;border-radius:7px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;font-size:13px;font-weight:700;cursor:pointer;';
        addBtn.onclick = () => {
          if (!latestRef.current.canEdit) return;
          latestRef.current.onCreateFloatingNote();
        };

        const lockBtn = pipWin.document.createElement('button');
        lockBtn.type = 'button';
        lockBtn.style.cssText =
          'padding:3px 8px;border-radius:7px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;font-size:11px;font-weight:600;cursor:pointer;';

        const backBtn = pipWin.document.createElement('button');
        backBtn.type = 'button';
        backBtn.textContent = latestRef.current.t.notes.enterApp;
        backBtn.style.cssText =
          'padding:3px 8px;border-radius:7px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;font-size:11px;font-weight:600;cursor:pointer;';
        backBtn.onclick = () => {
          window.focus();
          latestRef.current.onEnterAppWithNote(liveNote.id);
          pipWin.close();
        };

        const unfloatBtn = pipWin.document.createElement('button');
        unfloatBtn.type = 'button';
        unfloatBtn.textContent = '✕';
        unfloatBtn.title = latestRef.current.t.close;
        unfloatBtn.style.cssText =
          'padding:3px 7px;border-radius:7px;border:1px solid rgba(244,63,94,0.4);background:rgba(244,63,94,0.12);color:#f43f5e;font-size:11px;font-weight:700;cursor:pointer;';
        unfloatBtn.onclick = () => {
          liveNote = { ...liveNote, floating: false, floatExpanded: false, updatedAt: Date.now() };
          latestRef.current.onUpdateNote(liveNote);
          pipWin.close();
        };

        actions.appendChild(addBtn);
        actions.appendChild(lockBtn);
        actions.appendChild(backBtn);
        actions.appendChild(unfloatBtn);
        bar.appendChild(dots);
        bar.appendChild(actions);

        const body = pipWin.document.createElement('div');
        body.style.cssText = 'flex:1;display:flex;flex-direction:column;padding:12px;gap:8px;min-height:0;';

        const titleInput = pipWin.document.createElement('input');
        titleInput.value = liveNote.title;
        titleInput.style.cssText =
          'background:transparent;border:none;border-bottom:1px solid rgba(148,163,184,0.25);padding:4px 0;font-weight:700;font-size:14px;color:inherit;outline:none;';

        const ta = pipWin.document.createElement('textarea');
        ta.value = liveNote.content;
        ta.style.cssText =
          'flex:1;width:100%;background:rgba(148,163,184,0.08);color:inherit;border:1px solid rgba(56,189,248,0.3);border-radius:10px;padding:10px;box-sizing:border-box;resize:none;font-size:13px;line-height:1.45;outline:none;';

        const footer = pipWin.document.createElement('div');
        footer.style.cssText =
          'font-size:10px;opacity:0.65;display:flex;align-items:center;justify-content:space-between;';
        footer.textContent =
          latestRef.current.lang === 'zh'
            ? '桌面置顶悬浮 · 实时同步'
            : latestRef.current.lang === 'es'
            ? 'Flotante sobre ventanas · Sincronizada en vivo'
            : 'Always on top · Live synced';

        const applyLockUI = () => {
          const isLocked = Boolean(liveNote.floatLocked || !latestRef.current.canEdit);
          titleInput.readOnly = isLocked;
          ta.readOnly = isLocked;
          lockBtn.textContent = liveNote.floatLocked ? '🔒' : '🔓';
          lockBtn.title = liveNote.floatLocked
            ? latestRef.current.t.notes.unlockNote
            : latestRef.current.t.notes.lockNote;
        };
        applyLockUI();

        lockBtn.onclick = () => {
          if (!latestRef.current.canEdit) return;
          liveNote = { ...liveNote, floatLocked: !liveNote.floatLocked, updatedAt: Date.now() };
          applyLockUI();
          latestRef.current.onUpdateNote(liveNote);
        };

        titleInput.addEventListener('input', () => {
          liveNote = { ...liveNote, title: titleInput.value, updatedAt: Date.now() };
          pipWin.document.title = `VICO Note · ${liveNote.title}`;
          latestRef.current.onUpdateNote(liveNote);
        });
        ta.addEventListener('input', () => {
          liveNote = { ...liveNote, content: ta.value, updatedAt: Date.now() };
          latestRef.current.onUpdateNote(liveNote);
        });

        body.appendChild(titleInput);
        body.appendChild(ta);
        body.appendChild(footer);
        pipWin.document.body.appendChild(bar);
        pipWin.document.body.appendChild(body);

        pipWindowsRef.current.set(note.id, {
          win: pipWin,
          syncFromApp: (freshNote: NoteItem) => {
            liveNote = { ...freshNote };
            pipWin.document.body.style.borderTop = `4px solid ${(NOTE_COLORS[freshNote.color] || NOTE_COLORS.sky).swatch}`;
            renderDotStates();
            applyLockUI();
            if (pipWin.document.activeElement !== titleInput && titleInput.value !== freshNote.title) {
              titleInput.value = freshNote.title;
            }
            if (pipWin.document.activeElement !== ta && ta.value !== freshNote.content) {
              ta.value = freshNote.content;
            }
          },
        });

        pipWin.addEventListener('pagehide', () => {
          pipWindowsRef.current.delete(note.id);
        });

        setPipNote(null);
        return true;
      } catch {
        setPipNote(note);
        return false;
      }
    }
    setPipNote(note);
    return false;
  };

  const triggerAndroidOverlayBridge = (note: NoteItem) => {
    onHaptic();
    if (window.AndroidOverlayBridge?.requestOverlayPermission) {
      window.AndroidOverlayBridge.requestOverlayPermission();
      window.AndroidOverlayBridge.openFloatingNote?.(
        JSON.stringify({ id: note.id, title: note.title, content: note.content, color: note.color })
      );
      onNotify(
        lang === 'zh'
          ? 'AndroidOverlayBridge 已激活 (SYSTEM_ALERT_WINDOW)。'
          : lang === 'en'
          ? 'AndroidOverlayBridge active (SYSTEM_ALERT_WINDOW).'
          : 'AndroidOverlayBridge activado (SYSTEM_ALERT_WINDOW).'
      );
    } else {
      onNotify(
        lang === 'zh'
          ? '原生 AndroidOverlayBridge 已就绪，适用于 Capacitor/TWA 打包。'
          : lang === 'en'
          ? 'Native AndroidOverlayBridge ready for Capacitor/TWA packaging.'
          : 'Bridge nativo AndroidOverlayBridge listo para empaquetado Capacitor/TWA.'
      );
    }
    setPipNote(null);
  };

  const handlePointerDown = (
    e: React.PointerEvent,
    note: NoteItem,
    mode: 'drag' | 'resize'
  ) => {
    if (note.floatLocked) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    bringToFront(note.id);
    dragState.current = {
      id: note.id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: note.floatX ?? 48,
      origY: note.floatY ?? 140,
      origW: note.floatW ?? 310,
      origH: note.floatH ?? 260,
    };
  };

  const handlePointerMove = (e: React.PointerEvent, note: NoteItem) => {
    const st = dragState.current;
    if (!st || st.id !== note.id) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (st.mode === 'drag') {
      const nextX = Math.max(8, Math.min(window.innerWidth - 120, st.origX + dx));
      const nextY = Math.max(100, Math.min(window.innerHeight - 90, st.origY + dy));
      onUpdateNote({ ...note, floatX: nextX, floatY: nextY, floatExpanded: false });
    } else {
      const maxW = Math.floor(window.innerWidth * 0.9);
      const maxH = Math.floor(window.innerHeight * 0.9);
      const nextW = Math.max(240, Math.min(maxW, st.origW + dx));
      const nextH = Math.max(190, Math.min(maxH, st.origH + dy));
      onUpdateNote({ ...note, floatW: nextW, floatH: nextH, floatExpanded: false });
    }
  };

  const handlePointerUp = () => {
    dragState.current = null;
  };

  const minimized = floatingNotes.filter((n) => n.floatMinimized);
  const expanded = floatingNotes.filter((n) => !n.floatMinimized);

  return (
    <>
      {/* Minimized 2-word floating pills strip */}
      {minimized.length > 0 && (
        <div className="fixed right-3 bottom-24 z-50 flex flex-col items-end gap-2 pointer-events-none">
          {minimized.map((note) => {
            const pal = NOTE_COLORS[note.color] || NOTE_COLORS.sky;
            const twoWords = getFirstTwoWords(note.title, note.content);
            return (
              <div
                key={note.id}
                data-testid={`floating-pill-${note.id}`}
                className="pointer-events-auto flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-full border shadow-xl backdrop-blur-md"
                style={{
                  background: isDark ? pal.darkBg : pal.lightBg,
                  borderColor: pal.border,
                }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ background: pal.swatch }}
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => {
                    onHaptic();
                    onUpdateNote({ ...note, floatMinimized: false });
                    bringToFront(note.id);
                  }}
                  className="text-xs font-bold whitespace-nowrap cursor-pointer hover:underline"
                >
                  {twoWords}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onHaptic();
                    onUpdateNote({ ...note, floating: false, floatMinimized: false });
                  }}
                  aria-label={`${t.close} ${twoWords}`}
                  className="p-0.5 rounded-full hover:bg-black/15 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Active Floating Sticky Windows */}
      {expanded.map((note, idx) => {
        const pal = NOTE_COLORS[note.color] || NOTE_COLORS.sky;
        const zIdx = 45 + Math.max(0, zOrder.indexOf(note.id)) + idx;
        const is90 = Boolean(note.floatExpanded);
        const locked = Boolean(note.floatLocked);

        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
        const safeW = Math.min(note.floatW ?? 320, Math.max(240, vw - 24));
        const rawX = note.floatX ?? Math.max(12, vw - safeW - 28 - idx * 28);
        const safeX = Math.max(12, Math.min(rawX, Math.max(12, vw - safeW - 12)));
        const rawY = note.floatY ?? 176 + idx * 28;
        const safeY = Math.max(100, Math.min(rawY, Math.max(100, vh - 140)));

        const posStyle: React.CSSProperties = is90
          ? {
              left: '5vw',
              top: '5vh',
              width: '90vw',
              height: '90vh',
              zIndex: 60,
            }
          : {
              left: `${safeX}px`,
              top: `${safeY}px`,
              width: `${safeW}px`,
              height: `${note.floatH ?? 270}px`,
              zIndex: zIdx,
            };

        return (
          <section
            key={note.id}
            data-testid={`floating-window-${note.id}`}
            onMouseDown={() => bringToFront(note.id)}
            style={{
              ...posStyle,
              background: isDark ? pal.darkBg : pal.lightBg,
              borderColor: pal.border,
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              boxShadow: isDark
                ? '0 24px 60px -12px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.06)'
                : '0 22px 48px -12px rgba(15,23,42,0.28), 0 4px 12px -2px rgba(15,23,42,0.08)',
            }}
            className="fixed rounded-2xl border flex flex-col overflow-hidden"
            aria-label={`Floating note ${note.title}`}
          >
            {/* Draggable Header Bar */}
            <div
              onPointerDown={(e) => handlePointerDown(e, note, 'drag')}
              onPointerMove={(e) => handlePointerMove(e, note)}
              onPointerUp={handlePointerUp}
              className={`px-2.5 py-2 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-1 select-none ${
                locked ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
              }`}
            >
              {/* Left quick 5-color dots */}
              <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
                {(Object.keys(NOTE_COLORS) as NoteColorId[]).map((cid) => (
                  <button
                    key={cid}
                    type="button"
                    disabled={locked || !canEdit}
                    onClick={() => {
                      onHaptic();
                      onUpdateNote({ ...note, color: cid, updatedAt: Date.now() });
                    }}
                    aria-label={`Color ${NOTE_COLORS[cid].label}`}
                    className={`w-3.5 h-3.5 rounded-full cursor-pointer transition-transform ${
                      note.color === cid ? 'scale-125 ring-1 ring-slate-900 dark:ring-white' : 'opacity-65 hover:opacity-100'
                    }`}
                    style={{ background: NOTE_COLORS[cid].swatch }}
                  />
                ))}
              </div>

              {/* Required Top Controls: +, Enter App, PiP, Minimize to 2 words, Close */}
              <div className="flex items-center gap-0.5" onPointerDown={(e) => e.stopPropagation()}>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      onHaptic();
                      onCreateFloatingNote();
                    }}
                    title={t.notes.newNote}
                    aria-label={t.notes.newNote}
                    className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onHaptic();
                    onEnterAppWithNote(note.id);
                  }}
                  title={t.notes.enterApp}
                  aria-label={t.notes.enterApp}
                  className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void launchDesktopPiP(note);
                  }}
                  title={t.notes.desktopPip}
                  aria-label={t.notes.desktopPip}
                  className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <PictureInPicture2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onHaptic();
                    onUpdateNote({ ...note, floatMinimized: true, floatExpanded: false });
                  }}
                  title={t.notes.minimize}
                  aria-label={t.notes.minimize}
                  className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onHaptic();
                    onUpdateNote({ ...note, floating: false, floatExpanded: false });
                  }}
                  title={t.close}
                  aria-label={`${t.close} ${note.title}`}
                  className="p-1 rounded-md hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Editable Content */}
            <div className="flex-1 flex flex-col p-3 gap-1.5 min-h-0">
              <input
                type="text"
                value={note.title}
                readOnly={locked || !canEdit}
                onChange={(e) =>
                  onUpdateNote({ ...note, title: e.target.value, updatedAt: Date.now() })
                }
                aria-label="Floating note title"
                className="bg-transparent font-display font-bold text-sm focus:outline-none border-b border-transparent focus:border-current/25 pb-0.5"
              />
              <textarea
                value={note.content}
                readOnly={locked || !canEdit}
                onChange={(e) =>
                  onUpdateNote({ ...note, content: e.target.value, updatedAt: Date.now() })
                }
                aria-label="Floating note content"
                className="bg-transparent text-xs sm:text-sm leading-relaxed resize-none flex-1 focus:outline-none"
              />
            </div>

            {/* Bottom Corners: Left = Lock (Padlock), Right = 90% Expand + Drag Resize Handle */}
            <div className="px-2 py-1.5 border-t border-black/10 dark:border-white/10 flex items-center justify-between gap-2">
              {/* Bottom-left: Lock button */}
              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  onUpdateNote({ ...note, floatLocked: !locked });
                }}
                aria-pressed={locked}
                title={locked ? t.notes.unlockNote : t.notes.lockNote}
                aria-label={locked ? t.notes.unlockNote : t.notes.lockNote}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                  locked ? 'bg-amber-500/25 text-amber-800 dark:text-amber-200' : 'hover:bg-black/10 dark:hover:bg-white/10 opacity-75'
                }`}
              >
                {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                <span>
                  {locked ? (lang === 'zh' ? '已锁定' : lang === 'en' ? 'Locked' : 'Bloqueada') : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onHaptic();
                  onEnterAppWithNote(note.id);
                }}
                className="text-[10px] font-semibold opacity-70 hover:opacity-100 hover:underline cursor-pointer whitespace-nowrap"
              >
                {t.notes.enterApp}
              </button>

              {/* Bottom-right: Stretch to 90% + drag resize */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    onHaptic();
                    onUpdateNote({ ...note, floatExpanded: !is90 });
                  }}
                  title={is90 ? t.notes.restoreSize : t.notes.expand90}
                  aria-label={is90 ? t.notes.restoreSize : t.notes.expand90}
                  className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer disabled:opacity-35"
                >
                  {is90 ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
                <div
                  onPointerDown={(e) => handlePointerDown(e, note, 'resize')}
                  onPointerMove={(e) => handlePointerMove(e, note)}
                  onPointerUp={handlePointerUp}
                  title="Resize"
                  className={`w-4 h-4 rounded-br flex items-end justify-end ${
                    locked ? 'opacity-25 cursor-not-allowed' : 'cursor-nwse-resize opacity-65 hover:opacity-100'
                  }`}
                >
                  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                    <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                </div>
              </div>
            </div>
          </section>
        );
      })}

      {/* Document PiP & Native AndroidOverlayBridge Permission Modal */}
      {pipNote && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pip-modal-title"
        >
          <div className="vico-glass-strong w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <h3 id="pip-modal-title" className="font-display font-bold text-lg">
                {t.notes.pipModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setPipNote(null)}
                aria-label={t.close}
                className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--vico-text-muted)' }}>
              {t.notes.pipModalDesc}
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => launchDesktopPiP(pipNote)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
              >
                <PictureInPicture2 className="w-4 h-4" />
                <span>{t.notes.pipLaunchBtn}</span>
              </button>
              <div className="p-3.5 rounded-xl border space-y-2" style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Smartphone className="w-4 h-4 text-sky-500" />
                  <span>{t.notes.androidBridgeTitle}</span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--vico-text-muted)' }}>
                  {t.notes.androidBridgeDesc}
                </p>
                <button
                  type="button"
                  onClick={() => triggerAndroidOverlayBridge(pipNote)}
                  className="w-full px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85"
                  style={{ borderColor: 'var(--vico-border)' }}
                >
                  {t.notes.androidBridgeBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
