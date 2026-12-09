import React, { useState } from 'react';
import {
  BellRing,
  BookOpen,
  Bot,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileSpreadsheet,
  Globe2,
  LayoutDashboard,
  Settings,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LangCode } from '../types';
import { playPageTurnSound } from '../utils/audio';

interface GuideChapter {
  id: string;
  tabLabel: Record<LangCode, string>;
  title: Record<LangCode, string>;
  subtitle: Record<LangCode, string>;
  icon: React.ReactNode;
  accentGradient: string;
  sections: Array<{
    heading: Record<LangCode, string>;
    points: Array<Record<LangCode, string>>;
  }>;
}

const GUIDE_CHAPTERS: GuideChapter[] = [
  {
    id: 'overview',
    tabLabel: { es: '1. Inicio & Notas', en: '1. Home & Notes', zh: '1. 首页与便签' },
    title: {
      es: 'Panel Diario, Calendario y Notas Flotantes',
      en: 'Daily Dashboard, Calendar & Floating Notes',
      zh: '每日概览、日历与全局悬浮便签',
    },
    subtitle: {
      es: 'Centro de control offline-first con sincronización opcional en la nube.',
      en: 'Offline-first command hub with optional Google Cloud sync.',
      zh: '离线优先的日常控制中心，支持可选云端同步。',
    },
    icon: <LayoutDashboard className="w-5 h-5 text-sky-400" />,
    accentGradient: 'linear-gradient(135deg, rgba(14,165,233,0.18), rgba(79,70,229,0.16))',
    sections: [
      {
        heading: { es: 'Dashboard & Calendario', en: 'Dashboard & Calendar', zh: '仪表盘与日历' },
        points: [
          {
            es: 'Banner editable con presets Cristal, OLED y Consola o foto propia.',
            en: 'Customizable banner with Crystal, OLED, Console presets or custom photo.',
            zh: '支持晶透、OLED、主机预设或自定义图片横幅。',
          },
          {
            es: 'Clic en cualquier día del calendario para crear notas o recordatorios al instante.',
            en: 'Tap any calendar date to attach notes or scheduled reminders directly.',
            zh: '点击任意日期即可快速新建笔记或定时提醒。',
          },
          {
            es: 'Desliza hacia abajo o pulsa «Sinc» en la barra superior para actualizar con Google.',
            en: 'Pull down or tap «Sync» in the top bar to merge changes across Google devices.',
            zh: '下拉页面或点击顶部“同步”即可跨设备融合 Google 云端更新。',
          },
        ],
      },
      {
        heading: { es: 'Notas y Capas Flotantes', en: 'Notes & Floating Layer', zh: '笔记与悬浮图层' },
        points: [
          {
            es: 'Etiquetas rápidas, anclado superior, colores y modo Nota Flotante sobre toda la app.',
            en: 'Quick tags, pinning, color accents, and over-app Floating Sticky mode.',
            zh: '支持快速标签、置顶、配色标记及跨页面自由悬浮。',
          },
          {
            es: 'Botón global en barra superior para mostrar u ocultar todas las notas flotantes a la vez.',
            en: 'Global top-bar toggle shows or hides all floating notes in one click.',
            zh: '顶部工具栏支持一键显隐全部悬浮便签。',
          },
        ],
      },
    ],
  },
  {
    id: 'alarms',
    tabLabel: { es: '2. Alarmas & Voz', en: '2. Alarms & Voice', zh: '2. 闹钟与语音' },
    title: {
      es: 'Alarmas 3D, Notificaciones y Estudio de Voz AI',
      en: '3D Alarms, Lock-Screen Alerts & Voice AI Studio',
      zh: '全息闹钟、锁屏通知与 AI 语音钻石',
    },
    subtitle: {
      es: 'Tonos armónicos sintéticos, lectura TTS y 150 comandos en ES / EN / ZH.',
      en: 'Synthetic harmonic chimes, TTS speech, and 150 trilingual commands.',
      zh: '内置多音色铃声、TTS 语音播报与 150 条三语指令库。',
    },
    icon: <BellRing className="w-5 h-5 text-amber-400" />,
    accentGradient: 'linear-gradient(135deg, rgba(245,158,11,0.18), rgba(244,63,94,0.14))',
    sections: [
      {
        heading: { es: 'Alarmas y Recordatorios', en: 'Alarms & Reminders', zh: '闹钟与提醒事项' },
        points: [
          {
            es: 'Selector tipo rueda iOS 3D para fecha y hora con aviso holográfico y posponer (+5 / +10 min).',
            en: '3D iOS wheel picker with holographic alert pop-up and snooze (+5 / +10 min).',
            zh: '3D 滚轮选时与全息弹窗提醒，支持 5/10 分钟小睡延迟。',
          },
          {
            es: 'Sincronización con Service Worker para notificaciones en Android, iOS PWA y pantalla de bloqueo.',
            en: 'Service Worker scheduling dispatches OS & lock-screen notifications when permitted.',
            zh: '结合 Service Worker 推送桌面与移动端锁屏通知。',
          },
        ],
      },
      {
        heading: { es: 'Diamante de Voz AI (150 Comandos)', en: 'Voice AI Diamond (150 Commands)', zh: '语音钻石（150 条指令）' },
        points: [
          {
            es: 'Mantén pulsado el Diamante 3D para dictar o usa la caja de texto offline 100% local.',
            en: 'Hold the 3D Diamond to dictate or type commands offline 100% locally.',
            zh: '按住 3D 钻石口述或使用下方输入框离线本地解析。',
          },
          {
            es: 'Soporte horario exacto ES/EN/ZH (ej. «alarma mañana a la 1pm», «下午1点», «tomorrow at 1pm»).',
            en: 'Accurate AM/PM time extraction across Spanish, English, and Chinese.',
            zh: '精准识别中/英/西三语时间格式与 12/24 小时制。',
          },
        ],
      },
    ],
  },
  {
    id: 'spreadsheets',
    tabLabel: { es: '3. Hoja de cálculo', en: '3. Spreadsheet Pro', zh: '3. 专业表格' },
    title: {
      es: 'Hoja de cálculo Pro, Atajos PC/Mac, Gráficos y =AI()',
      en: 'Spreadsheet Pro, Shortcuts, Charts & =AI() Formulas',
      zh: '专业电子表格、快捷键、表格内图表与 =AI() 公式',
    },
    subtitle: {
      es: '101 filas por defecto, deshacer infinito por hoja, gráficos movibles dentro de la tabla.',
      en: '101 rows default, unlimited per-sheet Undo/Redo, and Excel-style charts inside the grid.',
      zh: '默认 101 行、分表无限撤销/重做、图表可直接移入表格自由排版。',
    },
    icon: <FileSpreadsheet className="w-5 h-5 text-emerald-400" />,
    accentGradient: 'linear-gradient(135deg, rgba(16,185,129,0.18), rgba(14,165,233,0.14))',
    sections: [
      {
        heading: { es: 'Atajos de teclado (Windows / Linux / Mac)', en: 'Keyboard Shortcuts (Win / Linux / Mac)', zh: '全平台键盘快捷键' },
        points: [
          {
            es: 'Ctrl/Cmd+C copiar · Ctrl/Cmd+X cortar · Ctrl/Cmd+V o Ctrl/Cmd+B pegar · Ctrl/Cmd+D clonar.',
            en: 'Ctrl/Cmd+C copy · Ctrl/Cmd+X cut · Ctrl/Cmd+V or Ctrl/Cmd+B paste · Ctrl/Cmd+D clone.',
            zh: 'Ctrl/Cmd+C 复制 · Ctrl/Cmd+X 剪切 · Ctrl/Cmd+V/B 粘贴 · Ctrl/Cmd+D 克隆。',
          },
          {
            es: 'Ctrl/Cmd+Z deshacer infinito · Ctrl/Cmd+Y rehacer · Supr/Del borrar selección · Ctrl/Cmd+M combinar.',
            en: 'Ctrl/Cmd+Z unlimited undo · Ctrl/Cmd+Y redo · Del clear cells · Ctrl/Cmd+M merge/unmerge.',
            zh: 'Ctrl/Cmd+Z 无限撤销 · Ctrl/Cmd+Y 重做 · Del 清除选区 · Ctrl/Cmd+M 合并/拆分。',
          },
        ],
      },
      {
        heading: { es: 'Menú Acciones, Gráficos en Tabla y =AI()', en: 'Actions Pop-Up, In-Grid Charts & =AI()', zh: '选区菜单、表内图表与 =AI()' },
        points: [
          {
            es: 'Pulsa «Acciones» o clic derecho en cualquier celda para abrir el menú emergente opcional.',
            en: 'Click «Actions» or right-click any cell to toggle the selection actions pop-up.',
            zh: '点击顶部“选区菜单”或右键单元格可弹出选区操作面板。',
          },
          {
            es: 'Usa la flecha «A la tabla» en cualquier gráfico dinámico inferior para moverlo y redimensionarlo sobre la tabla.',
            en: 'Use the «To grid» arrow on any lower chart to move, drag, and resize it inside the table.',
            zh: '点击下方动态图表右上角“移入表格”，即可在表格内自由拖动和缩放。',
          },
          {
            es: 'Escribe =AI("Resume puntos clave", A1:D6) para evaluar texto/datos con tu API o modelo local.',
            en: 'Write =AI("Summarize key points", A1:D6) to compute cells with active API or local model.',
            zh: '输入 =AI("总结要点", A1:D6) 即可调用外部 API 或本地模型在单元格生成结论。',
          },
        ],
      },
    ],
  },
  {
    id: 'agent_api_vs_local',
    tabLabel: { es: '4. Agente AI', en: '4. AI Agent Guide', zh: '4. AI 助手对比' },
    title: {
      es: 'Chat Agéntico AI: API Activa vs. Modo Local / Offline',
      en: 'Agentic AI Chat: Active Cloud API vs. Local / Offline Mode',
      zh: 'AI 专家助手全解：云端 API 模式 vs 本地离线模式',
    },
    subtitle: {
      es: 'Qué puede hacer el agente según el motor activo en Brain y la Hoja de cálculo.',
      en: 'Exact capabilities when connected to external Multi-API keys vs. running 100% locally.',
      zh: '详细了解连接 Multi-API 与使用本地模型时的完整能力差异。',
    },
    icon: <Bot className="w-5 h-5 text-violet-400" />,
    accentGradient: 'linear-gradient(135deg, rgba(139,92,246,0.22), rgba(56,189,248,0.16))',
    sections: [
      {
        heading: { es: 'Con API externa activa (Gemini / OpenAI / Claude / DeepSeek / Groq...)', en: 'With Active External API (Gemini / OpenAI / Claude / DeepSeek...)', zh: '当外部 API 已激活时（Multi-API）' },
        points: [
          {
            es: 'Diseña hojas completas por JSON estructurado (títulos, fórmulas complejas, estilos de moneda y gráficos).',
            en: 'Builds full spreadsheets via structured JSON (titles, custom formulas, currency formats, and charts).',
            zh: '通过结构化 JSON 一次生成完整财务表、复杂公式、货币样式及动态图表。',
          },
          {
            es: 'Conmuta automáticamente entre proveedores (Fusión APIs 7×8) si una clave agota cuota o falla.',
            en: 'Multi-API Fusion 7×8 automatically fails over across healthy keys if quota runs out.',
            zh: '开启 API 融合后，某密钥额度耗尽时会自动切换至下一可用提供商。',
          },
          {
            es: 'Genera respuestas abiertas y síntesis avanzadas en =AI() leyendo rangos multi-columna.',
            en: 'Produces rich natural-language synthesis for =AI() across wide cell ranges.',
            zh: '在 =AI() 单元格公式中结合上下文完成高质量摘要、分类与翻译。',
          },
        ],
      },
      {
        heading: { es: 'En Local / Offline (Air-Gap o Modelo Local descargado)', en: 'In Local / Offline Mode (Air-Gap or Downloaded Local Model)', zh: '本地 / 离线模式（气隙开关或已下载本地模型）' },
        points: [
          {
            es: 'Zero nube: crea al instante bloques de Flujo de caja, Presupuesto, Factura IVA, Inventario, Amortización, KPIs y ramas de Mapas 4K.',
            en: 'Zero cloud upload: instantly builds Cash Flow, Budget, Tax Invoice, Inventory, KPI blocks, Charts & 4K Mind Map branches.',
            zh: '零网络隐私执行：本地实时创建现金流、预算、含税发票、库存、KPI 模块、图表与 4K 脑图分支。',
          },
          {
            es: 'Si descargas un modelo en Ajustes > Modelos Locales, el chat y =AI() muestran el modelo y versión activa con botón «Preferir Local».',
            en: 'With a Phase 2 local model downloaded, chat & =AI() display active model/version and a «Prefer Local» switch.',
            zh: '在设置中下载本地模型后，对话与 =AI() 会显示当前模型版本，并可一键“切换本地模型”。',
          },
          {
            es: 'Todo cambio del agente guarda un Checkpoint para deshacer en 1 clic («Deshacer cambio»).',
            en: 'Every agent mutation records a 1-click restore Checkpoint («Undo change»).',
            zh: '每次 AI 助手改动都会自动记录检查点，随时一键撤回。',
          },
        ],
      },
    ],
  },
  {
    id: 'maps_sandbox',
    tabLabel: { es: '5. Mapas & Sandbox', en: '5. Maps & Sandbox', zh: '5. 4K 脑图与沙盒' },
    title: {
      es: 'Mapas Mentales 4K, Plantillas y Sandbox HTML5',
      en: '4K Mind Maps, Custom Templates & HTML5 Sandbox',
      zh: '4K 思维导图、自定义模板与 HTML5 沙盒',
    },
    subtitle: {
      es: 'Exporta diagramas 4K editables hacia la Hoja de cálculo o ejecuta código offline.',
      en: 'Attach editable 4K maps inside Spreadsheets or preview local HTML/JS micro-apps.',
      zh: '支持将 4K 导图嵌入表格实时编辑，并本地沙盒预览交互小应用。',
    },
    icon: <Globe2 className="w-5 h-5 text-cyan-400" />,
    accentGradient: 'linear-gradient(135deg, rgba(6,182,212,0.18), rgba(168,85,247,0.16))',
    sections: [
      {
        heading: { es: 'Mapas Mentales 4K & Plantillas', en: '4K Mind Maps & Templates', zh: '4K 思维导图与模板库' },
        points: [
          {
            es: 'Guarda cualquier diseño tuyo en «Plantillas» y adjunta mapas en Hoja de cálculo con «Adjuntar».',
            en: 'Save custom maps into «Templates» and attach live editable maps into Spreadsheets via «Attach».',
            zh: '可将自制导图保存至“模板”，并通过“插入扩展”嵌入电子表格内部。',
          },
          {
            es: 'Curvas Bézier, ortogonales o rectas, zoom libre y exportación PNG 4K de alta nitidez.',
            en: 'Bezier, orthogonal, or straight connectors, smooth zoom, and crisp 4K PNG export.',
            zh: '支持贝塞尔/直角/直线连线、自由缩放与超清 4K PNG 导出。',
          },
        ],
      },
      {
        heading: { es: 'Links/RSS y Sandbox', en: 'Links/RSS & Sandbox', zh: '链接/RSS 与 HTML5 沙盒' },
        points: [
          {
            es: 'Lector interno limpio (sin anuncios), Pocket Share Target y fuentes RSS agrupadas.',
            en: 'Clean built-in reader, Web Share Target capture, and offline-cached RSS feeds.',
            zh: '内置纯净阅读器、浏览器分享采集与离线 RSS 阅读列表。',
          },
          {
            es: 'Sandbox ejecuta HTML/CSS/JS aislado en el navegador con historial de puntos de control.',
            en: 'Sandbox runs isolated browser HTML/CSS/JS apps with versioned restore checkpoints.',
            zh: '沙盒在本地隔离渲染 HTML/CSS/JS 并支持多版本快照回溯。',
          },
        ],
      },
    ],
  },
  {
    id: 'team_sync',
    tabLabel: { es: '6. Equipo & Sync', en: '6. Team & Sync', zh: '6. 协作与同步' },
    title: {
      es: 'Salas de Equipo Seguras, Roles RBAC y Sincronización Google',
      en: 'Secure Team Rooms, RBAC Roles & Google Cloud Sync',
      zh: '加密协作房间、角色权限与 Google 云同步',
    },
    subtitle: {
      es: 'Comparte salas con contraseña, límite de participantes, chat en vivo y videollamada P2P.',
      en: 'Password-protected rooms, participant caps, live room chat, and collaborative screen.',
      zh: '支持房间密码、人数上限、团队实时群聊与协同共享看板。',
    },
    icon: <Users className="w-5 h-5 text-rose-400" />,
    accentGradient: 'linear-gradient(135deg, rgba(244,63,94,0.18), rgba(59,130,246,0.16))',
    sections: [
      {
        heading: { es: 'Salas Editables y Seguridad', en: 'Editable Rooms & Security', zh: '可编辑房间与安全校验' },
        points: [
          {
            es: 'Configura nombre, contraseña de acceso y cupo máximo de participantes; puedes editar o borrar salas.',
            en: 'Set room name, optional passcode, and max participant count; edit or delete rooms anytime.',
            zh: '支持设定房间名称、进入密码及人数上限，并随时编辑或删除房间。',
          },
          {
            es: 'Control de acceso por roles (Solo Ver, Editor, Admin) sobre notas, alarmas y pantalla compartida.',
            en: 'Role-Based Access Control (Viewer, Editor, Admin) across shared views and actions.',
            zh: '提供只读、编辑、管理员三级角色控制。',
          },
        ],
      },
      {
        heading: { es: 'Sincronización Cuenta Google', en: 'Google Account Sync', zh: 'Google 账号云同步' },
        points: [
          {
            es: 'Solo tus datos personales se sincronizan con Firebase; tus claves Multi-API y modelos locales quedan exclusivamente en tu dispositivo.',
            en: 'Only your workspace data syncs via Firebase; Multi-API keys & local models always remain strictly on-device.',
            zh: '仅工作区业务数据同步至 Google Firebase，Multi-API 密钥与本地模型严格留在当前设备。',
          },
        ],
      },
    ],
  },
  {
    id: 'local_models',
    tabLabel: { es: '7. Modelos Locales', en: '7. Local Models', zh: '7. 本地模型' },
    title: {
      es: 'Motor IA Fase 2: Modelos PC vs. Smartphone / iPad / iPhone',
      en: 'Phase 2 Local AI Engine: Desktop PC vs. Smartphone / iPad / iPhone',
      zh: '第二阶段本地 AI 引擎：桌面 PC vs 手机 / iPad / iPhone',
    },
    subtitle: {
      es: 'Catálogo separado por dispositivo con telemetría en vivo, pausa segura y timbre armónico.',
      en: 'Device-separated models with real-time download telemetry, safe auto-pause/resume & gentle chime.',
      zh: '按设备硬件智能分流，支持实时速度/剩余量监控、断网或切后台自动暂停续传及温和提示音。',
    },
    icon: <Cpu className="w-5 h-5 text-emerald-400" />,
    accentGradient: 'linear-gradient(135deg, rgba(16,185,129,0.20), rgba(14,165,233,0.16))',
    sections: [
      {
        heading: { es: 'Detección automática y requisitos claros', en: 'Auto-Detection & Clear Requirements', zh: '自动硬件检测与明确配置要求' },
        points: [
          {
            es: 'Detecta PC de escritorio (WebGPU/8 GB+) frente a iPhone/iPad/Android (cuantizados ultra-ligeros 3–6 GB).',
            en: 'Distinguishes Desktop PCs (WebGPU/8GB+) from iPhone/iPad/Android (compact quantized models).',
            zh: '自动区分桌面 PC（推荐 WebGPU/8GB+ 内存）与移动端（轻量化低功耗模型）。',
          },
          {
            es: 'Cada tarjeta muestra especialidad, RAM/VRAM requerida, almacenamiento libre y aceleración compatible.',
            en: 'Each card displays specialty, required RAM/VRAM, free storage, and browser acceleration support.',
            zh: '每张模型卡片清晰列出擅长领域、内存/显存需求、磁盘空间及加速接口。',
          },
        ],
      },
      {
        heading: { es: 'Telemetría, Pausa Segura y Sonido Final', en: 'Telemetry, Safe Pause & Chime', zh: '下载遥测、断点续传与完成铃声' },
        points: [
          {
            es: 'Monitoriza %, tamaño restante vs total, velocidad (MB/s) y tiempo estimado (ETA).',
            en: 'Tracks %, remaining/total size, live speed (MB/s), and estimated time remaining (ETA).',
            zh: '实时显示完成百分比、剩余与总大小、瞬时速度（MB/s）与预计剩余时间。',
          },
          {
            es: 'Si cae internet o pasas la app a segundo plano, pausa en el byte exacto y reanuda al volver.',
            en: 'If connection drops or app moves to background, pauses safely and resumes automatically when restored.',
            zh: '如遇断网或切换标签页至后台，自动安全暂停并在恢复后无缝续传。',
          },
        ],
      },
    ],
  },
  {
    id: 'settings_security',
    tabLabel: { es: '8. Ajustes & Seguridad', en: '8. Settings & Safety', zh: '8. 设置与安全' },
    title: {
      es: 'Ajustes Completos: Temas, Háptica, Air-Gap y Respaldos',
      en: 'Complete Settings: Themes, Haptics, Air-Gap & Backups',
      zh: '全部设置功能详解：主题、音效、离线气隙与备份恢复',
    },
    subtitle: {
      es: 'Control total de privacidad, apariencia, paquetes offline y puntos de restauración.',
      en: 'Full control over visual themes, Base64 haptic sounds, offline packs, and snapshots.',
      zh: '全面掌控视觉主题、自定义 Base64 音效、离线资源包及一键快照恢复。',
    },
    icon: <Settings className="w-5 h-5 text-indigo-400" />,
    accentGradient: 'linear-gradient(135deg, rgba(99,102,241,0.20), rgba(236,72,153,0.14))',
    sections: [
      {
        heading: { es: 'Personalización y Air-Gap', en: 'Customization & Air-Gap', zh: '个性化与离线隔离' },
        points: [
          {
            es: 'Idioma instantáneo ES / EN / ZH y 4 temas exclusivos (Crystal Glass, Dark OLED, Gamer Pink, Gamer Blue).',
            en: 'Instant ES/EN/ZH switching and 4 themes (Crystal Glass, Dark OLED, Gamer Pink, Gamer Blue).',
            zh: '支持三语即时切换与 4 套主题风格（晶透、暗夜 OLED、电竞粉、赛博蓝）。',
          },
          {
            es: 'Interruptor Air-Gap en la barra superior: bloquea toda conexión externa para trabajo privado 100% local.',
            en: 'Top-bar Air-Gap switch intercepts outbound network calls for strict private offline sessions.',
            zh: '顶部“离线气隙”开关可一键拦截外部网络请求，保障纯本地安全会话。',
          },
          {
            es: '5 sonidos hápticos integrados + subida de audio propio o Base64 + este mismo Manual Holográfico con sonido real de papel.',
            en: '5 built-in haptic clicks + custom Base64/audio upload + this Holographic Guide with Base64 paper turn sound.',
            zh: '内置 5 种触感音效并支持上传自定义音频/Base64，本手册附带真实 Base64 纸张翻页声。',
          },
        ],
      },
      {
        heading: { es: 'Copias JSON y Puntos de Restauración', en: 'JSON Backups & Restore Points', zh: 'JSON 备份与历史还原点' },
        points: [
          {
            es: 'Exporta e importa todo tu IndexedDB (Fusionar o Reemplazar) y usa Puntos de Restauración antes de sincronizar.',
            en: 'Export/Import full IndexedDB snapshots (Merge or Replace) and restore pre-sync checkpoints.',
            zh: '支持一键导出/导入全量 JSON 数据（合并或覆盖）及同步前安全还原点。',
          },
        ],
      },
    ],
  },
];

