import type {
  AlarmItem,
  AppSection,
  AppSettings,
  Collaborator,
  LangCode,
  LinkItem,
  NoteItem,
  ReminderItem,
  RssArticle,
  RssFeed,
  SandboxApp,
  SandboxCheckpoint,
} from '../types';
import { formatLocalDateKey } from '../utils/core';
import { DEFAULT_LOCAL_AI_CONFIG } from '../utils/localAi';

import crystalBannerUrl from '../assets/images/vico_banner_crystal_1796629724869.jpg';
import oledBannerUrl from '../assets/images/vico_banner_oled_1796629724913.jpg';
import consoleBannerUrl from '../assets/images/vico_banner_console_1796629726216.jpg';

export const BANNER_PRESETS = {
  crystal: crystalBannerUrl,
  oled: oledBannerUrl,
  console: consoleBannerUrl,
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app_settings',
  lang: 'es',
  theme: 'crystal',
  airGap: false,
  hapticsEnabled: true,
  activeHapticId: 'haptic_glass',
  customHaptics: [],
  bannerPreset: 'crystal',
  showAllFloatingNotes: true,
  floatingDiamond: false,
  downloadedPacks: [],
  packSizes: {},
  lastSublemaIndex: 0,
  auth: {
    mode: 'guest',
    displayName: 'Invitado Local',
    email: 'offline@vico.local',
  },
  activeRole: 'guest_admin',
  collabSessionId: 'VICO-ROOM-7492',
  localAi: DEFAULT_LOCAL_AI_CONFIG,
  autoSyncMedia: false,
  agentSkills: [],
  subscription: {
    tier: 'community',
    billingCycle: 'monthly',
  },
};

export interface NewsArticleItem {
  id: string;
  source: string;
  category: 'Technology' | 'Science' | 'Medicine';
  title: string;
  url: string;
  publishedAt: string;
  readTime: string;
  faviconBg: string;
  faviconGlyph: string;
  summary: string;
  paragraphs: string[];
}

export const NEWS_BATCH_A: NewsArticleItem[] = [
  {
    id: 'news_tech_1',
    source: 'MIT Tech Review',
    category: 'Technology',
    title: 'Local-First Web Engines Bring Sub-Millisecond IndexedDB Sync to Enterprise PWAs',
    url: 'https://technologyreview.com/local-first-web-engines',
    publishedAt: '2h ago',
    readTime: '4 min read',
    faviconBg: '#0f172a',
    faviconGlyph: 'M',
    summary: 'Browser-native storage architectures allow mission-critical teams to operate offline with verifiable zero external telemetry.',
    paragraphs: [
      'A new wave of local-first web engineering is reshaping how privacy-sensitive organizations deploy daily productivity software. Instead of routing every keystroke through remote SaaS databases, modern Progressive Web Apps commit changes directly to structured IndexedDB stores on the device.',
      'Combined with Service Worker caching strategies—Cache-First for immutable application shells and Stale-While-Revalidate for syndicated feeds—latency drops below a single millisecond even on transcontinental flights or air-gapped networks.',
      'Security architects note that runtime network air-gap toggles give legal, medical, and hardware engineering teams an auditable guarantee: when isolation is switched on, external fetch, XMLHttpRequest, and WebSocket traffic halts immediately.',
      'When connectivity returns, optional end-to-end encrypted snapshots or manual JSON archives let users migrate or synchronize across desktop, tablet, and Android TWA containers without vendor lock-in.',
    ],
  },
  {
    id: 'news_med_1',
    source: 'Nature Medicine',
    category: 'Medicine',
    title: 'Targeted mRNA Immunotherapy Extends Remission in Early Solid-Tumor Trials',
    url: 'https://nature.com/articles/targeted-mrna-immunotherapy',
    publishedAt: '3h ago',
    readTime: '5 min read',
    faviconBg: '#059669',
    faviconGlyph: 'N',
    summary: 'Multi-center clinical results highlight personalized lipid nanoparticle formulations with notably lower systemic toxicity.',
    paragraphs: [
      'Researchers across fourteen academic medical centers reported encouraging Phase II outcomes from a personalized mRNA immunotherapy designed to train cytotoxic T-cells against patient-specific neoantigens.',
      'By pairing ultra-fast biopsy sequencing with next-generation biodegradable lipid carriers, manufacturing turnaround dropped from nine weeks to under eighteen days, making treatment viable for faster-progressing diagnoses.',
      'Follow-up imaging at twenty-four months showed durable partial or complete responses in sixty-one percent of participants receiving the combination protocol, compared with thirty-four percent under standard checkpoint therapy alone.',
      'Independent oncologists emphasize that larger Phase III studies are now underway to validate long-term durability and ensure equitable access across community hospitals.',
    ],
  },
  {
    id: 'news_sci_1',
    source: 'ScienceDaily',
    category: 'Science',
    title: 'Solid-State Sodium Batteries Pass 5,000 Fast-Charge Cycles at Room Temperature',
    url: 'https://sciencedaily.com/releases/sodium-solid-state',
    publishedAt: '4h ago',
    readTime: '3 min read',
    faviconBg: '#0284c7',
    faviconGlyph: 'S',
    summary: 'A ceramic-polymer hybrid electrolyte eliminates dendrite formation while using abundant, low-cost sodium salts.',
    paragraphs: [
      'Materials physicists have demonstrated a room-temperature solid-state sodium cell that retains eighty-nine percent of its original capacity after five thousand ten-minute charging cycles.',
      'Unlike conventional lithium-ion cells reliant on scarce cobalt or volatile liquid solvents, the new composite electrolyte pairs a flexible halide matrix with a sodium-rich crystalline ceramic interface.',
      'Thermal runaway tests showed zero ignition even under puncture stress, opening an attractive pathway for grid-scale renewable buffers and compact urban electric vehicles.',
    ],
  },
  {
    id: 'news_tech_2',
    source: 'Ars Technica',
    category: 'Technology',
    title: 'Optical Interconnects Cut Data Center Chip-to-Chip Energy Use by 68 Percent',
    url: 'https://arstechnica.com/information-technology/optical-interconnects',
    publishedAt: '5h ago',
    readTime: '4 min read',
    faviconBg: '#d97706',
    faviconGlyph: 'A',
    summary: 'Co-packaged silicon photonics replace high-resistance copper traces directly on the processor substrate.',
    paragraphs: [
      'Semiconductor foundries are transitioning from copper signaling to co-packaged silicon photonics to relieve the energy bottleneck between compute dies and stacked memory pools.',
      'Benchmarks published this week show bidirectional optical engines reaching 3.2 terabits per second per millimeter of die edge while lowering interconnect wattage by sixty-eight percent.',
      'Cooling engineers report that reduced resistive heat directly translates into quieter, denser racks capable of running on ambient air cooling across temperate climates.',
    ],
  },
  {
    id: 'news_med_2',
    source: 'The Lancet Digital',
    category: 'Medicine',
    title: 'On-Device ECG Wearables Detect Silent Atrial Fibrillation 14 Days Earlier',
    url: 'https://thelancet.com/digital-health/on-device-ecg',
    publishedAt: '6h ago',
    readTime: '4 min read',
    faviconBg: '#be123c',
    faviconGlyph: 'L',
    summary: 'Tiny quantized neural filters running offline on wrist sensors flag subtle rhythm shifts without uploading raw health logs.',
    paragraphs: [
      'A prospective study tracking forty-two thousand older adults revealed that privacy-preserving wrist sensors executing arrhythmia screening completely offline detected paroxysmal atrial fibrillation an average of two weeks prior to routine clinic visits.',
      'Because waveform inference runs on an ultra-low-power microcontroller, continuous ECG strips never leave the patient device unless exported to a cardiologist during an appointment.',
      'Clinicians credited early anticoagulation referrals with a measurable decline in preventable ischemic events across the twelve-month observation period.',
    ],
  },
  {
    id: 'news_sci_2',
    source: 'CERN & Space News',
    category: 'Science',
    title: 'Next-Gen Interferometer Maps Deep-Space Exoplanet Atmospheric Water Vapor',
    url: 'https://space.com/interferometer-exoplanet-water',
    publishedAt: '7h ago',
    readTime: '5 min read',
    faviconBg: '#4f46e5',
    faviconGlyph: 'C',
    summary: 'High-contrast infrared spectroscopy isolates water and methane absorption bands on a temperate super-Earth 38 light-years away.',
    paragraphs: [
      'Using phase-stabilized adaptive optics across four desert telescope arrays, astronomers resolved the faint thermal signature of a rocky exoplanet orbiting inside its red dwarf star habitable zone.',
      'Spectral decomposition revealed distinct water vapor lines alongside upper-atmosphere cloud decks that moderate temperature swings between the illuminated and shadowed hemispheres.',
      'Follow-up observations scheduled for next spring will test for carbon dioxide balance and seasonal circulation patterns across the terminator line.',
    ],
  },
];

