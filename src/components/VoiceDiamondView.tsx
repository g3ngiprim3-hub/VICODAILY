import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  FileSpreadsheet,
  GitBranch,
  Globe,
  KeyRound,
  Layers,
  Mic,
  PictureInPicture2,
  Play,
  Search,
  Send,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type {
  BrainAgentCheckpoint,
  BrainAgentMessage,
  BrainAgentSkill,
  CustomMindMapTemplate,
  LangCode,
  LocalAiConfig,
  MindMapDoc,
  MultiApiConfig,
  RoleType,
  SpreadsheetDoc,
  TeamChatCheckpoint,
  TeamChatMessage,
  VoiceLog,
} from '../types';
import type { Translations } from '../data/i18n';
import {
  VOICE_COMMANDS_150,
  VOICE_LANG_OPTIONS,
  getSpeechVoiceAvailability,
  resolveSpeechRecognitionLang,
  speakConfirmation,
  type ParsedVoiceCommand,
  type VoiceIntent,
  type VoiceRecognitionLang,
} from '../utils/nlp';
import { DiamondCrystalSvg } from './VicoLogo';
import { BrainSpreadsheets } from './BrainSpreadsheets';
import { BrainMindMap } from './BrainMindMap';
import { BrainTeamBlock } from './TeamChatFloatingWidget';
import { BrainMultiApiPanel } from './BrainMultiApiPanel';
import { BrainAgentChat } from './BrainAgentChat';

const VOICE_LANG_STORAGE_KEY = 'vico_voice_rec_lang';
const VOICE_LANG_EVENT = 'vico:voice-lang-change';

function readStoredVoiceLang(): VoiceRecognitionLang {
  if (typeof window === 'undefined') return 'auto';
  try {
    const val = window.localStorage.getItem(VOICE_LANG_STORAGE_KEY);
    if (val === 'auto' || val === 'es-ES' || val === 'en-US' || val === 'zh-CN' || val === 'zh-HK') {
      return val;
    }
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

function writeStoredVoiceLang(next: VoiceRecognitionLang): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_LANG_STORAGE_KEY, next);
    window.dispatchEvent(new CustomEvent<VoiceRecognitionLang>(VOICE_LANG_EVENT, { detail: next }));
  } catch {
    // ignore storage errors
  }
}

function useSyncedVoiceLang(): [VoiceRecognitionLang, (next: VoiceRecognitionLang) => void] {
  const [choice, setChoice] = useState<VoiceRecognitionLang>(() => readStoredVoiceLang());

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<VoiceRecognitionLang>).detail;
      if (detail) setChoice(detail);
    };
    window.addEventListener(VOICE_LANG_EVENT, handler);
    return () => window.removeEventListener(VOICE_LANG_EVENT, handler);
  }, []);

  const update = (next: VoiceRecognitionLang) => {
    setChoice(next);
    writeStoredVoiceLang(next);
  };
  return [choice, update];
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string; confidence?: number }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function createSpeechRecognition(
  lang: LangCode,
  targetWin?: Window,
  preferredLang: VoiceRecognitionLang = 'auto'
): SpeechRecognitionLike | null {
  const hostWin = targetWin || (typeof window !== 'undefined' ? window : undefined);
  if (!hostWin) return null;
  const w = hostWin as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const fallback = typeof window !== 'undefined' ? (window as unknown as typeof w) : undefined;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition || fallback?.SpeechRecognition || fallback?.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = resolveSpeechRecognitionLang(preferredLang, lang);
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 3;
  return rec;
}

/**
 * Engages hardware noiseSuppression, echoCancellation, autoGainControl + WebAudio vocal bandpass
 * while capturing so ambient background noise is suppressed during SpeechRecognition.
 */
async function startNoiseSuppressedMicStream(): Promise<() => void> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return () => undefined;
  }
  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        noiseSuppression: true,
        echoCancellation: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AC) {
      ctx = new AC();
      const src = ctx.createMediaStreamSource(stream);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 90; // cut low-frequency rumble & wind
      const boost = ctx.createBiquadFilter();
      boost.type = 'peaking';
      boost.frequency.value = 1800;
      boost.Q.value = 1.0;
      boost.gain.value = 3.5; // enhance vocal consonants
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 4200; // attenuate hiss & distant chatter
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0; // avoid speaker feedback
      src.connect(hp);
      hp.connect(boost);
      boost.connect(lp);
      lp.connect(silentGain);
      silentGain.connect(ctx.destination);
    }
  } catch {
    // Graceful fallback if mic permission denied or headless browser
  }
  return () => {
    try {
      stream?.getTracks().forEach((tr) => tr.stop());
    } catch {
      // ignore
    }
    try {
      void ctx?.close();
    } catch {
      // ignore
    }
  };
}

let activeVoicePiPWindow: Window | null = null;

