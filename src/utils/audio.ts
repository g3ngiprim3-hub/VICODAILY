/**
 * Base64 WAV PCM Synthesizer & Web Audio Engine
 * - 10 gentle, elegant polyphonic tones for alarms & reminders (generated as valid data:audio/wav;base64,...)
 * - 5 subtle haptic UI click sounds (data:audio/wav;base64,...)
 * - Custom uploaded audio / pasted Base64 validation & playback
 */

import type { CustomHapticSound, LangCode } from '../types';

export interface AlarmToneDef {
  id: string;
  name: Record<LangCode, string>;
  character: Record<LangCode, string>;
  notes: Array<{ freq: number; start: number; dur: number; amp: number; harmonic?: number }>;
  durationSec: number;
}

export const ALARM_TONES: AlarmToneDef[] = [
  {
    id: 'crystal_chime',
    name: { es: 'Campanas Cristalinas', en: 'Crystal Chimes', zh: '水晶风铃' },
    character: { es: 'Brillante y sereno', en: 'Bright & serene', zh: '清澈宁静' },
    durationSec: 2.6,
    notes: [
      { freq: 523.25, start: 0.0, dur: 1.1, amp: 0.24, harmonic: 2 },
      { freq: 659.25, start: 0.28, dur: 1.1, amp: 0.22, harmonic: 2 },
      { freq: 783.99, start: 0.56, dur: 1.2, amp: 0.22, harmonic: 3 },
      { freq: 1046.5, start: 0.88, dur: 1.5, amp: 0.20, harmonic: 2 },
    ],
  },
  {
    id: 'ambient_harp',
    name: { es: 'Arpa Ambiental', en: 'Ambient Harp', zh: '空灵竖琴' },
    character: { es: 'Arpegio cálido', en: 'Warm arpeggio', zh: '温暖琶音' },
    durationSec: 2.8,
    notes: [
      { freq: 329.63, start: 0.0, dur: 1.6, amp: 0.22, harmonic: 2 },
      { freq: 392.0, start: 0.18, dur: 1.5, amp: 0.20, harmonic: 2 },
      { freq: 493.88, start: 0.36, dur: 1.4, amp: 0.20, harmonic: 2 },
      { freq: 587.33, start: 0.54, dur: 1.5, amp: 0.18, harmonic: 2 },
      { freq: 783.99, start: 0.72, dur: 1.8, amp: 0.16, harmonic: 2 },
    ],
  },
  {
    id: 'zen_pulse',
    name: { es: 'Pulso Zen', en: 'Zen Pulse', zh: '禅意脉冲' },
    character: { es: 'Cuenco meditativo', en: 'Meditative bowl', zh: '钵音冥想' },
    durationSec: 2.8,
    notes: [
      { freq: 261.63, start: 0.0, dur: 2.5, amp: 0.26, harmonic: 1.5 },
      { freq: 392.0, start: 0.04, dur: 2.4, amp: 0.18, harmonic: 2 },
      { freq: 523.25, start: 0.9, dur: 1.8, amp: 0.14, harmonic: 2 },
    ],
  },
  {
    id: 'aurora_glass',
    name: { es: 'Aurora de Vidrio', en: 'Aurora Glass', zh: '极光玻璃' },
    character: { es: 'Acorde etéreo', en: 'Ethereal chord', zh: '空灵和弦' },
    durationSec: 2.6,
    notes: [
      { freq: 440.0, start: 0.0, dur: 1.8, amp: 0.18, harmonic: 2 },
      { freq: 554.37, start: 0.12, dur: 1.8, amp: 0.16, harmonic: 2 },
      { freq: 659.25, start: 0.24, dur: 1.8, amp: 0.16, harmonic: 2 },
      { freq: 880.0, start: 0.7, dur: 1.7, amp: 0.15, harmonic: 2 },
    ],
  },
  {
    id: 'morning_dew',
    name: { es: 'Rocío Matinal', en: 'Morning Dew', zh: '晨露轻响' },
    character: { es: 'Gotas suaves', en: 'Soft droplets', zh: '柔和露珠' },
    durationSec: 2.4,
    notes: [
      { freq: 587.33, start: 0.0, dur: 0.65, amp: 0.22, harmonic: 2 },
      { freq: 739.99, start: 0.35, dur: 0.75, amp: 0.20, harmonic: 2 },
      { freq: 880.0, start: 0.72, dur: 0.9, amp: 0.19, harmonic: 2 },
      { freq: 1174.66, start: 1.15, dur: 1.1, amp: 0.16, harmonic: 2 },
    ],
  },
  {
    id: 'nordic_kalimba',
    name: { es: 'Kalimba Nórdica', en: 'Nordic Kalimba', zh: '北欧拇指琴' },
    character: { es: 'Dulce y orgánico', en: 'Sweet & organic', zh: '清甜自然' },
    durationSec: 2.5,
    notes: [
      { freq: 392.0, start: 0.0, dur: 0.7, amp: 0.24, harmonic: 2.9 },
      { freq: 493.88, start: 0.22, dur: 0.7, amp: 0.22, harmonic: 2.9 },
      { freq: 587.33, start: 0.44, dur: 0.8, amp: 0.20, harmonic: 2.9 },
      { freq: 493.88, start: 0.74, dur: 0.7, amp: 0.20, harmonic: 2.9 },
      { freq: 783.99, start: 1.0, dur: 1.2, amp: 0.18, harmonic: 2.9 },
    ],
  },
  {
    id: 'velvet_piano',
    name: { es: 'Piano Terciopelo', en: 'Velvet Piano', zh: '丝绒钢琴' },
    character: { es: 'Cadencia elegante', en: 'Elegant cadence', zh: '优雅旋律' },
    durationSec: 2.8,
    notes: [
      { freq: 349.23, start: 0.0, dur: 1.2, amp: 0.20, harmonic: 2 },
      { freq: 440.0, start: 0.0, dur: 1.2, amp: 0.18, harmonic: 2 },
      { freq: 523.25, start: 0.55, dur: 1.4, amp: 0.20, harmonic: 2 },
      { freq: 659.25, start: 1.1, dur: 1.5, amp: 0.19, harmonic: 2 },
    ],
  },
  {
    id: 'silk_marimba',
    name: { es: 'Marimba de Seda', en: 'Silk Marimba', zh: '丝滑马林巴' },
    character: { es: 'Rítmico y ligero', en: 'Light & rhythmic', zh: '轻快律动' },
    durationSec: 2.2,
    notes: [
      { freq: 523.25, start: 0.0, dur: 0.45, amp: 0.26 },
      { freq: 659.25, start: 0.22, dur: 0.45, amp: 0.24 },
      { freq: 587.33, start: 0.44, dur: 0.45, amp: 0.24 },
      { freq: 783.99, start: 0.66, dur: 0.8, amp: 0.24 },
      { freq: 659.25, start: 1.15, dur: 0.85, amp: 0.22 },
    ],
  },
  {
    id: 'horizon_pad',
    name: { es: 'Brisa Horizonte', en: 'Horizon Breeze', zh: '地平线微风' },
    character: { es: 'Envolvente suave', en: 'Soft enveloping', zh: '轻柔环绕' },
    durationSec: 3.0,
    notes: [
      { freq: 293.66, start: 0.0, dur: 2.6, amp: 0.19, harmonic: 2 },
      { freq: 440.0, start: 0.15, dur: 2.5, amp: 0.16, harmonic: 2 },
      { freq: 587.33, start: 0.4, dur: 2.3, amp: 0.14, harmonic: 2 },
      { freq: 659.25, start: 0.9, dur: 1.9, amp: 0.12, harmonic: 2 },
    ],
  },
  {
    id: 'starlight_celesta',
    name: { es: 'Celesta Estelar', en: 'Starlight Celesta', zh: '星光钢片琴' },
    character: { es: 'Destello limpio', en: 'Crisp sparkle', zh: '纯净星辉' },
    durationSec: 2.6,
    notes: [
      { freq: 783.99, start: 0.0, dur: 0.9, amp: 0.20, harmonic: 2 },
      { freq: 987.77, start: 0.25, dur: 0.9, amp: 0.18, harmonic: 2 },
      { freq: 1174.66, start: 0.5, dur: 1.1, amp: 0.16, harmonic: 2 },
      { freq: 1567.98, start: 0.85, dur: 1.4, amp: 0.12, harmonic: 2 },
    ],
  },
];