export const NEWS_BATCH_B: NewsArticleItem[] = [
  {
    id: 'news_sci_3',
    source: 'Quanta Magazine',
    category: 'Science',
    title: 'Fault-Tolerant Logical Qubits Sustain Entanglement Past Record 120 Milliseconds',
    url: 'https://quantamagazine.org/logical-qubits-entanglement',
    publishedAt: 'Just now',
    readTime: '6 min read',
    faviconBg: '#4338ca',
    faviconGlyph: 'Q',
    summary: 'Real-time syndrome decoding on cryogenic FPGA controllers dramatically suppresses bit-flip errors in neutral-atom arrays.',
    paragraphs: [
      'Experimental physicists working with reconfigurable neutral-atom lattices announced a milestone in active quantum error correction, maintaining a pair of logical qubits entangled for over one hundred twenty milliseconds.',
      'The breakthrough stems from low-latency laser shuttling paired with real-time FPGA decoders that neutralize correlated errors before they propagate across neighboring atoms.',
      'The result moves fault-tolerant chemistry simulation closer to practical catalyst design for green ammonia and carbon capture.',
    ],
  },
  {
    id: 'news_med_3',
    source: 'NEJM Catalyst',
    category: 'Medicine',
    title: 'Non-Invasive Focused Ultrasound Reversibly Opens Blood-Brain Barrier for Alzheimer Therapy',
    url: 'https://nejm.org/focused-ultrasound-bbb',
    publishedAt: '18m ago',
    readTime: '4 min read',
    faviconBg: '#0d9488',
    faviconGlyph: 'E',
    summary: 'Precision acoustic pulses boosted targeted antibody clearance of amyloid plaques by 44 percent in localized brain regions.',
    paragraphs: [
      'Neurologists combined MRI-guided low-intensity ultrasound with microbubble contrast agents to briefly widen tight endothelial junctions in targeted hippocampal zones for less than six hours.',
      'Positron emission tomography scans recorded forty-four percent greater plaque clearance in sonicated hemispheres compared with untreated contralateral tissue within the same patients.',
      'Follow-up MRI verified full barrier closure and stable cognitive scores with no serious adverse events reported.',
    ],
  },
  {
    id: 'news_tech_3',
    source: 'IEEE Spectrum',
    category: 'Technology',
    title: 'Document Picture-in-Picture & WebGPU Unlock Desktop-Class Floating Tools in Browsers',
    url: 'https://spectrum.ieee.org/web-apis-desktop-class',
    publishedAt: '42m ago',
    readTime: '3 min read',
    faviconBg: '#0369a1',
    faviconGlyph: 'I',
    summary: 'Cross-platform web standards narrow the gap with native apps for sticky notes, voice utilities, and real-time sandboxes.',
    paragraphs: [
      'Modern browser engines now expose hardware-accelerated WebGPU compute shaders, isolated sandbox iframes, and the Document Picture-in-Picture API—giving installed PWAs true always-on-top mini-windows.',
      'For hybrid desktop and mobile teams, a single auditable codebase delivers offline IndexedDB persistence, lock-screen Service Worker notifications, and system share-target capture without redundant native rewrites.',
    ],
  },
  ...NEWS_BATCH_A.slice(0, 3),
];