export async function launchDesktopVoicePiP(
  lang: LangCode,
  onExecuteTranscript: (transcript: string, speechLocale?: string) => void,
  onFallbackToast: () => void,
  preferredLang: VoiceRecognitionLang = readStoredVoiceLang()
): Promise<boolean> {
  if (activeVoicePiPWindow && !activeVoicePiPWindow.closed) {
    activeVoicePiPWindow.focus();
    return true;
  }
  if (!window.documentPictureInPicture?.requestWindow) {
    onFallbackToast();
    return false;
  }
  try {
    const pip = await window.documentPictureInPicture.requestWindow({ width: 310, height: 350 });
    activeVoicePiPWindow = pip;
    pip.document.title = 'VICO Voice Diamond';
    pip.document.body.style.cssText =
      'margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px 14px;box-sizing:border-box;background:radial-gradient(circle at 50% 25%,#0f2744,#090e1a);color:#f0f9ff;font-family:system-ui,-apple-system,sans-serif;';

    const topBar = pip.document.createElement('div');
    topBar.style.cssText = 'width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;';

    const title = pip.document.createElement('div');
    title.textContent = lang === 'zh' ? 'VICO 语音钻石' : lang === 'es' ? 'Diamante Voz VICO' : 'VICO Voice Diamond';
    title.style.cssText = 'font-weight:700;font-size:12px;letter-spacing:0.02em;opacity:0.95;';

    let activePrefLang: VoiceRecognitionLang = preferredLang;
    const langBtn = pip.document.createElement('button');
    langBtn.type = 'button';
    const refreshLangBtn = () => {
      const opt = VOICE_LANG_OPTIONS.find((o) => o.value === activePrefLang);
      langBtn.textContent = opt ? opt.shortLabel : 'AUTO';
    };
    refreshLangBtn();
    langBtn.style.cssText =
      'padding:3px 7px;border-radius:7px;border:1px solid rgba(56,189,248,0.4);background:rgba(14,165,233,0.18);color:#e0f2fe;font-size:10px;font-weight:700;cursor:pointer;';
    langBtn.onclick = () => {
      const idx = VOICE_LANG_OPTIONS.findIndex((o) => o.value === activePrefLang);
      const next = VOICE_LANG_OPTIONS[(idx + 1) % VOICE_LANG_OPTIONS.length].value;
      activePrefLang = next;
      writeStoredVoiceLang(next);
      refreshLangBtn();
    };

    const focusAppBtn = pip.document.createElement('button');
    focusAppBtn.type = 'button';
    focusAppBtn.textContent = lang === 'zh' ? '回到应用' : lang === 'es' ? 'Abrir App' : 'Open App';
    focusAppBtn.style.cssText =
      'padding:3px 8px;border-radius:7px;border:1px solid rgba(148,163,184,0.35);background:rgba(255,255,255,0.08);color:#e0f2fe;font-size:10px;font-weight:600;cursor:pointer;';
    focusAppBtn.onclick = () => window.focus();

    const rightBtns = pip.document.createElement('div');
    rightBtns.style.cssText = 'display:flex;align-items:center;gap:4px;';
    rightBtns.appendChild(langBtn);
    rightBtns.appendChild(focusAppBtn);

    topBar.appendChild(title);
    topBar.appendChild(rightBtns);

    const centerWrap = pip.document.createElement('div');
    centerWrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:10px;flex:1;justify-content:center;';

    const micBtn = pip.document.createElement('button');
    micBtn.type = 'button';
    micBtn.innerHTML = '◆';
    micBtn.setAttribute('aria-label', 'Hold or tap to speak');
    micBtn.style.cssText =
      'width:96px;height:96px;border-radius:999px;border:2px solid rgba(56,189,248,0.65);background:linear-gradient(135deg,#06b6d4,#4f46e5);color:#fff;font-size:38px;cursor:pointer;box-shadow:0 12px 32px rgba(6,182,212,0.45);transition:transform 160ms ease,border-color 160ms ease;touch-action:none;';

    const status = pip.document.createElement('div');
    const idleLabel =
      lang === 'zh'
        ? '按住或点击说话 · 自动降噪已开启'
        : lang === 'es'
        ? 'Mantén o toca para hablar · Filtro de ruido activo'
        : 'Hold or tap to talk · Noise suppression on';
    status.textContent = idleLabel;
    status.style.cssText = 'font-size:11px;text-align:center;opacity:0.85;min-height:30px;line-height:1.35;';

    centerWrap.appendChild(micBtn);
    centerWrap.appendChild(status);

    const form = pip.document.createElement('form');
    form.style.cssText = 'display:flex;width:100%;gap:6px;';
    const inp = pip.document.createElement('input');
    inp.type = 'text';
    inp.placeholder = lang === 'zh' ? '输入指令或任务...' : lang === 'es' ? 'Escribe una tarea o alarma...' : 'Type task or alarm...';
    inp.style.cssText =
      'flex:1;padding:7px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:rgba(255,255,255,0.08);color:#fff;font-size:12px;outline:none;';
    const goBtn = pip.document.createElement('button');
    goBtn.type = 'submit';
    goBtn.textContent = '→';
    goBtn.style.cssText =
      'padding:7px 12px;border-radius:10px;border:none;background:#0ea5e9;color:#fff;font-weight:700;cursor:pointer;';
    form.appendChild(inp);
    form.appendChild(goBtn);

    let rec: SpeechRecognitionLike | null = null;
    let stopNoise: (() => void) | null = null;
    let liveText = '';
    let executedCurrent = false;
    let isCapturing = false;
    let pointerDownAt = 0;

    const cleanupAudioAndRec = () => {
      try {
        rec?.stop();
      } catch {
        // ignore
      }
      rec = null;
      stopNoise?.();
      stopNoise = null;
    };

    const commitTranscript = (text: string) => {
      const clean = text.trim();
      if (!clean || executedCurrent) return;
      executedCurrent = true;
      const activeLocale = resolveSpeechRecognitionLang(activePrefLang, lang);
      onExecuteTranscript(clean, activeLocale);
      status.textContent = `✓ ${clean}`;
      liveText = '';
    };

    const stopCapture = () => {
      isCapturing = false;
      micBtn.style.transform = 'scale(1)';
      micBtn.style.borderColor = 'rgba(56,189,248,0.65)';
      cleanupAudioAndRec();
      if (liveText.trim()) {
        commitTranscript(liveText);
      } else {
        status.textContent = idleLabel;
      }
    };

    const beginCapture = async () => {
      isCapturing = true;
      liveText = '';
      executedCurrent = false;
      micBtn.style.transform = 'scale(1.1)';
      micBtn.style.borderColor = '#fb7185';
      status.textContent =
        lang === 'zh'
          ? '正在清晰聆听（再点停止）…'
          : lang === 'es'
          ? 'Escuchando con filtro de ruido…'
          : 'Listening clearly (tap/release to run)…';

      const cleanup = await startNoiseSuppressedMicStream();
      if (!isCapturing) {
        cleanup();
        return;
      }
      stopNoise = cleanup;
      rec = createSpeechRecognition(lang, pip, preferredLang);
      if (rec) {
        rec.onresult = (ev) => {
          let joined = '';
          for (let i = 0; i < ev.results.length; i++) {
            joined += (ev.results[i][0]?.transcript || '') + ' ';
          }
          liveText = joined.trim();
          if (liveText) status.textContent = liveText;
        };
        rec.onend = () => {
          if (liveText.trim() && !executedCurrent) {
            commitTranscript(liveText);
            isCapturing = false;
            micBtn.style.transform = 'scale(1)';
            micBtn.style.borderColor = 'rgba(56,189,248,0.65)';
            stopNoise?.();
            stopNoise = null;
          }
        };
        rec.onerror = (ev) => {
          if (ev.error === 'network') {
            status.textContent =
              lang === 'zh'
                ? '离线状态语音识别受限，请直接下方输入指令'
                : lang === 'es'
                ? 'Voz requiere red; escribe abajo en modo offline'
                : 'Speech service offline; type command below';
          } else if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed' || ev.error === 'audio-capture') {
            status.textContent =
              lang === 'zh'
                ? '请允许麦克风权限或下方输入'
                : lang === 'es'
                ? 'Permite el micrófono o escribe abajo'
                : 'Allow mic access or type below';
          }
        };
        try {
          rec.start();
        } catch {
          // ignore
        }
      } else {
        status.textContent =
          lang === 'zh'
            ? '当前浏览器不支持语音识别，请直接下方输入'
            : lang === 'es'
            ? 'Dictado no disponible; usa la caja de texto inferior'
            : 'Voice dictation unavailable; type command below';
      }
    };

    micBtn.onpointerdown = async (e) => {
      try {
        micBtn.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (isCapturing) {
        pointerDownAt = 0;
        stopCapture();
        return;
      }
      pointerDownAt = Date.now();
      await beginCapture();
    };

    micBtn.onpointerup = () => {
      if (!isCapturing || pointerDownAt === 0) return;
      const elapsed = Date.now() - pointerDownAt;
      // Hold-to-talk (>= 350ms) executes on release; quick tap stays active until next tap
      if (elapsed >= 350 || liveText.trim().length > 0) {
        stopCapture();
      }
    };

    micBtn.onpointercancel = () => {
      if (isCapturing && liveText.trim()) {
        stopCapture();
      }
    };

    form.onsubmit = (e) => {
      e.preventDefault();
      const val = inp.value.trim();
      if (!val) return;
      onExecuteTranscript(val);
      status.textContent = `✓ ${val}`;
      inp.value = '';
    };

    pip.addEventListener('pagehide', () => {
      isCapturing = false;
      cleanupAudioAndRec();
      if (activeVoicePiPWindow === pip) activeVoicePiPWindow = null;
    });

    pip.document.body.appendChild(topBar);
    pip.document.body.appendChild(centerWrap);
    pip.document.body.appendChild(form);
    return true;
  } catch {
    activeVoicePiPWindow = null;
    onFallbackToast();
    return false;
  }
}

