import type { LangCode } from '../types';

export interface LocalizedSublema {
  es: string;
  en: string;
  zh: string;
}

/**
 * 100 unique dynamic sublemas translated across Spanish (ES), English (EN), and Chinese (ZH).
 * Selected non-repeatably on every application launch.
 */
export const SUBLEMAS: LocalizedSublema[] = [
  { es: 'Tu mente, tus reglas, tus datos en tu dispositivo.', en: 'Your mind, your rules, your data on your device.', zh: '你的思维，你的规则，数据常驻你的设备。' },
  { es: 'Cero servidores curiosos. Cien por ciento tuyo.', en: 'Zero curious servers. One hundred percent yours.', zh: '零窥探服务器，百分百属于你。' },
  { es: 'Claridad diaria diseñada para trabajar sin conexión.', en: 'Daily clarity engineered to work offline.', zh: '专为离线专注打造的每日清晰感。' },
  { es: 'Privacidad silenciosa, velocidad cristalina.', en: 'Quiet privacy, crystalline speed.', zh: '静谧隐私，晶莹极速。' },
  { es: 'Cada idea permanece bajo tu llave local.', en: 'Every idea stays under your local key.', zh: '每一个灵感都锁在你的本地密钥之下。' },
  { es: 'Enfócate en crear; nosotros aislamos el ruido.', en: 'Focus on creating; we isolate the noise.', zh: '专注于创造，由我们隔离喧嚣。' },
  { es: 'Productividad soberana para equipos y mentes libres.', en: 'Sovereign productivity for free minds and teams.', zh: '献给自由思想与团队的自主生产力。' },
  { es: 'Sin rastreadores, sin telemetría, sin distracciones.', en: 'No trackers, no telemetry, no distractions.', zh: '无追踪器，无遥测，无干扰。' },
  { es: 'Un solo toque para blindar tu tráfico de red.', en: 'One tap to air-gap your network traffic.', zh: '一键物理级隔离你的网络流量。' },
  { es: 'Tus notas flotan contigo donde más las necesitas.', en: 'Your notes float right where you need them.', zh: '你的笔记随时悬浮在最需要的地方。' },
  { es: 'Organiza el presente sin hipotecar tu privacidad.', en: 'Organize today without mortgaging your privacy.', zh: '规划当下，绝不以隐私为代价。' },
  { es: 'Arquitectura local-first pensada para durar años.', en: 'Local-first architecture built to last for years.', zh: '面向长久使用的本地优先架构。' },
  { es: 'Habla en tu idioma; Diamante lo convierte en acción.', en: 'Speak your language; Diamond turns it into action.', zh: '说出你的语言，钻石助手即刻化为行动。' },
  { es: 'Control total en modo avión o en la nube elegida.', en: 'Total control in airplane mode or your chosen cloud.', zh: '飞行模式或自选云端，全程尽在掌握。' },
  { es: 'Precisión de calendario con densidad ejecutiva.', en: 'Calendar precision with executive density.', zh: '高密度专业日历，精准掌控日程。' },
  { es: 'Despierta con calma, recuerda con exactitud.', en: 'Wake with calm, remember with accuracy.', zh: '从容唤醒，精准提醒每一刻。' },
  { es: 'Donde la seguridad empresarial se siente ligera.', en: 'Where enterprise security feels effortless.', zh: '让企业级安全变得轻盈自如。' },
  { es: 'Menos fricción, más progreso real cada mañana.', en: 'Less friction, more real progress every morning.', zh: '减少阻力，每个清晨收获真正进展。' },
  { es: 'Experimenta código en vivo dentro de tu caja aislada.', en: 'Prototype live code inside your isolated sandbox.', zh: '在隔离沙盒中实时预览与构建代码。' },
  { es: 'Guarda la web esencial y léela sin anuncios.', en: 'Save the essential web and read it ad-free.', zh: '收藏网页精华，享受无广告纯净阅读。' },
  { es: 'Tu agenda responde en milisegundos, incluso sin Wi-Fi.', en: 'Your schedule responds in milliseconds, even offline.', zh: '即便没有网络，日程也以毫秒级响应。' },
  { es: 'Colabora en vivo definiendo exactamente quién edita.', en: 'Collaborate live with exact control over permissions.', zh: '实时协作，精细掌控每位成员权限。' },
  { es: 'La calma visual también es una herramienta de poder.', en: 'Visual calm is also a tool of power.', zh: '视觉上的宁静，同样是一种力量。' },
  { es: 'Captura un pensamiento antes de que se evapore.', en: 'Capture a thought before it fades away.', zh: '在灵感消逝之前，将其稳稳留住。' },
  { es: 'Tres idiomas, un espacio de trabajo sin fronteras.', en: 'Three languages, one borderless workspace.', zh: '三种语言，同一个无界工作空间。' },
  { es: 'Respalda toda tu vida digital en un solo archivo JSON.', en: 'Back up your entire digital workspace in one JSON.', zh: '一个 JSON 文件即可完整备份你的数字空间。' },
  { es: 'Inspirado en la fluidez táctil de las consolas modernas.', en: 'Inspired by the tactile fluidity of modern consoles.', zh: '汲取现代掌机的丝滑触控交互灵感。' },
  { es: 'Protege secretos corporativos sin perder agilidad.', en: 'Protect corporate secrets without losing agility.', zh: '守护商业机密，同时保持敏捷高效。' },
  { es: 'Información científica fresca sin algoritmos tóxicos.', en: 'Fresh science news without toxic algorithms.', zh: '纯净前沿科技资讯，告别算法焦虑。' },
  { es: 'Diseñado para mentes que exigen orden y belleza.', en: 'Crafted for minds that demand order and beauty.', zh: '为追求秩序与美感的头脑精心雕琢。' },
  { es: 'Tu oficina portátil cabe en un navegador offline.', en: 'Your portable office fits inside an offline browser.', zh: '你的便携办公室，就在离线浏览器中。' },
  { es: 'Convierte cada enlace guardado en conocimiento útil.', en: 'Turn every saved link into durable knowledge.', zh: '将每一条收藏链接转化为持久知识。' },
  { es: 'Alarmas tridimensionales imposibles de ignorar.', en: 'Three-dimensional alarms impossible to miss.', zh: '立体全息闹钟，重要时刻绝不错过。' },
  { es: 'Bloquea tus notas flotantes contra toques accidentales.', en: 'Lock your floating notes against accidental taps.', zh: '一键锁定悬浮便签，防止误触改动。' },
  { es: 'Cada segundo ahorrado vuelve a tu tiempo libre.', en: 'Every second saved returns to your free time.', zh: '省下的每一秒，都回归你的自由生活。' },
  { es: 'Independencia digital desde el primer clic.', en: 'Digital independence from the very first click.', zh: '从第一次点击开始，拥抱数字独立。' },
  { es: 'Tu memoria extendida, cifrada por aislamiento real.', en: 'Your extended memory, guarded by true isolation.', zh: '你的外部大脑，由真正的隔离机制守护。' },
  { es: 'Sin suscripciones ocultas ni bloqueos de proveedor.', en: 'No hidden subscriptions, no vendor lock-in.', zh: '无隐藏订阅，无平台锁定束缚。' },
  { es: 'Construye mini-apps locales y guárdalas en tu biblioteca.', en: 'Build local mini-apps and store them in your library.', zh: '打造本地微应用，永久收入个人应用库。' },
  { es: 'Ritmo sereno para jornadas de alta exigencia.', en: 'A serene rhythm for high-stakes workdays.', zh: '在高强度工作日中保持从容节奏。' },
  { es: 'La simplicidad cristalina supera al caos de mil pestañas.', en: 'Crystal simplicity beats a chaos of a thousand tabs.', zh: '晶莹极简，胜过上千个杂乱标签页。' },
  { es: 'Tu voz ordena, tu dispositivo obedece sin subir audio.', en: 'Your voice commands locally without storing cloud audio.', zh: '语音指令本地处理，安心高效无负担。' },
  { es: 'Cuatro atmósferas visuales adaptadas a tu momento.', en: 'Four visual atmospheres tuned to your mood.', zh: '四种专属视觉主题，随心切换氛围。' },
  { es: 'Lee, imprime o comparte artículos con un solo gesto.', en: 'Read, print, or share articles in a single gesture.', zh: '阅读、打印或分享文章，一气呵成。' },
  { es: 'Prioriza lo vital y archiva lo urgente con elegancia.', en: 'Prioritize the vital and finish the urgent cleanly.', zh: '聚焦关键要务，优雅完成每项急事。' },
  { es: 'Versión tras versión, tus checkpoints te respaldan.', en: 'Version by version, checkpoints have your back.', zh: '每个版本检查点，都为你的创作兜底。' },
  { es: 'Diseñado con rigor de ingeniería y calma editorial.', en: 'Built with engineering rigor and editorial calm.', zh: '兼具工程严谨与编辑级优雅气质。' },
  { es: 'Tonos polifónicos suaves que respetan tu concentración.', en: 'Gentle polyphonic tones that respect your focus.', zh: '柔和复音提示音，温柔呵护你的专注力。' },
  { es: 'Haz visible toda tu semana de un solo vistazo.', en: 'See your entire week at a single glance.', zh: '一周全局安排，一眼尽收眼底。' },
  { es: 'Tu privacidad no es un extra: es el cimiento.', en: 'Your privacy is not an add-on; it is the foundation.', zh: '隐私不是附加功能，而是产品基石。' },
  { es: 'Lleva tus adjuntos e imágenes incluso en un vuelo.', en: 'Carry attachments and images even on a flight.', zh: '即使在万米高空，附件图片依然随手可得。' },
  { es: 'De una nota rápida a un plan completo en segundos.', en: 'From quick note to complete plan in seconds.', zh: '几秒之内，让随手记录成长为完整计划。' },
  { es: 'Instálala como app nativa en escritorio o móvil.', en: 'Install it like a native app on desktop or mobile.', zh: '在桌面或手机一键安装，畅享原生体验。' },
  { es: 'La tecnología debe servirte en silencio.', en: 'Technology should serve you in silence.', zh: '好的科技，应当在静默中为你效力。' },
  { es: 'Respira profundo: hoy tienes todo bajo control.', en: 'Take a breath: today everything is under control.', zh: '深呼吸，今天的一切都在掌控之中。' },
  { es: 'Anotaciones de alto contraste para mentes analíticas.', en: 'High-contrast notes for analytical minds.', zh: '高对比度笔记，专为理性思考者设计。' },
  { es: 'Comparte sesiones con invitados sin ceder tu cuenta.', en: 'Share guest sessions without handing over your account.', zh: '与访客安全协作，无需交出个人账号。' },
  { es: 'Modo Dark OLED puro para noches productivas.', en: 'True Dark OLED mode for late-night focus.', zh: '纯粹 OLED 深黑模式，守护夜间高效时光。' },
  { es: 'Cada tarea cumplida construye tu mejor versión.', en: 'Every completed task builds your finest day.', zh: '每完成一项任务，都在成就更好的自己。' },
  { es: 'Lector RSS libre de ruido para lectores exigentes.', en: 'Noise-free RSS reading for discerning minds.', zh: '纯净 RSS 阅读器，献给挑剔的深度读者。' },
  { es: 'Exporta, migra o reinicia tus datos cuando quieras.', en: 'Export, migrate, or wipe your data anytime.', zh: '随时导出、迁移或清空数据，完全由你做主。' },
  { es: 'Minimiza tus ideas a dos palabras y sigue fluyendo.', en: 'Shrink notes to two words and stay in flow.', zh: '将便签折叠为两个关键词，持续保持心流。' },
  { es: 'Un puente limpio entre tu navegador y tus proyectos.', en: 'A clean bridge between your browser and your work.', zh: '连接浏览器与核心项目的清爽桥梁。' },
  { es: 'Planifica el mes con hasta seis líneas claras por día.', en: 'Plan your month with six clear lines per day.', zh: '每日六行清晰排期，月度计划井井有条。' },
  { es: 'Feedback háptico sutil en cada toque intencional.', en: 'Subtle haptic audio feedback on every intentional tap.', zh: '每一次点击，都伴随细腻悦耳的触感音效。' },
  { es: 'Sin esperas de carga, sin pantallas en blanco.', en: 'No loading spinners, no blank white screens.', zh: '告别加载等待，拒绝空白卡顿页面。' },
  { es: 'Tu espacio personal blindado con IndexedDB local.', en: 'Your personal vault backed by local IndexedDB.', zh: '基于本地 IndexedDB 的私人数据金库。' },
  { es: 'Invita por WhatsApp o correo con un solo clic.', en: 'Invite via WhatsApp or email with one click.', zh: '通过邮件或 WhatsApp 一键发起协作邀请。' },
  { es: 'Pensado para ingenieros, médicos, creativos y líderes.', en: 'Built for engineers, doctors, creators, and leaders.', zh: '为工程师、医生、创作者与决策者而生。' },
  { es: 'El orden externo despeja el talento interno.', en: 'External order unlocks internal talent.', zh: '外在的井然秩序，释放内在的无限才华。' },
  { es: 'Compara asistentes de IA junto a tu propio sandbox.', en: 'Pair AI chat hubs right beside your live sandbox.', zh: '多 AI 对话中心与实时沙盒并排联动。' },
  { es: 'Haz zoom hasta el 90% en cualquier nota cuando profundices.', en: 'Expand any floating note to 90% when going deep.', zh: '深度思考时，一键将悬浮便签放大至 90%。' },
  { es: 'Etiquetas inteligentes generadas al instante al compartir.', en: 'Smart tags generated instantly when sharing links.', zh: '分享链接瞬间自动生成智能分类标签。' },
  { es: 'Precisión suiza con estética de cristal líquido.', en: 'Swiss precision wrapped in liquid crystal aesthetics.', zh: '瑞士级精准体验，融入液态水晶美学。' },
  { es: 'Ciento cincuenta comandos de voz listos sin internet.', en: 'One hundred fifty voice commands ready offline.', zh: '150 条三语语音指令，离线随时待命。' },
  { es: 'Domina tus recordatorios con tacto de rueda 3D.', en: 'Dial in reminders with a tactile 3D wheel picker.', zh: '立体 3D 滚轮选择器，指尖精准设定时间。' },
  { es: 'Tus datos nunca salen a menos que tú lo autorices.', en: 'Your data never leaves unless you say so.', zh: '未经你的明确授权，数据绝不离开设备。' },
  { es: 'Acelera decisiones manteniendo el contexto a la vista.', en: 'Accelerate decisions by keeping context in view.', zh: '让上下文常驻视野，大幅提升决策效率。' },
  { es: 'Modo lectura de alto contraste para cuidar tu vista.', en: 'High-contrast reader mode built to protect your eyes.', zh: '高对比度阅读模式，体贴保护你的双眼。' },
  { es: 'Convierte ideas sueltas en artefactos HTML compartibles.', en: 'Turn raw ideas into shareable HTML artifacts.', zh: '将零散构想即刻打包为可分享的 HTML 作品。' },
  { es: 'Cada mañana comienza mejor con un panel limpio.', en: 'Every morning starts better with a calm dashboard.', zh: '每一个美好的清晨，从清爽的仪表盘开始。' },
  { es: 'Listo para web, escritorio, iPad y Android TWA.', en: 'Ready for web, desktop, iPad, and Android TWA.', zh: '全面适配网页、桌面、iPad 与安卓安装。' },
  { es: 'Fija hasta diez notas clave en cada categoría.', en: 'Pin up to ten key notes inside every category.', zh: '每个分类支持置顶多达十条核心笔记。' },
  { es: 'Haz que lo importante brille y lo trivial desaparezca.', en: 'Let what matters shine and the trivial fade.', zh: '让真正重要的闪耀，让琐碎自然退场。' },
  { es: 'Comparte tu pantalla interactiva con roles claros.', en: 'Share your interactive workspace with clear roles.', zh: '以清晰的角色权限共享你的交互式工作台。' },
  { es: 'Paquetes offline descargables para viajar sin red.', en: 'Downloadable offline packs built for zero-signal trips.', zh: '可下载离线资源包，无信号旅途同样从容。' },
  { es: 'Sube tus propios sonidos hápticos o pégalos en Base64.', en: 'Upload custom haptic sounds or paste Base64 audio.', zh: '支持上传自定义音效或直接粘贴 Base64 音频。' },
  { es: 'Estabilidad silenciosa cuando el mundo se desconecta.', en: 'Quiet resilience whenever the world goes offline.', zh: '即便世界断网，你的工作依然稳如磐石。' },
  { es: 'Menos aplicaciones dispersas, más foco unificado.', en: 'Fewer scattered apps, more unified focus.', zh: '告别零散应用切换，重拾高度统一专注。' },
  { es: 'Reflejos especulares que responden a cada movimiento.', en: 'Specular light halos that respond to every move.', zh: '灵动镜面光晕，随你的每一次移动轻盈流转。' },
  { es: 'Creado para quienes valoran la velocidad instantánea.', en: 'Crafted for people who value instant speed.', zh: '专为珍惜每一毫秒响应速度的你而造。' },
  { es: 'Tus alarmas posponen a tu ritmo: cinco, diez o quince.', en: 'Snooze on your terms: five, ten, or fifteen minutes.', zh: '按你的节奏贪睡：五分钟、十分钟或十五分钟。' },
  { es: 'Mantén ciencia, medicina y tecnología en tu horizonte.', en: 'Keep science, medicine, and tech on your horizon.', zh: '科技、科学与医学前沿动态尽在视野。' },
  { es: 'Un solo hogar cristalino para notas, citas y código.', en: 'One crystalline home for notes, events, and code.', zh: '笔记、日程与代码，汇聚于一处晶莹空间。' },
  { es: 'Aprende cada función en minutos con la guía visual.', en: 'Master every feature in minutes with the visual guide.', zh: '通过交互式双语指南，几分钟精通全部功能。' },
  { es: 'Diseño honesto: sin adornos vacíos ni ruido falso.', en: 'Honest design: no empty gimmicks, no fake noise.', zh: '真诚设计：拒绝浮夸噱头与虚假干扰。' },
  { es: 'Tu jornada merece una herramienta a tu altura.', en: 'Your workday deserves a tool built to your standard.', zh: '你的每一天，都值得配得上高标准的工具。' },
  { es: 'Privacidad real verificable: cero tráfico externo.', en: 'Verifiable real privacy: zero external traffic.', zh: '真实可验证的隐私防护：零外部流量泄漏。' },
  { es: 'Empuja el diamante, dicta tu idea y sigue avanzando.', en: 'Nudge the diamond, speak your idea, keep moving.', zh: '轻推钻石按钮，口述灵感，步履不停。' },
  { es: 'Bienvenido a tu ritual diario de claridad y control.', en: 'Welcome to your daily ritual of clarity and control.', zh: '欢迎开启属于你的每日清晰与掌控仪式。' },
];

export function pickNextSublemaIndex(previousIndex: number): number {
  const total = SUBLEMAS.length;
  if (total <= 1) return 0;
  let next = Math.floor(Math.random() * total);
  if (next === previousIndex) {
    next = (previousIndex + 1 + Math.floor(Math.random() * (total - 1))) % total;
  }
  return next;
}

export function getSublemaText(index: number, lang: LangCode): string {
  const safe = ((index % SUBLEMAS.length) + SUBLEMAS.length) % SUBLEMAS.length;
  return SUBLEMAS[safe][lang];
}