export interface BuiltInHapticDef {
  id: string;
  name: Record<LangCode, string>;
  freqStart: number;
  freqEnd: number;
  durationSec: number;
  amp: number;
}

export const BUILTIN_HAPTICS: BuiltInHapticDef[] = [
  {
    id: 'haptic_glass',
    name: { es: 'Cristal Suave', en: 'Soft Glass', zh: '轻柔水晶' },
    freqStart: 920,
    freqEnd: 640,
    durationSec: 0.048,
    amp: 0.18,
  },
  {
    id: 'haptic_switch',
    name: { es: 'Snap Consola', en: 'Console Snap', zh: '掌机轻扣' },
    freqStart: 540,
    freqEnd: 1120,
    durationSec: 0.055,
    amp: 0.22,
  },
  {
    id: 'haptic_drop',
    name: { es: 'Gota Silenciosa', en: 'Quiet Droplet', zh: '静谧水滴' },
    freqStart: 420,
    freqEnd: 780,
    durationSec: 0.065,
    amp: 0.19,
  },
  {
    id: 'haptic_wood',
    name: { es: 'Toque Madera', en: 'Warm Wood', zh: '温润木击' },
    freqStart: 310,
    freqEnd: 190,
    durationSec: 0.042,
    amp: 0.24,
  },
  {
    id: 'haptic_pulse',
    name: { es: 'Pulso Seda', en: 'Silk Pulse', zh: '丝滑脉冲' },
    freqStart: 680,
    freqEnd: 510,
    durationSec: 0.05,
    amp: 0.16,
  },
];