interface VoiceDiamondViewProps {
  t: Translations;
  lang: LangCode;
  airGap?: boolean;
  multiApiConfig?: MultiApiConfig;
  localAiConfig?: LocalAiConfig;
  logs: VoiceLog[];
  floatingDiamond: boolean;
  canEdit: boolean;
  lastResult: ParsedVoiceCommand | null;
  roomId: string;
  userUid: string;
  userName: string;
  userEmail: string;
  activeRole: RoleType;
  isRoomAdmin: boolean;
  teamMessages: TeamChatMessage[];
  teamCheckpoints: TeamChatCheckpoint[];
  callActive: boolean;
  spreadsheets: SpreadsheetDoc[];
  mindmaps: MindMapDoc[];
  customMindMapTemplates?: CustomMindMapTemplate[];
  onExecuteTranscript: (transcript: string, speechLocale?: string) => void;
  onToggleFloatingDiamond: () => void;
  onSendTeamMessage: (msg: TeamChatMessage) => void;
  onDeleteTeamMessage: (id: string) => void;
  onClearLocalTeamMessages: () => void;
  onSaveTeamCheckpoint: (cp: TeamChatCheckpoint) => void;
  onRestoreTeamCheckpoint: (cp: TeamChatCheckpoint) => void;
  onOpenVideoCall: () => void;
  onSaveSpreadsheet: (doc: SpreadsheetDoc) => void;
  onDeleteSpreadsheet: (id: string) => void;
  onSaveMindMap: (doc: MindMapDoc) => void;
  onDeleteMindMap: (id: string) => void;
  onSaveCustomMindMapTemplate?: (tpl: CustomMindMapTemplate) => void;
  onDeleteCustomMindMapTemplate?: (id: string) => void;
  onUpdateMultiApi?: (next: MultiApiConfig) => void;
  onUpdateLocalAi?: (next: LocalAiConfig) => void;
  agentSkills?: BrainAgentSkill[];
  onUpdateAgentSkills?: (next: BrainAgentSkill[]) => void;
  onRestoreBrainCheckpoint?: (cp: BrainAgentCheckpoint) => void;
  onHaptic: () => void;
  onNotify: (msg: string) => void;
}