export function buildSeedData(today = new Date()): {
  notes: NoteItem[];
  reminders: ReminderItem[];
  alarms: AlarmItem[];
  links: LinkItem[];
  rss_feeds: RssFeed[];
  sandbox_checkpoints: SandboxCheckpoint[];
  sandbox_library: SandboxApp[];
  collaborators: Collaborator[];
} {
  const todayKey = formatLocalDateKey(today);
  const dPlus1 = formatLocalDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
  const dPlus2 = formatLocalDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 2));
  const dPlus4 = formatLocalDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 4));
  const dMinus2 = formatLocalDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 2));
  const now = today.getTime();

  const notes: NoteItem[] = [
    {
      id: 'note_seed_1',
      title: 'Arquitectura Privacidad Q4',
      content: 'Revisar política zero-telemetry, validar modo Air-Gap offline y exportar respaldo JSON semanal firmado.',
      category: 'Trabajo',
      tags: ['privacidad', 'arquitectura'],
      color: 'sky',
      pinned: true,
      date: todayKey,
      attachments: [],
      floating: false,
      floatW: 310,
      floatH: 255,
      createdAt: now - 3600 * 1000 * 10,
      updatedAt: now - 3600 * 1000 * 2,
    },
    {
      id: 'note_seed_2',
      title: 'Checklist Lanzamiento PWA',
      content: '• Manifest con iconos 192/512 + maskable\n• Apple Touch Icon PNG 180px\n• Share Target estilo Pocket\n• Prueba offline en avión',
      category: 'Producto',
      tags: ['pwa', 'dev'],
      color: 'indigo',
      pinned: true,
      date: todayKey,
      attachments: [],
      floating: false,
      floatW: 310,
      floatH: 255,
      createdAt: now - 3600 * 1000 * 18,
      updatedAt: now - 3600 * 1000 * 5,
    },
    {
      id: 'note_seed_3',
      title: 'Ideas Demo Equipo',
      content: 'Mostrar notas flotantes minimizadas a dos palabras, el diamante de voz trilingüe y la alarma 3D holográfica.',
      category: 'Trabajo',
      tags: ['demo', 'presentacion'],
      color: 'emerald',
      pinned: true,
      date: dPlus1,
      attachments: [],
      floating: false,
      createdAt: now - 3600 * 1000 * 24,
      updatedAt: now - 3600 * 1000 * 8,
    },
    {
      id: 'note_seed_4',
      title: 'Lecturas Medicina & IA',
      content: 'Resumir el estudio de ECG on-device en The Lancet y el avance de inmunoterapia mRNA de Nature Medicine.',
      category: 'Personal',
      tags: ['medicina', 'lectura'],
      color: 'amber',
      pinned: false,
      date: dPlus2,
      attachments: [],
      floating: false,
      createdAt: now - 3600 * 1000 * 48,
      updatedAt: now - 3600 * 1000 * 12,
    },
    {
      id: 'note_seed_5',
      title: 'Rutina Enfoque Profundo',
      content: 'Bloque 08:30–11:00 con Aislar Internet activado. Revisión rápida de RSS solo después del almuerzo.',
      category: 'Personal',
      tags: ['habitos', 'salud'],
      color: 'rose',
      pinned: true,
      date: todayKey,
      attachments: [],
      floating: false,
      createdAt: now - 3600 * 1000 * 72,
      updatedAt: now - 3600 * 1000 * 20,
    },
  ];

  // Put enough items on todayKey (8 total across notes+reminders+alarms) to demonstrate the 6-visible + "+2 más" cap!
  const reminders: ReminderItem[] = [
    {
      id: 'rem_seed_1',
      title: 'Standup de ingeniería',
      description: 'Revisar bloqueos del sprint y auditoría IndexedDB.',
      dateTime: `${todayKey}T09:30`,
      toneId: 'crystal_chime',
      completed: false,
      createdAt: now - 900000,
    },
    {
      id: 'rem_seed_2',
      title: 'Exportar copia JSON',
      description: 'Guardar respaldo cifrado en unidad externa.',
      dateTime: `${todayKey}T12:00`,
      toneId: 'ambient_harp',
      completed: false,
      createdAt: now - 800000,
    },
    {
      id: 'rem_seed_3',
      title: 'Revisión UX Switch Dock',
      description: 'Validar halo especular en escritorio y móvil.',
      dateTime: `${todayKey}T15:15`,
      toneId: 'morning_dew',
      completed: false,
      createdAt: now - 700000,
    },
    {
      id: 'rem_seed_4',
      title: 'Llamada comité seguridad',
      description: 'Confirmar permisos AndroidOverlayBridge para TWA.',
      dateTime: `${dPlus1}T11:00`,
      toneId: 'velvet_piano',
      completed: false,
      createdAt: now - 600000,
    },
    {
      id: 'rem_seed_5',
      title: 'Entrega reporte mensual',
      description: 'Compartir resumen ejecutivo por email.',
      dateTime: `${dPlus4}T16:30`,
      toneId: 'zen_pulse',
      completed: false,
      createdAt: now - 500000,
    },
    {
      id: 'rem_seed_6',
      title: 'Cierre retrospectiva',
      description: 'Archivar notas del ciclo anterior.',
      dateTime: `${dMinus2}T17:00`,
      toneId: 'silk_marimba',
      completed: true,
      createdAt: now - 400000,
    },
  ];

  const alarms: AlarmItem[] = [
    {
      id: 'alm_seed_1',
      title: 'Despertar Sereno',
      description: 'Inicio del día con tono Campanas Cristalinas.',
      dateTime: `${todayKey}T07:00`,
      toneId: 'crystal_chime',
      enabled: true,
      repeat: 'daily',
      createdAt: now - 1000000,
    },
    {
      id: 'alm_seed_2',
      title: 'Pausa Activa y Agua',
      description: 'Estirar 5 minutos y descansar la vista.',
      dateTime: `${todayKey}T17:30`,
      toneId: 'zen_pulse',
      enabled: true,
      repeat: 'weekdays',
      createdAt: now - 950000,
    },
    {
      id: 'alm_seed_3',
      title: 'Demo Cliente Global',
      description: 'Preparar sala colaborativa con rol Solo Ver.',
      dateTime: `${dPlus2}T10:00`,
      toneId: 'aurora_glass',
      enabled: true,
      repeat: 'once',
      createdAt: now - 900000,
    },
  ];

  const links: LinkItem[] = [
    {
      id: 'link_seed_1',
      url: 'https://web.dev/explore/progressive-web-apps',
      title: 'Complete Guide to Offline-First Progressive Web Apps',
      description: 'Referencia oficial de Web Share Target, Service Workers y Document PiP.',
      tags: ['dev', 'privacidad'],
      favicon: 'W',
      savedAt: now - 3600 * 1000 * 14,
    },
    {
      id: 'link_seed_2',
      url: 'https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API',
      title: 'MDN IndexedDB Architecture & Transactions Guide',
      description: 'Patrones de almacenamiento estructurado local para Blobs y Base64.',
      tags: ['dev', 'lectura'],
      favicon: 'M',
      savedAt: now - 3600 * 1000 * 28,
    },
    {
      id: 'link_seed_3',
      url: 'https://nature.com/subjects/medical-research',
      title: 'Nature Medical AI & Personalized mRNA Breakthroughs',
      description: 'Artículos semanales curados de medicina molecular y biotecnología.',
      tags: ['medicina', 'ciencia'],
      favicon: 'N',
      savedAt: now - 3600 * 1000 * 44,
    },
  ];

  const feedArticlesTech: RssArticle[] = NEWS_BATCH_A.filter((n) => n.category === 'Technology').map((n) => ({
    id: `rss_${n.id}`,
    feedId: 'feed_tech',
    feedTitle: 'Tech & Privacy Pulse',
    title: n.title,
    url: n.url,
    summary: n.summary,
    content: n.paragraphs.join('\n\n'),
    publishedAt: n.publishedAt,
    category: 'Technology',
    faviconColor: n.faviconBg,
    faviconLetter: n.faviconGlyph,
  }));

  const feedArticlesSciMed: RssArticle[] = NEWS_BATCH_A.filter(
    (n) => n.category === 'Science' || n.category === 'Medicine'
  ).map((n) => ({
    id: `rss_${n.id}`,
    feedId: 'feed_scimed',
    feedTitle: 'Science & Medicine Digest',
    title: n.title,
    url: n.url,
    summary: n.summary,
    content: n.paragraphs.join('\n\n'),
    publishedAt: n.publishedAt,
    category: n.category,
    faviconColor: n.faviconBg,
    faviconLetter: n.faviconGlyph,
  }));

  const rss_feeds: RssFeed[] = [
    {
      id: 'feed_tech',
      title: 'Tech & Privacy Pulse',
      url: 'https://feeds.arstechnica.com/arstechnica/technology-lab',
      category: 'Technology',
      lastFetched: now - 3600 * 1000,
      articles: feedArticlesTech,
    },
    {
      id: 'feed_scimed',
      title: 'Science & Medicine Digest',
      url: 'https://www.sciencedaily.com/rss/top/science.xml',
      category: 'Science',
      lastFetched: now - 3600 * 1000,
      articles: feedArticlesSciMed,
    },
  ];

  const sandbox_checkpoints: SandboxCheckpoint[] = [
    {
      id: 'cp_seed_1',
      title: 'v1.0 — Pomodoro Cristalino Base',
      code: SANDBOX_TEMPLATES[0].code,
      createdAt: now - 3600 * 1000 * 3,
    },
  ];

  const sandbox_library: SandboxApp[] = [
    {
      id: 'app_seed_1',
      title: 'Pomodoro Cristalino',
      description: 'Temporizador minimalista de enfoque 25/5 min con anillo SVG.',
      category: 'tool',
      code: SANDBOX_TEMPLATES[0].code,
      createdAt: now - 3600 * 1000 * 5,
      updatedAt: now - 3600 * 1000 * 5,
    },
    {
      id: 'app_seed_2',
      title: 'Crystal Catch Mini-Game',
      description: 'Mini-juego interactivo en Canvas 2D con física suave y puntuación.',
      category: 'game',
      code: SANDBOX_TEMPLATES[1].code,
      createdAt: now - 3600 * 1000 * 12,
      updatedAt: now - 3600 * 1000 * 12,
    },
  ];

  const collaborators: Collaborator[] = [
    {
      id: 'col_1',
      name: 'Tú (Anfitrión)',
      email: 'host@vico.local',
      role: 'guest_admin',
      status: 'online',
      joinedAt: now - 7200 * 1000,
      color: '#0284c7',
    },
    {
      id: 'col_2',
      name: 'Elena Morales',
      email: 'elena@empresa.com',
      role: 'editor',
      status: 'online',
      joinedAt: now - 3600 * 1000,
      color: '#4f46e5',
    },
    {
      id: 'col_3',
      name: 'Kenji Takahashi',
      email: 'kenji@partner.io',
      role: 'viewer',
      status: 'invited',
      joinedAt: now - 1800 * 1000,
      color: '#059669',
    },
  ];

  return {
    notes,
    reminders,
    alarms,
    links,
    rss_feeds,
    sandbox_checkpoints,
    sandbox_library,
    collaborators,
  };
}