function encodeWavBase64(samples: Float32Array, sampleRate = 22050): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const base64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return `data:audio/wav;base64,${base64}`;
}

const toneCache = new Map<string, string>();
const hapticCache = new Map<string, string>();

export function getAlarmToneBase64(toneId: string): string {
  const cached = toneCache.get(toneId);
  if (cached) return cached;

  const def = ALARM_TONES.find((t) => t.id === toneId) || ALARM_TONES[0];
  const sampleRate = 22050;
  const total = Math.floor(def.durationSec * sampleRate);
  const samples = new Float32Array(total);

  for (const note of def.notes) {
    const startIdx = Math.floor(note.start * sampleRate);
    const durSamples = Math.floor(note.dur * sampleRate);
    const attack = Math.min(Math.floor(0.028 * sampleRate), durSamples);
    for (let i = 0; i < durSamples && startIdx + i < total; i++) {
      const t = i / sampleRate;
      const env =
        i < attack
          ? i / attack
          : Math.exp(-3.4 * ((i - attack) / Math.max(1, durSamples - attack)));
      let val = Math.sin(2 * Math.PI * note.freq * t);
      if (note.harmonic) {
        val += 0.28 * Math.sin(2 * Math.PI * note.freq * note.harmonic * t) * Math.exp(-5 * t);
      }
      samples[startIdx + i] += val * note.amp * env;
    }
  }

  const uri = encodeWavBase64(samples, sampleRate);
  toneCache.set(toneId, uri);
  return uri;
}

export function getHapticBase64(hapticId: string): string {
  const cached = hapticCache.get(hapticId);
  if (cached) return cached;

  const def = BUILTIN_HAPTICS.find((h) => h.id === hapticId) || BUILTIN_HAPTICS[0];
  const sampleRate = 22050;
  const total = Math.floor(def.durationSec * sampleRate);
  const samples = new Float32Array(total);

  let phase = 0;
  for (let i = 0; i < total; i++) {
    const progress = i / total;
    const freq = def.freqStart + (def.freqEnd - def.freqStart) * progress;
    phase += (2 * Math.PI * freq) / sampleRate;
    const env = Math.sin(Math.min(1, progress * 10) * (Math.PI / 2)) * Math.exp(-7 * progress);
    samples[i] = Math.sin(phase) * def.amp * env;
  }

  const uri = encodeWavBase64(samples, sampleRate);
  hapticCache.set(hapticId, uri);
  return uri;
}

let activeAudioEl: HTMLAudioElement | null = null;

export function stopAlarmTone() {
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
}