export const VoiceDiamondView: React.FC<VoiceDiamondViewProps> = ({
  t,
  lang,
  airGap = false,
  multiApiConfig,
  localAiConfig,
  logs,
  floatingDiamond,
  canEdit,
  lastResult,
  roomId,
  userUid,
  userName,
  userEmail,
  activeRole,
  isRoomAdmin,
  teamMessages,
  teamCheckpoints,
  callActive,
  spreadsheets,
  mindmaps,
  customMindMapTemplates = [],
  onExecuteTranscript,
  onToggleFloatingDiamond,
  onSendTeamMessage,
  onDeleteTeamMessage,
  onClearLocalTeamMessages,
  onSaveTeamCheckpoint,
  onRestoreTeamCheckpoint,
  onOpenVideoCall,
  onSaveSpreadsheet,
  onDeleteSpreadsheet,
  onSaveMindMap,
  onDeleteMindMap,
  onSaveCustomMindMapTemplate,
  onDeleteCustomMindMapTemplate,
  onUpdateMultiApi,
  onUpdateLocalAi,
  agentSkills = [],
  onUpdateAgentSkills,
  onRestoreBrainCheckpoint,
  onHaptic,
  onNotify,
}) => {
  const [tab, setTab] = useState<
    'studio' | 'commands' | 'team' | 'excel' | 'mindmap' | 'agent' | 'multiapi'
  >('studio');
  const [agentDrawerOpen, setAgentDrawerOpen] = useState(false);
  const [agentMessages, setAgentMessages] = useState<BrainAgentMessage[]>([]);
  const [agentCheckpoints, setAgentCheckpoints] = useState<BrainAgentCheckpoint[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [textInput, setTextInput] = useState('');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, rz: 0, scale: 1 });

  // Dictionary filters
  const [cmdLang, setCmdLang] = useState<'all' | LangCode>('all');
  const [cmdIntent, setCmdIntent] = useState<'all' | VoiceIntent>('all');
  const [cmdSearch, setCmdSearch] = useState('');
  const [voiceRecLang, setVoiceRecLang] = useSyncedVoiceLang();

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const stopAudioFilterRef = useRef<(() => void) | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const transcriptRef = useRef('');
  const holdingRef = useRef(false);

  const recExecutedRef = useRef(false);

  const getSpeechErrorMsg = (errCode: string): string | null => {
    if (errCode === 'network') {
      return lang === 'zh'
        ? '浏览器语音识别需要联网；请使用下方离线文本输入框（100% 本地解析）。'
        : lang === 'es'
        ? 'El dictado del navegador requiere red; usa la caja de texto inferior (100% offline).'
        : 'Browser speech dictation needs network; use the offline text input below (100% local).';
    }
    if (errCode === 'not-allowed' || errCode === 'service-not-allowed' || errCode === 'audio-capture') {
      return lang === 'zh'
        ? '未获得麦克风权限或设备不可用，可使用下方文本指令。'
        : lang === 'es'
        ? 'Permiso de micrófono requerido o no disponible; puedes usar la caja de texto.'
        : 'Microphone permission required or unavailable; you can use the text box below.';
    }
    return null;
  };

  const startHold = async (e: React.PointerEvent) => {
    if (!canEdit) return;
    onHaptic();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
    holdingRef.current = true;
    setTilt({ rx: 4, ry: 0, rz: 0, scale: 1.07 });
    setIsListening(true);
    setLiveTranscript('');
    transcriptRef.current = '';
    recExecutedRef.current = false;

    // Engage hardware + WebAudio noise suppression cleanly
    stopAudioFilterRef.current?.();
    const cleanup = await startNoiseSuppressedMicStream();
    if (!holdingRef.current) {
      cleanup();
      return;
    }
    stopAudioFilterRef.current = cleanup;

    const rec = createSpeechRecognition(lang, undefined, voiceRecLang);
    if (rec) {
      recRef.current = rec;
      rec.onresult = (ev) => {
        let joined = '';
        for (let i = 0; i < ev.results.length; i++) {
          joined += (ev.results[i][0]?.transcript || '') + ' ';
        }
        transcriptRef.current = joined.trim();
        setLiveTranscript(transcriptRef.current);
      };
      rec.onend = () => {
        const finalText = transcriptRef.current.trim();
        if (finalText && !recExecutedRef.current) {
          recExecutedRef.current = true;
          onExecuteTranscript(finalText, resolveSpeechRecognitionLang(voiceRecLang, lang));
          setLiveTranscript('');
        }
      };
      rec.onerror = (ev) => {
        const msg = getSpeechErrorMsg(ev.error);
        if (msg) {
          setLiveTranscript(msg);
          onNotify(msg);
        }
      };
      try {
        rec.start();
      } catch {
        // ignore
      }
    }
  };

  const moveHold = (e: React.PointerEvent) => {
    if (!dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    const ry = Math.max(-28, Math.min(28, dx * 0.35));
    const rz = Math.max(-18, Math.min(18, dx * 0.16));
    const rx = Math.max(-18, Math.min(18, -dy * 0.25));
    setTilt({ rx, ry, rz, scale: isListening ? 1.08 : 1.03 });
  };

  const endHold = () => {
    holdingRef.current = false;
    dragOriginRef.current = null;
    setTilt({ rx: 0, ry: 0, rz: 0, scale: 1 });
    if (!isListening) return;
    setIsListening(false);
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    recRef.current = null;
    stopAudioFilterRef.current?.();
    stopAudioFilterRef.current = null;

    const spoken = transcriptRef.current.trim();
    if (spoken && !recExecutedRef.current) {
      recExecutedRef.current = true;
      onExecuteTranscript(spoken, resolveSpeechRecognitionLang(voiceRecLang, lang));
      setLiveTranscript('');
    }
  };

  const openPiPDiamond = async () => {
    onHaptic();
    await launchDesktopVoicePiP(
      lang,
      onExecuteTranscript,
      () => {
      onNotify(
        lang === 'zh'
          ? '桌面画中画需要 Chrome/Edge；已开启全局悬浮钻石。'
          : lang === 'es'
          ? 'Document PiP requiere Chrome/Edge de escritorio. Activando Diamante flotante sobre todo.'
          : 'Desktop PiP requires desktop Chrome/Edge. Activating always-on-top Floating Diamond.'
      );
      if (!floatingDiamond) onToggleFloatingDiamond();
      },
      voiceRecLang
    );
  };

  const filteredCommands = useMemo(() => {
    const q = cmdSearch.trim().toLowerCase();
    return VOICE_COMMANDS_150.filter((c) => (cmdLang === 'all' ? true : c.lang === cmdLang))
      .filter((c) => (cmdIntent === 'all' ? true : c.intent === cmdIntent))
      .filter(
        (c) =>
          !q ||
          c.phrase.toLowerCase().includes(q) ||
          c.example.toLowerCase().includes(q)
      );
  }, [cmdLang, cmdIntent, cmdSearch]);

  const countEs = VOICE_COMMANDS_150.filter((c) => c.lang === 'es').length;
  const countEn = VOICE_COMMANDS_150.filter((c) => c.lang === 'en').length;
  const countZh = VOICE_COMMANDS_150.filter((c) => c.lang === 'zh').length;

  const intentBadgeColor = (intent: string) => {
    if (intent === 'alarm') return 'text-rose-600 dark:text-rose-400';
    if (intent === 'reminder') return 'text-indigo-600 dark:text-indigo-400';
    return 'text-sky-600 dark:text-sky-400';
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || !canEdit) return;
    onHaptic();
    onExecuteTranscript(textInput.trim());
    setTextInput('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
            Brain · {t.voice.title}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--vico-text-muted)' }}>
            {t.voice.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              onHaptic();
              onToggleFloatingDiamond();
            }}
            aria-pressed={floatingDiamond}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={
              floatingDiamond
                ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'transparent' }
                : { background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }
            }
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{floatingDiamond ? t.voice.unfloatDiamond : t.voice.floatDiamond}</span>
          </button>

          <button
            type="button"
            onClick={openPiPDiamond}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
            <span>{t.voice.pipDiamond}</span>
          </button>
        </div>
      </div>

      {/* Brain Workspace Mode Tabs */}
      <div
        className="inline-flex flex-wrap gap-1 p-1 rounded-xl border max-w-full"
        style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
      >
        <button
          type="button"
          onClick={() => {
            onHaptic();
            setTab('studio');
          }}
          className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5"
          style={
            tab === 'studio'
              ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              : { color: 'var(--vico-text-muted)' }
          }
        >
          <Mic className="w-3.5 h-3.5" />
          <span>{t.voice.studioTab}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onHaptic();
            setTab('commands');
          }}
          data-testid="voice-commands-tab"
          className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer"
          style={
            tab === 'commands'
              ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              : { color: 'var(--vico-text-muted)' }
          }
        >
          {t.voice.commandsTab}
        </button>
        <button
          type="button"
          onClick={() => {
            onHaptic();
            setTab('team');
          }}
          data-testid="brain-team-tab"
          className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5"
          style={
            tab === 'team'
              ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              : { color: 'var(--vico-text-muted)' }
          }
        >
          <Users className="w-3.5 h-3.5" />
          <span>{t.nav.collab}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onHaptic();
            setTab('excel');
          }}
          data-testid="brain-excel-tab"
          className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5"
          style={
            tab === 'excel'
              ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              : { color: 'var(--vico-text-muted)' }
          }
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>{lang === 'zh' ? '电子表格' : lang === 'en' ? 'Spreadsheet' : 'Hoja de cálculo'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onHaptic();
            setTab('mindmap');
          }}
          data-testid="brain-mindmap-tab"
          className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5"
          style={
            tab === 'mindmap'
              ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              : { color: 'var(--vico-text-muted)' }
          }
        >
          <GitBranch className="w-3.5 h-3.5" />
          <span>{lang === 'zh' ? '4K 脑图' : lang === 'en' ? '4K Mind Maps' : 'Mapas 4K'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onHaptic();
            setTab('agent');
          }}
          data-testid="brain-agent-tab"
          className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5"
          style={
            tab === 'agent'
              ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              : { color: 'var(--vico-text-muted)' }
          }
        >
          <Bot className="w-3.5 h-3.5" />
          <span>{lang === 'zh' ? 'AI 专家助手' : lang === 'en' ? 'AI Agent' : 'Agente AI'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onHaptic();
            setTab('multiapi');
          }}
          data-testid="brain-multiapi-tab"
          className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5"
          style={
            tab === 'multiapi'
              ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              : { color: 'var(--vico-text-muted)' }
          }
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Multi-API</span>
        </button>
      </div>

      {tab === 'team' ? (
        <BrainTeamBlock
          t={t}
          lang={lang}
          roomId={roomId}
          userUid={userUid}
          userName={userName}
          userEmail={userEmail}
          activeRole={activeRole}
          isRoomAdmin={isRoomAdmin}
          canSendChat={activeRole !== 'viewer' || isRoomAdmin}
          messages={teamMessages}
          checkpoints={teamCheckpoints}
          callActive={callActive}
          onSendMessage={onSendTeamMessage}
          onDeleteMessage={onDeleteTeamMessage}
          onClearLocalMessages={onClearLocalTeamMessages}
          onSaveCheckpoint={onSaveTeamCheckpoint}
          onRestoreCheckpoint={onRestoreTeamCheckpoint}
          onOpenVideoCall={onOpenVideoCall}
          onNotify={onNotify}
          onHaptic={onHaptic}
        />
      ) : tab === 'multiapi' ? (
        <BrainMultiApiPanel
          lang={lang}
          config={multiApiConfig}
          airGap={airGap}
          onUpdateConfig={(next) => onUpdateMultiApi?.(next)}
          onNotify={onNotify}
          onHaptic={onHaptic}
        />
      ) : tab === 'agent' ? (
        <BrainAgentChat
          t={t}
          lang={lang}
          multiApiConfig={multiApiConfig}
          localAiConfig={localAiConfig}
          airGap={airGap}
          canEdit={canEdit}
          activeSpreadsheet={spreadsheets[0]}
          activeMindMap={mindmaps[0]}
          allSpreadsheets={spreadsheets}
          allMindMaps={mindmaps}
          messages={agentMessages}
          checkpoints={agentCheckpoints}
          agentSkills={agentSkills}
          preferredContext="auto"
          onMessagesChange={setAgentMessages}
          onAddCheckpoint={(cp) => setAgentCheckpoints((prev) => [cp, ...prev.slice(0, 14)])}
          onRestoreCheckpoint={(cp) => onRestoreBrainCheckpoint?.(cp)}
          onUpdateMultiApiConfig={(next) => onUpdateMultiApi?.(next)}
          onUpdateLocalAiConfig={onUpdateLocalAi}
          onUpdateAgentSkills={onUpdateAgentSkills}
          onSaveSpreadsheet={onSaveSpreadsheet}
          onSaveMindMap={onSaveMindMap}
          onOpenMultiApiTab={() => setTab('multiapi')}
          onNotify={onNotify}
          onHaptic={onHaptic}
        />
      ) : tab === 'excel' ? (
        <div className="space-y-3">
          {agentDrawerOpen && (
            <BrainAgentChat
              t={t}
              lang={lang}
              multiApiConfig={multiApiConfig}
              localAiConfig={localAiConfig}
              airGap={airGap}
              canEdit={canEdit}
              activeSpreadsheet={spreadsheets[0]}
              activeMindMap={mindmaps[0]}
              allSpreadsheets={spreadsheets}
              allMindMaps={mindmaps}
              messages={agentMessages}
              checkpoints={agentCheckpoints}
              agentSkills={agentSkills}
              compact
              preferredContext="spreadsheet"
              onMessagesChange={setAgentMessages}
              onAddCheckpoint={(cp) => setAgentCheckpoints((prev) => [cp, ...prev.slice(0, 14)])}
              onRestoreCheckpoint={(cp) => onRestoreBrainCheckpoint?.(cp)}
              onUpdateMultiApiConfig={(next) => onUpdateMultiApi?.(next)}
              onUpdateLocalAiConfig={onUpdateLocalAi}
              onUpdateAgentSkills={onUpdateAgentSkills}
              onSaveSpreadsheet={onSaveSpreadsheet}
              onSaveMindMap={onSaveMindMap}
              onOpenMultiApiTab={() => setTab('multiapi')}
              onNotify={onNotify}
              onHaptic={onHaptic}
            />
          )}
          <BrainSpreadsheets
            t={t}
            lang={lang}
            docs={spreadsheets}
            mindmaps={mindmaps}
            canEdit={canEdit}
            multiApiConfig={multiApiConfig}
            localAiConfig={localAiConfig}
            airGap={airGap}
            agentOpen={agentDrawerOpen}
            onToggleAgentDrawer={() => setAgentDrawerOpen((v) => !v)}
            onSaveDoc={onSaveSpreadsheet}
            onDeleteDoc={onDeleteSpreadsheet}
            onNotify={onNotify}
            onHaptic={onHaptic}
          />
        </div>
      ) : tab === 'mindmap' ? (
        <div className="space-y-3">
          {agentDrawerOpen && (
            <BrainAgentChat
              t={t}
              lang={lang}
              multiApiConfig={multiApiConfig}
              localAiConfig={localAiConfig}
              airGap={airGap}
              canEdit={canEdit}
              activeSpreadsheet={spreadsheets[0]}
              activeMindMap={mindmaps[0]}
              allSpreadsheets={spreadsheets}
              allMindMaps={mindmaps}
              messages={agentMessages}
              checkpoints={agentCheckpoints}
              agentSkills={agentSkills}
              compact
              preferredContext="mindmap"
              onMessagesChange={setAgentMessages}
              onAddCheckpoint={(cp) => setAgentCheckpoints((prev) => [cp, ...prev.slice(0, 14)])}
              onRestoreCheckpoint={(cp) => onRestoreBrainCheckpoint?.(cp)}
              onUpdateMultiApiConfig={(next) => onUpdateMultiApi?.(next)}
              onUpdateLocalAiConfig={onUpdateLocalAi}
              onUpdateAgentSkills={onUpdateAgentSkills}
              onSaveSpreadsheet={onSaveSpreadsheet}
              onSaveMindMap={onSaveMindMap}
              onOpenMultiApiTab={() => setTab('multiapi')}
              onNotify={onNotify}
              onHaptic={onHaptic}
            />
          )}
          <BrainMindMap
            t={t}
            lang={lang}
            maps={mindmaps}
            customTemplates={customMindMapTemplates}
            canEdit={canEdit}
            agentOpen={agentDrawerOpen}
            onToggleAgentDrawer={() => setAgentDrawerOpen((v) => !v)}
            onSaveMap={onSaveMindMap}
            onDeleteMap={onDeleteMindMap}
            onSaveCustomTemplate={onSaveCustomMindMapTemplate}
            onDeleteCustomTemplate={onDeleteCustomMindMapTemplate}
            onNotify={onNotify}
            onHaptic={onHaptic}
          />
        </div>
      ) : tab === 'studio' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive 3D Diamond Walkie-Talkie Stage */}
          <section className="lg:col-span-6 vico-glass rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center space-y-5">
            <div className="relative flex items-center justify-center py-4">
              {isListening && (
                <>
                  <span className="holo-sound-wave absolute w-40 h-40 rounded-full border-2 border-rose-400/60" />
                  <span
                    className="holo-sound-wave absolute w-52 h-52 rounded-full border border-sky-400/50"
                    style={{ animationDelay: '0.6s' }}
                  />
                </>
              )}

              <button
                type="button"
                disabled={!canEdit}
                onPointerDown={startHold}
                onPointerMove={moveHold}
                onPointerUp={endHold}
                onPointerCancel={endHold}
                aria-label={t.voice.holdToTalk}
                data-testid="diamond-walkie-btn"
                style={{
                  transform: `perspective(600px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) rotateZ(${tilt.rz}deg) scale(${tilt.scale})`,
                  transition: dragOriginRef.current
                    ? 'transform 45ms linear'
                    : 'transform 520ms cubic-bezier(0.22, 1.45, 0.36, 1)',
                  touchAction: 'none',
                }}
                className="relative z-10 w-40 h-40 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing select-none focus-visible:outline-2"
              >
                <DiamondCrystalSvg size={136} listening={isListening} />
              </button>
            </div>

            <div className="space-y-1">
              <p className="font-display font-bold text-lg flex items-center justify-center gap-2">
                <Mic className={`w-4 h-4 ${isListening ? 'text-rose-500 animate-pulse' : 'text-sky-500'}`} />
                <span>{isListening ? t.voice.listening : t.voice.holdToTalk}</span>
              </p>
              <p className="text-xs max-w-sm" style={{ color: 'var(--vico-text-muted)' }}>
                {liveTranscript || t.voice.dragHint}
              </p>
            </div>

            {/* Offline Text Simulator / Fallback Input */}
            <form onSubmit={handleTextSubmit} className="w-full flex gap-2 pt-2">
              <input
                type="text"
                value={textInput}
                disabled={!canEdit}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={t.voice.textFallbackPlaceholder}
                aria-label={t.voice.textFallbackPlaceholder}
                className="flex-1 px-3.5 py-2.5 rounded-xl text-sm border"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                  color: 'var(--vico-text)',
                }}
              />
              <button
                type="submit"
                disabled={!canEdit || !textInput.trim()}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
                style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{t.voice.processBtn}</span>
              </button>
            </form>

            {/* Voice Recognition Language Selector (ES / EN / Mandarin / Cantonese) */}
            <div className="w-full flex items-center justify-center gap-1.5 flex-wrap" role="group" aria-label={t.voice.voiceLangLabel}>
              <Globe className="w-3.5 h-3.5 opacity-65 shrink-0" />
              {VOICE_LANG_OPTIONS.map((opt) => {
                const active = voiceRecLang === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    data-testid={`voice-lang-${opt.value}`}
                    aria-pressed={active}
                    onClick={() => {
                      onHaptic();
                      setVoiceRecLang(opt.value);
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors"
                    style={
                      active
                        ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)', borderColor: 'transparent' }
                        : { background: 'var(--vico-surface-subtle)', color: 'var(--vico-text-muted)', borderColor: 'var(--vico-border)' }
                    }
                  >
                    {opt.label[lang]}
                  </button>
                );
              })}
            </div>
            {voiceRecLang === 'zh-HK' && (() => {
              const avail = getSpeechVoiceAvailability();
              return (
                <p
                  data-testid="voice-hk-status"
                  className="text-[11px] text-center opacity-75"
                  style={{ color: 'var(--vico-text-muted)' }}
                >
                  {avail['zh-HK']
                    ? lang === 'zh'
                      ? '已检测到系统粤语 (zh-HK) 语音 · 可在设置下载扩展词典包'
                      : lang === 'en'
                      ? 'System Cantonese (zh-HK) voice ready · Extended pack available in Settings'
                      : 'Voz cantonés (zh-HK) lista · Pack extendido verificable disponible en Ajustes'
                    : lang === 'zh'
                    ? '当前浏览器未内置 zh-HK 播报音色；离线粤语指令可用，请在设置下载「香港粤语语音扩展包」。'
                    : lang === 'en'
                    ? 'No local zh-HK TTS voice in browser; offline Cantonese NLP active. Install the HK Cantonese pack in Settings.'
                    : 'Sin voz TTS zh-HK nativa en este navegador; NLP cantonés activo. Descarga el pack HK (粵語) en Ajustes.'}
                </p>
              );
            })()}

            {/* Quick Multilingual Examples (ES / EN / Mandarin / Cantonese) */}
            <div className="flex items-center justify-center gap-2 flex-wrap text-xs">
              {[
                { text: 'crea una nota revisar presupuesto', locale: 'es-ES' },
                { text: 'set an alarm tomorrow at 7:30 run', locale: 'en-US' },
                { text: '提醒我 15分钟后 喝水', locale: 'zh-CN' },
                { text: '唔該較個鬧鐘 聽朝七點半 跑步', locale: 'zh-HK' },
              ].map((sample) => (
                <button
                  key={sample.text}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => {
                    onHaptic();
                    onExecuteTranscript(sample.text, sample.locale);
                  }}
                  className="px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer hover:opacity-80 disabled:opacity-45"
                  style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                >
                  “{sample.text}”
                </button>
              ))}
            </div>

            {/* Dual Confirmation Card (IndexedDB + TTS) */}
            {lastResult && (
              <div
                data-testid="voice-confirmation-card"
                className="w-full text-left p-4 rounded-xl border space-y-1.5"
                style={{
                  background: 'var(--vico-accent-soft)',
                  borderColor: 'var(--vico-border-strong)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    {lastResult.intent === 'unknown'
                      ? t.voice.unknownCommand
                      : `${t.voice.createdConfirmation} · ${lastResult.intent.toUpperCase()} (${lastResult.lang.toUpperCase()})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakConfirmation(lastResult.spokenConfirmation, lastResult.lang, lastResult.speechLocale)}
                    className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{t.voice.ttsReplay}</span>
                  </button>
                </div>
                <p className="text-sm font-bold">{lastResult.title}</p>
                <p className="text-xs opacity-80">{lastResult.spokenConfirmation}</p>
              </div>
            )}
          </section>

          {/* Voice History Log */}
          <section className="lg:col-span-6 vico-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-display font-bold text-lg">
              {t.voice.recentLogs} ({logs.length})
            </h2>
            {logs.length === 0 ? (
              <p className="text-sm py-10 text-center" style={{ color: 'var(--vico-text-muted)' }}>
                {t.voice.noLogs}
              </p>
            ) : (
              <div className="divide-y max-h-[460px] overflow-y-auto pr-1" style={{ borderColor: 'var(--vico-border)' }}>
                {logs.map((log) => (
                  <div key={log.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-semibold ${intentBadgeColor(log.intent)}`}>
                        {log.intent} · {log.lang.toUpperCase()}
                      </span>
                      <span className="font-mono-code opacity-55 tabular-nums">
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-sm font-semibold">{log.extractedTitle}</p>
                    <p className="text-xs opacity-70">
                      “{log.transcript}”
                      {log.extractedDateTime ? ` → ${log.extractedDateTime.replace('T', ' ')}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Dedicated 150-Command Multilingual NLP Dictionary Tab */
        <section className="vico-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <p className="text-sm" style={{ color: 'var(--vico-text-muted)' }}>
              {t.voice.commandsIntro}
            </p>
            <span className="font-mono-code text-xs font-bold tabular-nums" style={{ color: 'var(--vico-accent)' }}>
              ES {countEs} · EN {countEn} · ZH {countZh} = {VOICE_COMMANDS_150.length}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="search"
                value={cmdSearch}
                onChange={(e) => setCmdSearch(e.target.value)}
                placeholder={t.search}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl text-xs sm:text-sm border"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                  color: 'var(--vico-text)',
                }}
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Language filter */}
              <div className="flex p-0.5 rounded-xl border text-xs" style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}>
                {(['all', 'es', 'en', 'zh'] as const).map((lc) => (
                  <button
                    key={lc}
                    type="button"
                    onClick={() => setCmdLang(lc)}
                    className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                    style={
                      cmdLang === lc
                        ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                        : { color: 'var(--vico-text-muted)' }
                    }
                  >
                    {lc === 'all' ? `${t.all} (150)` : lc === 'zh' ? '中文 (50)' : `${lc.toUpperCase()} (50)`}
                  </button>
                ))}
              </div>

              {/* Intent filter */}
              <div className="flex p-0.5 rounded-xl border text-xs" style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}>
                {(['all', 'note', 'reminder', 'alarm'] as const).map((it) => (
                  <button
                    key={it}
                    type="button"
                    onClick={() => setCmdIntent(it)}
                    className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer capitalize"
                    style={
                      cmdIntent === it
                        ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                        : { color: 'var(--vico-text-muted)' }
                    }
                  >
                    {it === 'all'
                      ? t.all
                      : it === 'note'
                      ? t.voice.intentNote
                      : it === 'reminder'
                      ? t.voice.intentReminder
                      : t.voice.intentAlarm}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
            {filteredCommands.map((cmd, idx) => (
              <div
                key={cmd.id}
                className="p-3 rounded-xl border flex items-start justify-between gap-2"
                style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] opacity-65 flex items-center gap-1.5">
                    <span className="font-mono-code tabular-nums">#{idx + 1}</span>
                    <span>·</span>
                    <span className="font-semibold uppercase">{cmd.lang}</span>
                    <span>·</span>
                    <span className={`font-semibold ${intentBadgeColor(cmd.intent)}`}>
                      {cmd.intent === 'note'
                        ? t.voice.intentNote
                        : cmd.intent === 'reminder'
                        ? t.voice.intentReminder
                        : t.voice.intentAlarm}
                    </span>
                  </div>
                  <p className="text-sm font-bold mt-0.5 break-words">{cmd.phrase}</p>
                  <p className="text-[11px] opacity-75 mt-0.5 break-words">{cmd.example}</p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      onHaptic();
                      onExecuteTranscript(cmd.example);
                      setTab('studio');
                    }}
                    aria-label={`${t.voice.tryCommand} ${cmd.phrase}`}
                    className="p-1.5 rounded-lg border hover:opacity-80 cursor-pointer shrink-0"
                    style={{ borderColor: 'var(--vico-border)' }}
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

interface FloatingDiamondWidgetProps {
  visible: boolean;
  lang: LangCode;
  canEdit: boolean;
  onExecuteTranscript: (transcript: string, speechLocale?: string) => void;
  onOpenVoiceSection: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
  onHaptic: () => void;
}

export const FloatingDiamondWidget: React.FC<FloatingDiamondWidgetProps> = ({
  visible,
  lang,
  canEdit,
  onExecuteTranscript,
  onOpenVoiceSection,
  onNotify,
  onClose,
  onHaptic,
}) => {
  const [listening, setListening] = useState(false);
  const [rot, setRot] = useState(0);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [voiceRecLang, setVoiceRecLang] = useSyncedVoiceLang();
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);
  const startPtrRef = useRef<{ clientX: number; clientY: number; origX: number; origY: number } | null>(null);
  const movedRef = useRef(false);
  const spokenRef = useRef('');

  const spokenExecutedRef = useRef(false);
  const holdingRef = useRef(false);

  if (!visible) return null;

  const activeLocale = resolveSpeechRecognitionLang(voiceRecLang, lang);
  const cycleVoiceLang = () => {
    onHaptic();
    const order: VoiceRecognitionLang[] = ['auto', 'es-ES', 'en-US', 'zh-CN', 'zh-HK'];
    const idx = order.indexOf(voiceRecLang);
    const next = order[(idx + 1) % order.length];
    setVoiceRecLang(next);
    const opt = VOICE_LANG_OPTIONS.find((o) => o.value === next);
    if (opt) onNotify(`🎙 ${opt.label[lang]}`);
  };
  const currentShort = VOICE_LANG_OPTIONS.find((o) => o.value === voiceRecLang)?.shortLabel || 'AUTO';

  const stopHolding = (allowOpenSection: boolean) => {
    holdingRef.current = false;
    const wasMoved = movedRef.current;
    startPtrRef.current = null;
    setRot(0);
    setListening(false);
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    recRef.current = null;
    stopAudioRef.current?.();
    stopAudioRef.current = null;

    if (spokenRef.current && !spokenExecutedRef.current) {
      spokenExecutedRef.current = true;
      onExecuteTranscript(spokenRef.current, activeLocale);
    } else if (allowOpenSection && !wasMoved && !spokenRef.current) {
      onOpenVoiceSection();
    }
  };

  return (
    <div
      data-testid="floating-diamond-widget"
      style={
        pos
          ? { left: `${pos.x}px`, top: `${pos.y}px` }
          : { left: '16px', bottom: '96px' }
      }
      className="fixed z-[75] flex items-center gap-1.5 select-none"
    >
      <button
        type="button"
        disabled={!canEdit}
        onPointerDown={async (e) => {
          onHaptic();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
          startPtrRef.current = {
            clientX: e.clientX,
            clientY: e.clientY,
            origX: rect.left,
            origY: rect.top,
          };
          movedRef.current = false;
          holdingRef.current = true;
          setListening(true);
          spokenRef.current = '';
          spokenExecutedRef.current = false;

          stopAudioRef.current?.();
          const cleanup = await startNoiseSuppressedMicStream();
          if (!holdingRef.current) {
            cleanup();
            return;
          }
          stopAudioRef.current = cleanup;

          const rec = createSpeechRecognition(lang, undefined, voiceRecLang);
          if (rec) {
            recRef.current = rec;
            rec.onresult = (ev) => {
              let out = '';
              for (let i = 0; i < ev.results.length; i++) out += (ev.results[i][0]?.transcript || '') + ' ';
              spokenRef.current = out.trim();
            };
            rec.onend = () => {
              const t = spokenRef.current.trim();
              if (t && !spokenExecutedRef.current) {
                spokenExecutedRef.current = true;
                onExecuteTranscript(t, activeLocale);
              }
            };
            rec.onerror = (ev) => {
              if (ev.error === 'network') {
                onNotify(
                  lang === 'zh'
                    ? '离线语音受限，可在语音工作室输入文本指令'
                    : lang === 'es'
                    ? 'Dictado requiere red; usa texto offline en Voz AI'
                    : 'Speech dictation needs network; use offline text in Voice AI'
                );
              } else if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed' || ev.error === 'audio-capture') {
                onNotify(
                  lang === 'zh'
                    ? '请开启麦克风权限'
                    : lang === 'es'
                    ? 'Permite el micrófono para dictar'
                    : 'Allow microphone permission to dictate'
                );
              }
            };
            try {
              rec.start();
            } catch {
              // ignore
            }
          }
        }}
        onPointerMove={(e) => {
          if (!startPtrRef.current) return;
          const dx = e.clientX - startPtrRef.current.clientX;
          const dy = e.clientY - startPtrRef.current.clientY;
          if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
            movedRef.current = true;
          }
          setRot(Math.max(-24, Math.min(24, dx * 0.35)));
          const nextX = Math.max(8, Math.min(window.innerWidth - 92, startPtrRef.current.origX + dx));
          const nextY = Math.max(72, Math.min(window.innerHeight - 92, startPtrRef.current.origY + dy));
          setPos({ x: nextX, y: nextY });
        }}
        onPointerUp={() => stopHolding(true)}
        onPointerCancel={() => stopHolding(false)}
        aria-label="Floating Diamond Voice Walkie-Talkie"
        style={{
          transform: `rotate(${rot}deg) scale(${listening ? 1.12 : 1})`,
          transition: startPtrRef.current === null ? 'transform 420ms cubic-bezier(0.22,1.45,0.36,1)' : 'none',
          touchAction: 'none',
        }}
        className="w-14 h-14 rounded-full vico-glass-strong flex items-center justify-center shadow-2xl cursor-grab active:cursor-grabbing"
      >
        <DiamondCrystalSvg size={44} listening={listening} />
      </button>

      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={cycleVoiceLang}
          data-testid="floating-diamond-lang-btn"
          aria-label="Switch voice language (ES / EN / Mandarin / Cantonese)"
          title={VOICE_LANG_OPTIONS.find((o) => o.value === voiceRecLang)?.label[lang] || 'AUTO'}
          className="px-1.5 h-6 rounded-full vico-glass-strong flex items-center justify-center text-[9px] font-bold tracking-tight cursor-pointer hover:opacity-80 whitespace-nowrap"
        >
          {currentShort}
        </button>
        <button
          type="button"
          onClick={() => {
            onHaptic();
            void launchDesktopVoicePiP(
              lang,
              onExecuteTranscript,
              () => {
                onNotify(
                  lang === 'zh'
                    ? '桌面画中画需要 Chrome/Edge'
                    : lang === 'es'
                    ? 'Document PiP disponible en Chrome/Edge de escritorio'
                    : 'Desktop PiP is available on Chrome/Edge desktop'
                );
              },
              voiceRecLang
            );
          }}
          aria-label="Open Diamond in OS Desktop PiP"
          title="Desktop PiP"
          className="w-6 h-6 rounded-full vico-glass-strong flex items-center justify-center text-xs cursor-pointer hover:opacity-80"
        >
          <PictureInPicture2 className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close floating diamond"
          className="w-6 h-6 rounded-full vico-glass-strong flex items-center justify-center text-xs cursor-pointer hover:opacity-80"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