interface SettingsGuideBookProps {
  lang: LangCode;
  onHaptic: () => void;
}

export const SettingsGuideBook: React.FC<SettingsGuideBookProps> = ({ lang, onHaptic }) => {
  const [pageIdx, setPageIdx] = useState(0);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const [animKey, setAnimKey] = useState(0);
  const [pageSoundEnabled, setPageSoundEnabled] = useState(true);

  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const total = GUIDE_CHAPTERS.length;
  const current = GUIDE_CHAPTERS[pageIdx] || GUIDE_CHAPTERS[0];

  const goToPage = (targetIdx: number) => {
    const clamped = Math.max(0, Math.min(total - 1, targetIdx));
    if (clamped === pageIdx) return;
    onHaptic();
    if (pageSoundEnabled) {
      playPageTurnSound(true);
    }
    setDirection(clamped > pageIdx ? 'next' : 'prev');
    setPageIdx(clamped);
    setAnimKey((k) => k + 1);
  };

  return (
    <section
      data-testid="settings-holographic-guide"
      className="vico-glass rounded-2xl p-5 sm:p-6 space-y-4 overflow-hidden"
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3">
          <BookOpen className="w-5 h-5 text-sky-500 mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display font-bold text-lg">
              {L(
                'Manual y Guía Holográfica VICO DAILY',
                'VICO DAILY Holographic Manual & Guide',
                'VICO DAILY 全息互动使用手册'
              )}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--vico-text-muted)' }}>
              {L(
                'Todas las funciones paso a paso, Ajustes y Chat Agéntico (API activa vs. Local), con sonido de página real.',
                'Every feature step by step, Settings & Agentic Chat (Active API vs. Local), with Base64 paper-turn sound.',
                '逐页详解全部功能、设置项与 AI 助手（在线 API 与本地模式差异），配真实现场翻页音效。'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onHaptic();
              setPageSoundEnabled((v) => !v);
            }}
            data-testid="guide-sound-toggle"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{
              background: 'var(--vico-surface-subtle)',
              borderColor: 'var(--vico-border)',
            }}
            title={L(
              'Activar o silenciar sonido de papel al pasar página (Base64)',
              'Toggle Base64 paper page-turn sound',
              '开关 Base64 纸张翻页音效'
            )}
          >
            {pageSoundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-sky-500" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 opacity-60" />
            )}
            <span>
              {pageSoundEnabled
                ? L('Sonido Papel ON', 'Page Sound ON', '翻页声开启')
                : L('Silenciado', 'Muted', '已静音')}
            </span>
          </button>

          <span
            data-testid="guide-page-indicator"
            className="font-mono-code text-xs font-bold px-2.5 py-1.5 rounded-xl border tabular-nums"
            style={{
              background: 'var(--vico-surface-subtle)',
              borderColor: 'var(--vico-border)',
            }}
          >
            {pageIdx + 1} / {total}
          </span>
        </div>
      </div>

      {/* Chapter Quick Jump Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {GUIDE_CHAPTERS.map((ch, idx) => {
          const active = idx === pageIdx;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => goToPage(idx)}
              data-testid={`guide-tab-${ch.id}`}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border whitespace-nowrap cursor-pointer transition-colors shrink-0"
              style={
                active
                  ? {
                      background: 'var(--vico-accent)',
                      color: 'var(--vico-accent-fg)',
                      borderColor: 'transparent',
                    }
                  : {
                      background: 'var(--vico-surface-subtle)',
                      borderColor: 'var(--vico-border)',
                      color: 'var(--vico-text-muted)',
                    }
              }
            >
              {ch.tabLabel[lang]}
            </button>
          );
        })}
      </div>

      {/* Holographic Iridescent Paginated Card */}
      <div className="relative rounded-2xl p-[1.5px] holo-iridescent-rim shadow-xl">
        <article
          key={`${current.id}_${animKey}`}
          data-testid="guide-active-card"
          data-chapter-id={current.id}
          className={`rounded-[15px] p-4 sm:p-6 space-y-4 ${
            direction === 'next' ? 'holo-page-turn-next' : 'holo-page-turn-prev'
          }`}
          style={{
            background: 'var(--vico-surface-strong)',
          }}
        >
          {/* Specular Top Card Header */}
          <div
            className="rounded-xl p-4 border flex items-start justify-between gap-3 flex-wrap"
            style={{
              background: current.accentGradient,
              borderColor: 'var(--vico-border-strong)',
            }}
          >
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  background: 'var(--vico-surface-strong)',
                  borderColor: 'var(--vico-border)',
                }}
              >
                {current.icon}
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-mono-code uppercase tracking-wider font-bold text-sky-500">
                  {L(`Página ${pageIdx + 1} de ${total}`, `Page ${pageIdx + 1} of ${total}`, `第 ${pageIdx + 1} / ${total} 页`)}
                </span>
                <h3 className="font-display font-bold text-base sm:text-lg leading-snug mt-0.5">
                  {current.title[lang]}
                </h3>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--vico-text-muted)' }}>
                  {current.subtitle[lang]}
                </p>
              </div>
            </div>
          </div>

          {/* Chapter Two-Column Content */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {current.sections.map((sec, sIdx) => (
              <div
                key={sIdx}
                className="rounded-xl p-4 border space-y-2.5"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                }}
              >
                <h4 className="font-display font-bold text-xs sm:text-sm tracking-tight">
                  {sec.heading[lang]}
                </h4>
                <ul className="space-y-2">
                  {sec.points.map((pt, pIdx) => (
                    <li
                      key={pIdx}
                      className="text-xs leading-relaxed flex items-start gap-2"
                      style={{ color: 'var(--vico-text-muted)' }}
                    >
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" />
                      <span>{pt[lang]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </article>
      </div>

      {/* Pagination Controls */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          disabled={pageIdx === 0}
          onClick={() => goToPage(pageIdx - 1)}
          data-testid="guide-prev-btn"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-40"
          style={{
            background: 'var(--vico-surface-subtle)',
            borderColor: 'var(--vico-border)',
          }}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{L('Anterior', 'Previous', '上一页')}</span>
        </button>

        <div className="flex items-center gap-1.5" aria-label="Pagination dots">
          {GUIDE_CHAPTERS.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => goToPage(idx)}
              aria-label={`Page ${idx + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === pageIdx ? 'w-6 bg-sky-500' : 'w-2 bg-slate-400/45 hover:bg-slate-400/75'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          disabled={pageIdx === total - 1}
          onClick={() => goToPage(pageIdx + 1)}
          data-testid="guide-next-btn"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40"
          style={{
            background: 'var(--vico-accent)',
            color: 'var(--vico-accent-fg)',
          }}
        >
          <span>{L('Siguiente', 'Next', '下一页')}</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
};