export function playAlarmTone(toneId: string, loop = false): void {
  if (typeof window === 'undefined') return;
  stopAlarmTone();
  try {
    const uri = getAlarmToneBase64(toneId);
    const audio = new Audio(uri);
    audio.loop = loop;
    audio.volume = 0.72;
    activeAudioEl = audio;
    audio.play().catch(() => {
      // Autoplay blocked in headless or before gesture
    });
  } catch {
    // Fallback silent
  }
}

export function playHapticClick(
  enabled: boolean,
  hapticId: string,
  customSounds: CustomHapticSound[] = []
): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const custom = customSounds.find((s) => s.id === hapticId);
    const uri = custom ? custom.dataUrl : getHapticBase64(hapticId);
    const audio = new Audio(uri);
    audio.volume = 0.45;
    audio.play().catch(() => undefined);
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate(8);
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
}

export function normalizeBase64Audio(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^data:audio\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed.replace(/\s+/g, '');
  }
  const clean = trimmed.replace(/\s+/g, '');
  if (clean.length >= 16 && /^[A-Za-z0-9+/=]+$/.test(clean)) {
    return `data:audio/wav;base64,${clean}`;
  }
  return null;
}

let pageTurnCache: string | null = null;

/**
 * Generates a realistic, soft paper page-turn WAV encoded as a Base64 data URI.
 */
export function getPageTurnBase64(): string {
  if (pageTurnCache) return pageTurnCache;
  const sampleRate = 22050;
  const durationSec = 0.24;
  const total = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(total);

  // Deterministic pseudo-random generator for reproducible paper grain texture
  let seed = 133791;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  let prev1 = 0;
  let prev2 = 0;
  for (let i = 0; i < total; i++) {
    const p = i / total;
    // Two soft friction crests: initial lift + crisp settle
    const crestA = Math.exp(-Math.pow((p - 0.22) / 0.14, 2));
    const crestB = Math.exp(-Math.pow((p - 0.68) / 0.16, 2));
    const envelope = Math.sin(Math.min(1, p * 6) * (Math.PI / 2)) * (0.65 * crestA + 0.9 * crestB) * (1 - p * 0.25);

    const white = nextRand();
    // Band-shaped soft paper brush
    const low = 0.72 * prev1 + 0.28 * white;
    const band = low - 0.55 * prev2;
    prev2 = prev1;
    prev1 = low;

    // Subtle paper resonance harmonic
    const rustle = Math.sin(2 * Math.PI * (340 + p * 420) * (i / sampleRate)) * 0.06;
    samples[i] = Math.max(-1, Math.min(1, (band * 0.58 + rustle) * envelope * 0.68));
  }

  pageTurnCache = encodeWavBase64(samples, sampleRate);
  return pageTurnCache;
}

export function playPageTurnSound(enabled = true, volume = 0.55): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const uri = getPageTurnBase64();
    const audio = new Audio(uri);
    audio.volume = Math.max(0, Math.min(1, volume));
    audio.play().catch(() => undefined);
  } catch {
    // ignore headless/autoplay blocks
  }
}

/**
 * Soft, pleasant Web Audio API chime when a local AI model finishes downloading (100%).
 */
export function playDownloadCompleteChime(muted = false, volume = 0.6): void {
  if (muted || volume <= 0 || typeof window === 'undefined') return;
  try {
    const w = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctx = w.AudioContext || w.webkitAudioContext;
    if (!Ctx) return;

    const ctx = new Ctx();
    const now = ctx.currentTime;
    const gainMaster = ctx.createGain();
    const safeVol = Math.max(0.02, Math.min(1, volume)) * 0.24;
    gainMaster.gain.setValueAtTime(safeVol, now);
    gainMaster.connect(ctx.destination);

    const notes = [
      { freq: 523.25, delay: 0.0, dur: 0.55 },
      { freq: 659.25, delay: 0.11, dur: 0.6 },
      { freq: 783.99, delay: 0.22, dur: 0.72 },
      { freq: 1046.5, delay: 0.34, dur: 0.95 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      gain.gain.setValueAtTime(0.0001, now + n.delay);
      gain.gain.exponentialRampToValueAtTime(1, now + n.delay + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
      osc.connect(gain);
      gain.connect(gainMaster);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.dur + 0.05);
    }

    setTimeout(() => {
      ctx.close().catch(() => undefined);
    }, 1800);
  } catch {
    // Ignore unsupported audio contexts
  }
}