export const SANDBOX_TEMPLATES = [
  {
    id: 'pomodoro',
    label: 'Pomodoro Cristal',
    category: 'tool' as const,
    code: `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body {
    min-height: 100vh; display: grid; place-items: center;
    background: radial-gradient(circle at 20% 20%, #0ea5e933, transparent 45%), #090e1a;
    color: #f8fafc;
  }
  .card {
    width: 310px; padding: 28px; border-radius: 24px; text-align: center;
    background: rgba(15, 23, 42, 0.72); backdrop-filter: blur(18px);
    border: 1px solid rgba(148, 163, 184, 0.2);
    box-shadow: 0 24px 50px -18px rgba(2, 132, 199, 0.4);
  }
  h1 { font-size: 16px; font-weight: 600; color: #7dd3fc; margin-bottom: 18px; letter-spacing: 0.04em; }
  .ring-wrap { position: relative; width: 170px; height: 170px; margin: 0 auto 20px; }
  svg { transform: rotate(-90deg); width: 100%; height: 100%; }
  .time {
    position: absolute; inset: 0; display: grid; place-items: center;
    font-size: 38px; font-weight: 700; font-variant-numeric: tabular-nums;
  }
  .row { display: flex; gap: 10px; justify-content: center; }
  button {
    border: 0; border-radius: 12px; padding: 10px 18px; font-weight: 600; cursor: pointer;
    transition: transform 0.15s ease, opacity 0.15s ease;
  }
  button:active { transform: scale(0.96); }
  .primary { background: linear-gradient(135deg, #06b6d4, #4f46e5); color: white; }
  .ghost { background: rgba(255,255,255,0.1); color: #e2e8f0; }
  .modes { display: flex; gap: 6px; justify-content: center; margin-bottom: 14px; }
  .modes button { padding: 6px 12px; font-size: 12px; }
</style>
</head>
<body>
  <div class="card">
    <h1>VICO FOCUS TIMER</h1>
    <div class="modes">
      <button class="ghost" onclick="setMode(25)">25m</button>
      <button class="ghost" onclick="setMode(15)">15m</button>
      <button class="ghost" onclick="setMode(5)">5m</button>
    </div>
    <div class="ring-wrap">
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="8"/>
        <circle id="prog" cx="60" cy="60" r="52" fill="none" stroke="#38bdf8" stroke-width="8" stroke-linecap="round" stroke-dasharray="326.7" stroke-dashoffset="0"/>
      </svg>
      <div class="time" id="display">25:00</div>
    </div>
    <div class="row">
      <button class="primary" id="toggleBtn" onclick="toggle()">Iniciar</button>
      <button class="ghost" onclick="reset()">Reiniciar</button>
    </div>
  </div>
<script>
  let total = 25 * 60, left = total, timer = null;
  const circ = 2 * Math.PI * 52;
  const disp = document.getElementById('display');
  const prog = document.getElementById('prog');
  const btn = document.getElementById('toggleBtn');
  function render() {
    const m = String(Math.floor(left / 60)).padStart(2, '0');
    const s = String(left % 60).padStart(2, '0');
    disp.textContent = m + ':' + s;
    prog.style.strokeDashoffset = String(circ * (1 - left / total));
  }
  function setMode(mins) {
    clearInterval(timer); timer = null; btn.textContent = 'Iniciar';
    total = mins * 60; left = total; render();
  }
  function toggle() {
    if (timer) { clearInterval(timer); timer = null; btn.textContent = 'Reanudar'; return; }
    btn.textContent = 'Pausar';
    timer = setInterval(() => {
      if (left > 0) { left--; render(); }
      else { clearInterval(timer); timer = null; btn.textContent = 'Listo'; }
    }, 1000);
  }
  function reset() { clearInterval(timer); timer = null; left = total; btn.textContent = 'Iniciar'; render(); }
  render();
</script>
</body>
</html>`,
  },
  {
    id: 'game',
    label: 'Crystal Catch (Juego)',
    category: 'game' as const,
    code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  body { margin: 0; background: #060b16; color: #e2e8f0; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; }
  .hud { display: flex; gap: 20px; margin-bottom: 10px; font-weight: 600; font-size: 14px; }
  canvas { border-radius: 16px; border: 1px solid rgba(56,189,248,0.35); background: linear-gradient(180deg,#0b1328,#050811); cursor: pointer; touch-action: none; }
  p { font-size: 12px; color: #94a3b8; margin-top: 8px; }
</style>
</head>
<body>
  <div class="hud"><span>Score: <b id="sc">0</b></span><span>Best: <b id="hi">0</b></span></div>
  <canvas id="c" width="340" height="300"></canvas>
  <p>Move cursor or touch to catch falling cyan diamonds</p>
<script>
  const c = document.getElementById('c'), ctx = c.getContext('2d');
  let px = 170, score = 0, best = 0;
  const gems = Array.from({length: 4}, (_, i) => ({ x: 40 + Math.random()*260, y: -i*85, vy: 1.8 + Math.random()*1.5 }));
  c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); px = Math.max(30, Math.min(310, e.clientX - r.left)); });
  function drawDiamond(x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y-s); ctx.lineTo(x+s*0.8, y); ctx.lineTo(x, y+s); ctx.lineTo(x-s*0.8, y); ctx.closePath();
    ctx.fillStyle = '#38bdf8'; ctx.fill();
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function loop() {
    ctx.clearRect(0, 0, c.width, c.height);
    // Paddle
    ctx.fillStyle = '#818cf8';
    ctx.beginPath(); ctx.roundRect(px - 36, 268, 72, 12, 6); ctx.fill();
    for (const g of gems) {
      g.y += g.vy;
      drawDiamond(g.x, g.y, 10);
      if (g.y > 258 && g.y < 282 && Math.abs(g.x - px) < 42) {
        score++; if (score > best) best = score;
        document.getElementById('sc').textContent = score;
        document.getElementById('hi').textContent = best;
        g.y = -15; g.x = 28 + Math.random()*284; g.vy = Math.min(4.8, 1.9 + score*0.08);
      } else if (g.y > 315) {
        score = 0; document.getElementById('sc').textContent = 0;
        g.y = -15; g.x = 28 + Math.random()*284; g.vy = 1.9;
      }
    }
    requestAnimationFrame(loop);
  }
  loop();
</script>
</body>
</html>`,
  },
  {
    id: 'calc',
    label: 'Calculadora Pro',
    category: 'web' as const,
    code: `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<style>
  body { margin:0; min-height:100vh; display:grid; place-items:center; background:#f1f5f9; font-family:system-ui,sans-serif; }
  .calc { width:260px; background:#0f172a; padding:18px; border-radius:20px; color:#fff; box-shadow:0 20px 40px -15px rgba(15,23,42,.45); }
  .out { text-align:right; font-size:32px; font-weight:700; padding:14px 8px; overflow:hidden; text-overflow:ellipsis; font-variant-numeric:tabular-nums; }
  .grid { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
  button { height:46px; border:0; border-radius:12px; font-size:16px; font-weight:600; cursor:pointer; background:#1e293b; color:#f8fafc; }
  button.op { background:#0284c7; }
  button.eq { background:#4f46e5; grid-column:span 2; }
  button:active { opacity:.8; }
</style>
</head>
<body>
  <div class="calc">
    <div class="out" id="out">0</div>
    <div class="grid">
      <button onclick="clr()">C</button><button onclick="add('(')">(</button><button onclick="add(')')">)</button><button class="op" onclick="add('/')">÷</button>
      <button onclick="add('7')">7</button><button onclick="add('8')">8</button><button onclick="add('9')">9</button><button class="op" onclick="add('*')">×</button>
      <button onclick="add('4')">4</button><button onclick="add('5')">5</button><button onclick="add('6')">6</button><button class="op" onclick="add('-')">−</button>
      <button onclick="add('1')">1</button><button onclick="add('2')">2</button><button onclick="add('3')">3</button><button class="op" onclick="add('+')">+</button>
      <button onclick="add('0')">0</button><button onclick="add('.')">.</button><button class="eq" onclick="go()">=</button>
    </div>
  </div>
<script>
  let expr = '';
  const out = document.getElementById('out');
  function add(v){ expr += v; out.textContent = expr; }
  function clr(){ expr = ''; out.textContent = '0'; }
  function go(){
    try {
      if (!/^[0-9+\\-*/.()\\s]+$/.test(expr)) throw 0;
      const res = Function('"use strict";return (' + expr + ')')();
      expr = String(Math.round(res * 1e6) / 1e6);
      out.textContent = expr;
    } catch { out.textContent = 'Error'; expr = ''; }
  }
</script>
</body>
</html>`,
  },
];

export interface OfflinePackDef {
  id: string;
  kind: 'lang' | 'resource';
  size: string;
  title: Record<LangCode, string>;
  desc: Record<LangCode, string>;
}

export const OFFLINE_PACKS: OfflinePackDef[] = [
  {
    id: 'lang_es',
    kind: 'lang',
    size: '1.8 MB',
    title: { es: 'Pack Voz & Diccionario Español', en: 'Spanish Voice & Dictionary Pack', zh: '西班牙语语音与词典包' },
    desc: { es: 'Fonética local ES, 50 comandos NLP y respaldo cuando no hay TTS del sistema.', en: 'Local ES phonetics, 50 NLP commands, and offline fallback.', zh: '本地西语词典、50 条 NLP 指令及离线回退支持。' },
  },
  {
    id: 'lang_en',
    kind: 'lang',
    size: '1.7 MB',
    title: { es: 'Pack Voz & Diccionario Inglés', en: 'English Voice & Dictionary Pack', zh: '英语语音与词典包' },
    desc: { es: 'Diccionario EN, 50 comandos NLP y lector de noticias offline.', en: 'EN dictionary, 50 NLP commands, and offline news reader rules.', zh: '英语词典、50 条 NLP 指令及离线新闻阅读规则。' },
  },
  {
    id: 'lang_zh',
    kind: 'lang',
    size: '2.4 MB',
    title: { es: 'Pack Voz & Diccionario Chino (ZH)', en: 'Chinese (ZH) Voice & Dictionary Pack', zh: '简体中文语音与词典包' },
    desc: { es: 'Tokenizador CJK local, 50 comandos NLP y soporte horario chino.', en: 'Local CJK tokenizer, 50 NLP commands, and Chinese time parsing.', zh: '本地中文分词、50 条 NLP 指令与中文时间解析规则。' },
  },
  {
    id: 'lang_yue',
    kind: 'lang',
    size: '12 KB',
    title: { es: 'Pack Voz & Diccionario Cantonés HK (粵語)', en: 'Hong Kong Cantonese (粵語) Voice Pack', zh: '香港粤语（粵語）语音扩展包' },
    desc: { es: 'Descarga bajo demanda con verificación SHA-256 e instalación automática: modismos de Hong Kong (粒鐘, 個字, 聽朝, 聽晚) y prioridad de voz zh-HK.', en: 'On-demand SHA-256 verified auto-install pack: HK Cantonese idioms (粒鐘, 個字, 聽朝, 聽晚) and zh-HK voice priority.', zh: '按需下载并通过 SHA-256 校验后自动安装：香港粤语口语（粒鐘、個字、聽朝、聽晚）与 zh-HK 语音优先匹配。' },
  },
  {
    id: 'res_templates',
    kind: 'resource',
    size: '3.2 MB',
    title: { es: '1. Pack Plantillas Empresariales y Productividad', en: '1. Enterprise & Productivity Templates Pack', zh: '1. 企业与高效生产力模板包' },
    desc: { es: 'Minutas ejecutivas, OKRs trimestrales, checklists ISO y actas de auditoría listas para insertar en Notas.', en: 'Executive minutes, quarterly OKRs, ISO checklists, and audit logs ready for Notes.', zh: '会议纪要、季度 OKR、审计清单与项目复盘模板，一键导入笔记。' },
  },
  {
    id: 'res_wallpapers',
    kind: 'resource',
    size: '6.4 MB',
    title: { es: '2. Pack Iconos y Fondos Glassmorphism HD', en: '2. HD Glassmorphism Icons & Wallpapers Pack', zh: '2. 高清毛玻璃图标与壁纸包' },
    desc: { es: 'Cachea permanentemente las 3 portadas cristal/OLED/consola y vectores adaptativos para uso offline.', en: 'Permanently caches all 3 crystal/OLED/console covers and adaptive vector icons offline.', zh: '永久离线缓存 3 套高清封面与自适应矢量图标资源。' },
  },
  {
    id: 'res_nlp_ext',
    kind: 'resource',
    size: '2.9 MB',
    title: { es: '3. Pack Reglas NLP Extendidas', en: '3. Extended Offline NLP Rules Pack', zh: '3. 扩展离线 NLP 语法规则包' },
    desc: { es: 'Expresiones temporales avanzadas, sinónimos regionales y auto-etiquetado inteligente ampliado.', en: 'Advanced relative time phrases, regional synonyms, and expanded smart tagging.', zh: '增强相对时间表达、多地区同义词与智能标签扩展库。' },
  },
];

export interface GuideSlide {
  id: string;
  section: AppSection;
  badge: string;
  title: Record<LangCode, string>;
  summary: Record<LangCode, string>;
  bullets: Record<LangCode, string[]>;
  tip: Record<LangCode, string>;
}

export const GUIDE_SLIDES: GuideSlide[] = [
  {
    id: 'guide_airgap',
    section: 'dashboard',
    badge: '01',
    title: {
      es: 'Modo Aislado (Air-Gap) y Ticker',
      en: 'Air-Gap Isolation & News Ticker',
      zh: '网络隔离模式与趋势新闻条',
    },
    summary: {
      es: 'Blinda tu sesión con un clic y consulta noticias de Tecnología, Ciencia y Medicina sin ruido.',
      en: 'Lock down your session in one tap and browse Tech, Science, and Medicine headlines cleanly.',
      zh: '一键物理级阻断外部网络请求，纯净浏览科技、科学与医学前沿资讯。',
    },
    bullets: {
      es: [
        'Pulsa "Aislar Internet" en la barra superior para interceptar fetch, XMLHttpRequest y WebSocket salientes.',
        'Cuando el escudo verde "MODO AISLADO - 0% TRÁFICO EXTERNO" está activo, todo funciona con IndexedDB local.',
        'Pasa el cursor o toca el ticker para pausarlo; pulsa "NEW!" para recargar titulares al instante.',
        'Abre cualquier noticia para usar Atrás, Imprimir (window.print), Compartir y Modo Lectura de alto contraste.',
      ],
      en: [
        'Toggle "Isolate Internet" in the top bar to block outgoing fetch, XMLHttpRequest, and WebSocket calls.',
        'When the green shield "ISOLATED MODE - 0% EXTERNAL TRAFFIC" is active, everything runs purely on IndexedDB.',
        'Hover or tap the ticker to pause scrolling; tap "NEW!" to refresh headlines instantly.',
        'Click any article for Back, Print, Share, and high-contrast Reader Mode.',
      ],
      zh: [
        '点击顶部“隔离网络”即可拦截所有向外的 fetch、XMLHttpRequest 与 WebSocket 请求。',
        '绿色盾牌“隔离模式 - 0% 外部流量”亮起后，所有功能完全基于本地 IndexedDB 运行。',
        '悬停或轻触滚动新闻条可暂停；点击“NEW!”立即刷新趋势头条。',
        '点击任意文章打开内置阅读器，支持返回、打印、分享与高对比度阅读模式。',
      ],
    },
    tip: {
      es: 'También puedes instalar VICO DAILY como app nativa desde el botón "Instalar App" en el encabezado.',
      en: 'You can also install VICO DAILY as a native-feel app from the header "Install App" button.',
      zh: '你也可以点击顶部“安装应用”将其作为独立离线应用安装到桌面或主屏幕。',
    },
  },
  {
    id: 'guide_floating',
    section: 'notes',
    badge: '02',
    title: {
      es: 'Notas Avanzadas y Ventanas Flotantes',
      en: 'Advanced Notes & Floating Sticky Windows',
      zh: '高级笔记与悬浮便签窗口',
    },
    summary: {
      es: 'Crea notas con adjuntos en IndexedDB, fíjalas (hasta 10 por categoría) y hazlas flotar sobre la app o el escritorio.',
      en: 'Create notes with IndexedDB attachments, pin up to 10 per category, and float them above the app or OS.',
      zh: '支持本地附件存储、每分类最多置顶 10 条，并可在应用内或桌面系统顶层悬浮显示。',
    },
    bullets: {
      es: [
        'Pulsa "Flotar" en cualquier nota para abrir una ventana arrastrable y redimensionable.',
        'Usa el botón Minimizar para colapsarla a una píldora con las primeras dos palabras del título.',
        'Esquina inferior derecha: arrastra para redimensionar o estírala al 90% de la pantalla con un clic.',
        'Esquina inferior izquierda: candado para bloquear edición y arrastre accidental.',
        'Activa Document Picture-in-Picture (PC) o AndroidOverlayBridge desde el icono PiP.',
      ],
      en: [
        'Click "Float" on any note to open a draggable, resizable over-app sticky window.',
        'Minimize collapses the note into a compact pill showing the exact first two words.',
        'Bottom-right corner: drag to resize or expand to 90% of the screen in one tap.',
        'Bottom-left corner: padlock freezes editing and dragging to prevent accidental touches.',
        'Use Document Picture-in-Picture (desktop) or AndroidOverlayBridge via the PiP icon.',
      ],
      zh: [
        '点击任意笔记的“悬浮”按钮，即可开启可拖拽、可缩放的应用内便签窗。',
        '点击最小化可将其折叠为紧凑胶囊，精准显示标题或正文的前两个词。',
        '右下角支持拖拽缩放或一键放大至屏幕 90%。',
        '左下角锁形按钮可锁定编辑与位置，防止误触。',
        '点击 PiP 图标可申请桌面 Document Picture-in-Picture 或安卓原生悬浮权限。',
      ],
    },
    tip: {
      es: 'Usa el botón maestro "Ocultar / Mostrar flotantes" en Notas para despejar la pantalla en un instante.',
      en: 'Use the master "Hide / Show floating" button in Notes to clear your workspace instantly.',
      zh: '使用笔记页顶部的总开关，可一键隐藏或恢复全部悬浮便签。',
    },
  },
  {
    id: 'guide_alarms',
    section: 'alarms',
    badge: '03',
    title: {
      es: 'Alarmas 3D Holográficas y Rueda iOS',
      en: '3D Holographic Alarms & iOS Wheel',
      zh: '3D 全息闹钟与 iOS 滚轮选择器',
    },
    summary: {
      es: 'Configura recordatorios y alarmas con tambor táctil 3D y 10 tonos polifónicos suaves embebidos en Base64.',
      en: 'Schedule reminders and alarms using a tactile 3D wheel picker and 10 gentle Base64 polyphonic tones.',
      zh: '使用丝滑 3D 滚轮精准设定日期时间，搭配 10 首内置 Base64 柔和复音铃声。',
    },
    bullets: {
      es: [
        'Desliza las ruedas de Año, Mes, Día, Hora y Minuto con scroll o toque.',
        'Previsualiza los 10 tonos suaves (Campanas Cristalinas, Arpa Ambiental, Pulso Zen y más).',
        'Al sonar, el Pop-Up 3D Holográfico solicita Wake-Lock y lanza una notificación persistente de pantalla bloqueada.',
        'Posponer 5, 10 o 15 minutos, Apagar Alarma o Cerrar con botones táctiles amplios.',
      ],
      en: [
        'Spin Year, Month, Day, Hour, and Minute wheels smoothly with touch, scroll, or arrow keys.',
        'Preview all 10 soft polyphonic tones (Crystal Chimes, Ambient Harp, Zen Pulse, and more).',
        'When triggered, the 3D Holographic Pop-Up requests Wake-Lock and sends a lock-screen notification.',
        'Large tactile buttons let you snooze 5, 10, or 15 min, Turn Off, or Close.',
      ],
      zh: [
        '支持触摸、滚轮平滑选择年、月、日、时、分。',
        '可随时试听 10 首柔和复音铃声（水晶风铃、空灵竖琴、禅意脉冲等）。',
        '响铃时自动弹出 3D 全息卡片、申请 Wake-Lock 常亮并推送系统锁屏通知。',
        '底部大尺寸按钮支持稍后 5/10/15 分钟、关闭闹钟或关闭弹窗。',
      ],
    },
    tip: {
      es: 'Pulsa "Probar Pop-Up 3D" en cualquier momento para ver y escuchar la alarma holográfica al instante.',
      en: 'Click "Test 3D Pop-Up" anytime to preview the holographic alarm overlay immediately.',
      zh: '点击“测试 3D 弹窗”即可立即预览立体全息闹钟效果。',
    },
  },
  {
    id: 'guide_voice',
    section: 'voice',
    badge: '04',
    title: {
      es: 'Asistente de Voz "Diamante" (150 Comandos)',
      en: '"Diamond" Voice Assistant (150 Commands)',
      zh: '“钻石”语音助手（150 条指令）',
    },
    summary: {
      es: 'Walkie-talkie estilo WeChat en Español, Inglés y Chino con motor NLP 100% offline y confirmación TTS.',
      en: 'WeChat-style hold-to-talk walkie-talkie in Spanish, English, and Chinese with offline NLP and TTS reply.',
      zh: '微信式按住说话三语对讲机，内置离线 NLP 引擎与语音合成播报确认。',
    },
    bullets: {
      es: [
        'Empuja o desliza el Diamante 3D para sentir su rotación con física de resorte.',
        'Mantén presionado para dictar; suelta para clasificar automáticamente Nota, Recordatorio o Alarma.',
        'Extrae fechas y horas relativas ("en 15 minutos", "mañana a las 8", "明天早上7点半").',
        'Activa "Hacer Diamante flotante" para llevar el walkie-talkie en cualquier pantalla.',
      ],
      en: [
        'Push or slide the 3D Diamond left or right for responsive spring physics rotation.',
        'Hold to speak and release to auto-create a Note, Reminder, or Alarm.',
        'Extracts relative and absolute times ("in 15 minutes", "tomorrow at 8am", "明天早上7点半").',
        'Enable "Float Diamond" to keep quick voice capture available across every tab.',
      ],
      zh: [
        '左右轻推或滑动 3D 钻石图标，体验真实弹簧物理旋转反馈。',
        '按住说话、松开即自动识别并创建笔记、提醒或闹钟。',
        '自动解析相对与绝对时间（如“15分钟后”、“明天早上7点半”）。',
        '开启“悬浮钻石按钮”即可在任意页面随时唤醒语音记录。',
      ],
    },
    tip: {
      es: 'Explora la pestaña "Comandos de Voz (150)" para buscar y probar con un clic las 50 frases por idioma.',
      en: 'Open the "Voice Commands (150)" tab to browse and one-click test all 50 phrases per language.',
      zh: '在“语音指令库 (150)”标签页中可搜索并一键试用各语言的 50 条自然指令。',
    },
  },
  {
    id: 'guide_sandbox',
    section: 'sandbox',
    badge: '05',
    title: {
      es: 'Chat AI Embebido & Sandbox en Vivo',
      en: 'Embedded AI Chat & Live Sandbox',
      zh: '多 AI 对话中心与实时沙盒',
    },
    summary: {
      es: 'Accede a DeepAI, Duck.ai, Gemini AI y Arena AI junto a un editor HTML/CSS/JS aislado con Checkpoints y Biblio Apps.',
      en: 'Access DeepAI, Duck.ai, Gemini AI, and Arena AI beside an isolated HTML/CSS/JS sandbox with Checkpoints and App Library.',
      zh: '左侧集成 DeepAI、Duck.ai、Gemini AI 与 Arena AI，右侧提供类 Claude Artifacts 实时代码沙盒。',
    },
    bullets: {
      es: [
        'Edita HTML/CSS/JS con actualización instantánea en iframe aislado sin riesgo.',
        'Alterna entre Dividido, Ver Código o Vista Previa, con botones de Copiar, Seleccionar todo y Pegar.',
        'Guarda Checkpoints con título y fecha/hora para restaurar, editar o borrar versiones.',
        'Guarda herramientas o mini-juegos en Biblio Apps para ejecutarlos a pantalla completa o compartir como .html.',
      ],
      en: [
        'Edit HTML/CSS/JS with instant live updates inside an isolated sandbox iframe.',
        'Switch between Split, Edit Code, or Preview with Copy Code, Select All, and Paste tools.',
        'Save titled timestamped Checkpoints to edit, restore, or delete any version.',
        'Store mini-games or tools in App Library to run fullscreen or export/share as .html.',
      ],
      zh: [
        '实时编写 HTML/CSS/JS，并在隔离 iframe 中即时刷新预览。',
        '支持分屏、代码与预览三种模式，附带全选、复制代码与粘贴快捷按钮。',
        '保存带标题和时间戳的检查点，随时编辑、恢复或删除历史版本。',
        '将微应用或小游戏存入本地应用库，支持全屏运行与 .html 导出分享。',
      ],
    },
    tip: {
      es: 'Prueba las 3 plantillas integradas: Pomodoro Cristal, Crystal Catch y Calculadora Pro.',
      en: 'Try the 3 built-in starter templates: Pomodoro Crystal, Crystal Catch, and Calculator Pro.',
      zh: '直接点击顶部模板即可体验番茄钟、接钻石小游戏与专业计算器。',
    },
  },
  {
    id: 'guide_settings',
    section: 'settings',
    badge: '06',
    title: {
      es: 'Temas, Hápticos Base64 y Copias JSON',
      en: 'Themes, Base64 Haptics & JSON Backups',
      zh: '主题、Base64 触感音效与 JSON 备份',
    },
    summary: {
      es: 'Personaliza los 4 temas visuales, sube tus propios sonidos hápticos y descarga paquetes offline.',
      en: 'Customize 4 exclusive visual themes, upload custom haptic clicks, and cache offline resource packs.',
      zh: '随心切换 4 套视觉主题，上传自定义触感音效，并离线缓存语言与模板资源包。',
    },
    bullets: {
      es: [
        'Cambia entre Glassmorphism Cristalino, Dark OLED Profundo, Gamer Pink y Gamer Blue.',
        'Activa los 5 sonidos hápticos Base64 integrados o añade tu propio audio / cadena Base64.',
        'Descarga los packs de idioma y los 3 packs offline (Plantillas, Fondos HD, Reglas NLP).',
        'Exporta toda tu base IndexedDB en un solo JSON o impórtala en modo Fusión o Reemplazo.',
      ],
      en: [
        'Switch across Crystalline Glassmorphism, Deep Dark OLED, Gamer Pink, and Gamer Blue.',
        'Enable the 5 built-in Base64 haptic tones or add local audio / custom Base64 strings.',
        'Cache offline language packs plus 3 resource packs (Templates, HD Wallpapers, Extended NLP).',
        'Export your full IndexedDB vault to JSON or import using Merge or Replace.',
      ],
      zh: [
        '支持晶莹毛玻璃、深黑 OLED、电竞霓虹粉与电竞赛博蓝 4 套主题。',
        '开启 5 种内置 Base64 触感音效，或上传本地音频 / 粘贴 Base64 代码。',
        '一键离线缓存三语词典包与 3 套实用生产力资源包。',
        '随时将整个 IndexedDB 导出为 JSON 备份，支持合并或替换导入。',
      ],
    },
    tip: {
      es: 'En "Equipo" puedes cambiar entre Solo Ver, Editor y Admin Invitado para comprobar el control RBAC.',
      en: 'In "Team" you can toggle Viewer, Editor, and Guest Admin to verify RBAC enforcement live.',
      zh: '在“协作”模块中可实时切换只读、编辑者与访客管理员，验证 RBAC 权限控制。',
    },
  },
];

export const ENTERPRISE_TEMPLATE_NOTES: Array<{ title: string; content: string; category: string; tags: string[] }> = [
  {
    title: 'Minuta Ejecutiva — Plantilla',
    content: 'Fecha:\nParticipantes:\n\n1. Decisiones clave\n• \n\n2. Acciones y responsables\n• [ ] \n\n3. Riesgos y seguimiento\n• ',
    category: 'Trabajo',
    tags: ['plantilla', 'empresa'],
  },
  {
    title: 'OKRs Trimestrales — Plantilla',
    content: 'Objetivo principal:\n\nKR1 (0% → 100%):\nKR2 (0% → 100%):\nKR3 (0% → 100%):\n\nRevisión quincenal:',
    category: 'Producto',
    tags: ['plantilla', 'okrs'],
  },
];
