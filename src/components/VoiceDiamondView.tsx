import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Layers,
  Mic,
  PictureInPicture2,
  Play,
  Search,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import type { LangCode, VoiceLog } from '../types';
import type { Translations } from '../data/i18n';
import {
  VOICE_COMMANDS_150,
  speakConfirmation,
  type ParsedVoiceCommand,
  type VoiceIntent,
} from '../utils/nlp';
import { DiamondCrystalSvg } from './VicoLogo';

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function createSpeechRecognition(lang: LangCode): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'es-ES';
  rec.continuous = false;
  rec.interimResults = true;
  return rec;
}

interface VoiceDiamondViewProps {
  t: Translations;
  lang: LangCode;
  logs: VoiceLog[];
  floatingDiamond: boolean;
  canEdit: boolean;
  lastResult: ParsedVoiceCommand | null;
  onExecuteTranscript: (transcript: string) => void;
  onToggleFloatingDiamond: () => void;
  onHaptic: () => void;
  onNotify: (msg: string) => void;
}

export const VoiceDiamondView: React.FC<VoiceDiamondViewProps> = ({
  t,
  lang,
  logs,
  floatingDiamond,
  canEdit,
  lastResult,
  onExecuteTranscript,
  onToggleFloatingDiamond,
  onHaptic,
  onNotify,
}) => {
  const [tab, setTab] = useState<'studio' | 'commands'>('studio');
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [textInput, setTextInput] = useState('');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, rz: 0, scale: 1 });

  // Dictionary filters
  const [cmdLang, setCmdLang] = useState<'all' | LangCode>('all');
  const [cmdIntent, setCmdIntent] = useState<'all' | VoiceIntent>('all');
  const [cmdSearch, setCmdSearch] = useState('');

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const transcriptRef = useRef('');

  const startHold = (e: React.PointerEvent) => {
    if (!canEdit) return;
    onHaptic();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
    setTilt({ rx: 4, ry: 0, rz: 0, scale: 1.07 });
    setIsListening(true);
    setLiveTranscript('');
    transcriptRef.current = '';

    const rec = createSpeechRecognition(lang);
    if (rec) {
      recRef.current = rec;
      rec.onresult = (ev) => {
        let joined = '';
        for (let i = 0; i < ev.results.length; i++) {
          joined += ev.results[i][0]?.transcript || '';
        }
        transcriptRef.current = joined.trim();
        setLiveTranscript(joined.trim());
      };
      rec.onerror = () => {
        // Ignore mic permission error cleanly; user can use text simulator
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
    // Slight responsive spring rotation left / right when nudging or sliding
    const ry = Math.max(-28, Math.min(28, dx * 0.35));
    const rz = Math.max(-18, Math.min(18, dx * 0.16));
    const rx = Math.max(-18, Math.min(18, -dy * 0.25));
    setTilt({ rx, ry, rz, scale: isListening ? 1.08 : 1.03 });
  };

  const endHold = () => {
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

    const spoken = transcriptRef.current.trim();
    if (spoken) {
      onExecuteTranscript(spoken);
      setLiveTranscript('');
    }
  };

  const openPiPDiamond = async () => {
    onHaptic();
    if (window.documentPictureInPicture?.requestWindow) {
      try {
        const pip = await window.documentPictureInPicture.requestWindow({ width: 240, height: 240 });
        pip.document.body.style.margin = '0';
        pip.document.body.style.height = '100vh';
        pip.document.body.style.display = 'grid';
        pip.document.body.style.placeItems = 'center';
        pip.document.body.style.background = '#090e1a';
        pip.document.body.style.color = '#e0f2fe';
        pip.document.body.style.fontFamily = 'system-ui, sans-serif';
        const btn = pip.document.createElement('button');
        btn.textContent = '◆ VICO Voice';
        btn.style.cssText =
          'padding:18px 24px;border-radius:20px;border:1px solid #38bdf8;background:linear-gradient(135deg,#06b6d4,#4f46e5);color:#fff;font-weight:700;cursor:pointer;font-size:15px;';
        btn.onclick = () => {
          const sample =
            lang === 'zh'
              ? '创建笔记 桌面悬浮语音记录'
              : lang === 'en'
                ? 'create a note desktop floating voice memo'
                : 'crea una nota apunte rápido desde PiP';
          onExecuteTranscript(sample);
        };
        pip.document.body.appendChild(btn);
        return;
      } catch {
        // fall through
      }
    }
    onNotify('Document PiP requiere Chrome/Edge de escritorio. Activando Diamante flotante sobre la app.');
    if (!floatingDiamond) onToggleFloatingDiamond();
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
            {t.voice.title}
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

      {/* Mode Tabs */}
      <div
        className="inline-flex p-1 rounded-xl border"
        style={{ background: 'var(--vico-surface)', borderColor: 'var(--vico-border)' }}
      >
        <button
          type="button"
          onClick={() => {
            onHaptic();
            setTab('studio');
          }}
          className="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer"
          style={
            tab === 'studio'
              ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              : { color: 'var(--vico-text-muted)' }
          }
        >
          {t.voice.studioTab}
        </button>
        <button
          type="button"
          onClick={() => {
            onHaptic();
            setTab('commands');
          }}
          data-testid="voice-commands-tab"
          className="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer"
          style={
            tab === 'commands'
              ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
              : { color: 'var(--vico-text-muted)' }
          }
        >
          {t.voice.commandsTab}
        </button>
      </div>

      {tab === 'studio' ? (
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

            {/* Quick Trilingual Examples */}
            <div className="flex items-center justify-center gap-2 flex-wrap text-xs">
              {[
                'crea una nota revisar presupuesto',
                'set an alarm tomorrow at 7:30 run',
                '提醒我 15分钟后 喝水',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => {
                    onHaptic();
                    onExecuteTranscript(sample);
                  }}
                  className="px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer hover:opacity-80 disabled:opacity-45"
                  style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface-subtle)' }}
                >
                  “{sample}”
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
                    onClick={() => speakConfirmation(lastResult.spokenConfirmation, lastResult.lang)}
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
                    {it === 'all' ? t.all : it}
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
                    <span className={`font-semibold ${intentBadgeColor(cmd.intent)}`}>{cmd.intent}</span>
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
  onExecuteTranscript: (transcript: string) => void;
  onOpenVoiceSection: () => void;
  onClose: () => void;
  onHaptic: () => void;
}

export const FloatingDiamondWidget: React.FC<FloatingDiamondWidgetProps> = ({
  visible,
  lang,
  canEdit,
  onExecuteTranscript,
  onOpenVoiceSection,
  onClose,
  onHaptic,
}) => {
  const [listening, setListening] = useState(false);
  const [rot, setRot] = useState(0);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const startXRef = useRef<number | null>(null);
  const spokenRef = useRef('');

  if (!visible) return null;

  return (
    <div className="fixed left-4 bottom-24 z-50 flex items-center gap-1.5">
      <button
        type="button"
        disabled={!canEdit}
        onPointerDown={(e) => {
          onHaptic();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          startXRef.current = e.clientX;
          setListening(true);
          spokenRef.current = '';
          const rec = createSpeechRecognition(lang);
          if (rec) {
            recRef.current = rec;
            rec.onresult = (ev) => {
              let out = '';
              for (let i = 0; i < ev.results.length; i++) out += ev.results[i][0]?.transcript || '';
              spokenRef.current = out.trim();
            };
            try {
              rec.start();
            } catch {
              // ignore
            }
          }
        }}
        onPointerMove={(e) => {
          if (startXRef.current === null) return;
          setRot(Math.max(-24, Math.min(24, (e.clientX - startXRef.current) * 0.4)));
        }}
        onPointerUp={() => {
          startXRef.current = null;
          setRot(0);
          setListening(false);
          try {
            recRef.current?.stop();
          } catch {
            // ignore
          }
          if (spokenRef.current) {
            onExecuteTranscript(spokenRef.current);
          } else {
            onOpenVoiceSection();
          }
        }}
        aria-label="Floating Diamond Voice Walkie-Talkie"
        style={{
          transform: `rotate(${rot}deg) scale(${listening ? 1.12 : 1})`,
          transition: startXRef.current === null ? 'transform 420ms cubic-bezier(0.22,1.45,0.36,1)' : 'none',
          touchAction: 'none',
        }}
        className="w-14 h-14 rounded-full vico-glass-strong flex items-center justify-center shadow-2xl cursor-pointer"
      >
        <DiamondCrystalSvg size={44} listening={listening} />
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
  );
};
