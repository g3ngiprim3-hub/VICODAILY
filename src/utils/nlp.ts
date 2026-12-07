import type { LangCode } from '../types';
import { formatLocalDateTimeInput } from './core';

export type VoiceIntent = 'note' | 'reminder' | 'alarm';

export interface VoiceCommandDef {
  id: string;
  lang: LangCode;
  intent: VoiceIntent;
  phrase: string;
  example: string;
}

/**
 * 150 Offline Natural Voice Commands (exact: 50 ES + 50 EN + 50 ZH)
 */
const ES_COMMANDS: Array<[VoiceIntent, string, string]> = [
  // Notes (17)
  ['note', 'crea una nota', 'crea una nota revisar presupuesto trimestral'],
  ['note', 'crear nota', 'crear nota lista de compras'],
  ['note', 'quiero una nota', 'quiero una nota ideas para la presentación'],
  ['note', 'nueva nota', 'nueva nota resumen de la reunión'],
  ['note', 'nota', 'nota llamar al proveedor de servidores'],
  ['note', 'anota', 'anota clave del proyecto alfa'],
  ['note', 'anótame', 'anótame enviar factura mañana'],
  ['note', 'apunta', 'apunta libro recomendado de arquitectura'],
  ['note', 'apúntame', 'apúntame comprar cable usb-c'],
  ['note', 'guarda una nota', 'guarda una nota métricas de privacidad'],
  ['note', 'guardar nota', 'guardar nota plan de lanzamiento'],
  ['note', 'toma nota', 'toma nota confirmar reserva del vuelo'],
  ['note', 'tomar nota', 'tomar nota actualizar certificados ssl'],
  ['note', 'escribe una nota', 'escribe una nota preguntas para el equipo'],
  ['note', 'registra una nota', 'registra una nota feedback del cliente'],
  ['note', 'haz una nota', 'haz una nota borrador de correo'],
  ['note', 'añade una nota', 'añade una nota revisar copia de seguridad'],
  // Reminders (17)
  ['reminder', 'recuérdame', 'recuérdame enviar informe mañana a las 9'],
  ['reminder', 'recuerda', 'recuerda tomar agua en 30 minutos'],
  ['reminder', 'crea un recordatorio', 'crea un recordatorio cita médica a las 16:30'],
  ['reminder', 'crear recordatorio', 'crear recordatorio pagar licencia'],
  ['reminder', 'nuevo recordatorio', 'nuevo recordatorio revisar pull request'],
  ['reminder', 'pon un recordatorio', 'pon un recordatorio llamar a Ana a las 18:00'],
  ['reminder', 'poner recordatorio', 'poner recordatorio entregar reporte'],
  ['reminder', 'añade un recordatorio', 'añade un recordatorio renovar dominio'],
  ['reminder', 'agregar recordatorio', 'agregar recordatorio comprar café'],
  ['reminder', 'avísame', 'avísame en 15 minutos salir de casa'],
  ['reminder', 'recordatorio', 'recordatorio reunión de diseño a las 11'],
  ['reminder', 'programa un recordatorio', 'programa un recordatorio auditoría lunes'],
  ['reminder', 'no me dejes olvidar', 'no me dejes olvidar firmar contrato'],
  ['reminder', 'agenda un recordatorio', 'agenda un recordatorio hablar con soporte'],
  ['reminder', 'quiero un recordatorio', 'quiero un recordatorio entrenar a las 19'],
  ['reminder', 'hazme recordar', 'hazme recordar publicar versión estable'],
  ['reminder', 'notifica', 'notifica revisión de servidor en 2 horas'],
  // Alarms (16)
  ['alarm', 'pon una alarma', 'pon una alarma a las 7:30 despertar'],
  ['alarm', 'poner alarma', 'poner alarma a las 6:45 gimnasio'],
  ['alarm', 'pon alarma', 'pon alarma en 20 minutos pausa activa'],
  ['alarm', 'crea una alarma', 'crea una alarma mañana a las 8:00'],
  ['alarm', 'crear alarma', 'crear alarma a las 22:00 descansar'],
  ['alarm', 'nueva alarma', 'nueva alarma a las 14:15 llamada'],
  ['alarm', 'programa una alarma', 'programa una alarma a las 9:00 comité'],
  ['alarm', 'programar alarma', 'programar alarma a las 7:00'],
  ['alarm', 'despiértame', 'despiértame mañana a las 6:30'],
  ['alarm', 'alarma', 'alarma a las 17:00 cerrar sprint'],
  ['alarm', 'activa una alarma', 'activa una alarma en 10 minutos té'],
  ['alarm', 'configura una alarma', 'configura una alarma a las 8:15 colegio'],
  ['alarm', 'quiero una alarma', 'quiero una alarma a las 12:30 almuerzo'],
  ['alarm', 'fija una alarma', 'fija una alarma a las 15:00 demo'],
  ['alarm', 'suena una alarma', 'suena una alarma en 45 minutos horno'],
  ['alarm', 'temporizador', 'temporizador en 5 minutos respiración'],
];

const EN_COMMANDS: Array<[VoiceIntent, string, string]> = [
  // Notes (17)
  ['note', 'create a note', 'create a note quarterly budget review'],
  ['note', 'create note', 'create note design system tokens'],
  ['note', 'take a note', 'take a note buy ergonomic keyboard'],
  ['note', 'take note', 'take note renew cloud certificate'],
  ['note', 'new note', 'new note architecture brainstorm'],
  ['note', 'add a note', 'add a note follow up with legal team'],
  ['note', 'add note', 'add note sprint retrospective highlights'],
  ['note', 'save a note', 'save a note offline security checklist'],
  ['note', 'save note', 'save note conference talk outline'],
  ['note', 'write a note', 'write a note feedback for mobile beta'],
  ['note', 'jot down', 'jot down flight confirmation code'],
  ['note', 'make a note', 'make a note update onboarding manual'],
  ['note', 'note down', 'note down podcast episode recommendation'],
  ['note', 'record a note', 'record a note investor call summary'],
  ['note', 'quick note', 'quick note test air-gap mode'],
  ['note', 'i want a note', 'i want a note grocery essentials'],
  ['note', 'note', 'note check backup json file'],
  // Reminders (17)
  ['reminder', 'remind me', 'remind me to send report tomorrow at 9am'],
  ['reminder', 'create a reminder', 'create a reminder dentist at 15:30'],
  ['reminder', 'create reminder', 'create reminder pay invoice'],
  ['reminder', 'new reminder', 'new reminder review pull request'],
  ['reminder', 'set a reminder', 'set a reminder call Alex at 6pm'],
  ['reminder', 'set reminder', 'set reminder export weekly stats'],
  ['reminder', 'add a reminder', 'add a reminder water plants in 30 minutes'],
  ['reminder', 'add reminder', 'add reminder book train ticket'],
  ['reminder', 'schedule a reminder', 'schedule a reminder team sync at 11am'],
  ['reminder', 'ping me', 'ping me in 15 minutes stretch break'],
  ['reminder', 'alert me', 'alert me at 14:00 deploy release'],
  ['reminder', 'notify me', 'notify me in 2 hours check build'],
  ['reminder', 'remember to', 'remember to sign vendor agreement'],
  ['reminder', 'dont let me forget', 'dont let me forget pack passport'],
  ['reminder', "don't let me forget", "don't let me forget call mom at 7pm"],
  ['reminder', 'i need a reminder', 'i need a reminder backup laptop'],
  ['reminder', 'reminder', 'reminder doctor checkup tomorrow at 10:00'],
  // Alarms (16)
  ['alarm', 'set an alarm', 'set an alarm at 7:30 morning run'],
  ['alarm', 'set alarm', 'set alarm tomorrow at 6:45'],
  ['alarm', 'create an alarm', 'create an alarm at 8:00 standup'],
  ['alarm', 'create alarm', 'create alarm in 25 minutes pomodoro'],
  ['alarm', 'new alarm', 'new alarm at 22:30 sleep'],
  ['alarm', 'wake me up', 'wake me up tomorrow at 6:30'],
  ['alarm', 'wake me', 'wake me at 7:00'],
  ['alarm', 'add an alarm', 'add an alarm at 13:00 lunch'],
  ['alarm', 'schedule an alarm', 'schedule an alarm at 9:15 board call'],
  ['alarm', 'ring an alarm', 'ring an alarm in 10 minutes steep tea'],
  ['alarm', 'sound an alarm', 'sound an alarm at 17:30 wrap up'],
  ['alarm', 'start an alarm', 'start an alarm in 45 minutes oven'],
  ['alarm', 'put an alarm', 'put an alarm at 16:00 client demo'],
  ['alarm', 'i want an alarm', 'i want an alarm at 8:30 commute'],
  ['alarm', 'timer', 'timer in 5 minutes focus breath'],
  ['alarm', 'alarm', 'alarm at 18:00 workout'],
];

const ZH_COMMANDS: Array<[VoiceIntent, string, string]> = [
  // Notes (17)
  ['note', '创建笔记', '创建笔记 季度预算复盘'],
  ['note', '创建一条笔记', '创建一条笔记 架构设计思路'],
  ['note', '新建笔记', '新建笔记 会议重点纪要'],
  ['note', '记一下', '记一下 购买便携显示器'],
  ['note', '记一条笔记', '记一条笔记 更新离线备份'],
  ['note', '帮我记一下', '帮我记一下 联系服务器供应商'],
  ['note', '写笔记', '写笔记 产品发布清单'],
  ['note', '写一条笔记', '写一条笔记 客户反馈汇总'],
  ['note', '保存笔记', '保存笔记 安全审计要点'],
  ['note', '添加笔记', '添加笔记 推荐阅读书单'],
  ['note', '记录一下', '记录一下 航班确认编号'],
  ['note', '做个笔记', '做个笔记 演讲大纲草稿'],
  ['note', '快速笔记', '快速笔记 测试网络隔离模式'],
  ['note', '备忘录', '备忘录 准备周报数据'],
  ['note', '新建备忘', '新建备忘 续费域名证书'],
  ['note', '我要记笔记', '我要记笔记 超市采购清单'],
  ['note', '笔记', '笔记 整理设计规范'],
  // Reminders (17)
  ['reminder', '提醒我', '提醒我 明天早上9点 发送报告'],
  ['reminder', '创建提醒', '创建提醒 15:30 看牙医'],
  ['reminder', '新建提醒', '新建提醒 审核代码合并请求'],
  ['reminder', '设置提醒', '设置提醒 18点 给妈妈打电话'],
  ['reminder', '添加提醒', '添加提醒 30分钟后 喝水'],
  ['reminder', '帮我提醒', '帮我提醒 15分钟后 出门'],
  ['reminder', '加个提醒', '加个提醒 缴纳账单'],
  ['reminder', '预约提醒', '预约提醒 明天10点 体检'],
  ['reminder', '定时提醒', '定时提醒 2小时后 检查构建'],
  ['reminder', '通知我', '通知我 14:00 发布新版本'],
  ['reminder', '别让我忘了', '别让我忘了 签署合同'],
  ['reminder', '记得提醒', '记得提醒 带护照和充电器'],
  ['reminder', '安排提醒', '安排提醒 11点 团队例会'],
  ['reminder', '设个提醒', '设个提醒 19点 健身训练'],
  ['reminder', '待办提醒', '待办提醒 导出 JSON 备份'],
  ['reminder', '提醒一下', '提醒一下 回复客户邮件'],
  ['reminder', '提醒', '提醒 晚上8点 阅读'],
  // Alarms (16)
  ['alarm', '设置闹钟', '设置闹钟 明天早上7点半 晨跑'],
  ['alarm', '设个闹钟', '设个闹钟 6:45 起床'],
  ['alarm', '定个闹钟', '定个闹钟 25分钟后 番茄钟休息'],
  ['alarm', '定闹钟', '定闹钟 8:00 站会'],
  ['alarm', '创建闹钟', '创建闹钟 22:30 准备睡觉'],
  ['alarm', '新建闹钟', '新建闹钟 13:00 午休结束'],
  ['alarm', '添加闹钟', '添加闹钟 9:15 董事会电话'],
  ['alarm', '开个闹钟', '开个闹钟 10分钟后 泡茶'],
  ['alarm', '开启闹钟', '开启闹钟 17:30 结束工作'],
  ['alarm', '叫醒我', '叫醒我 明天6:30'],
  ['alarm', '喊我起床', '喊我起床 明天早上7点'],
  ['alarm', '响铃', '响铃 45分钟后 烤箱'],
  ['alarm', '定时闹钟', '定时闹钟 16:00 客户演示'],
  ['alarm', '倒计时', '倒计时 5分钟 深呼吸'],
  ['alarm', '计时器', '计时器 15分钟 专注'],
  ['alarm', '闹钟', '闹钟 18:00 运动'],
];

export const VOICE_COMMANDS_150: VoiceCommandDef[] = [
  ...ES_COMMANDS.map(([intent, phrase, example], i) => ({
    id: `es_${i + 1}`,
    lang: 'es' as const,
    intent,
    phrase,
    example,
  })),
  ...EN_COMMANDS.map(([intent, phrase, example], i) => ({
    id: `en_${i + 1}`,
    lang: 'en' as const,
    intent,
    phrase,
    example,
  })),
  ...ZH_COMMANDS.map(([intent, phrase, example], i) => ({
    id: `zh_${i + 1}`,
    lang: 'zh' as const,
    intent,
    phrase,
    example,
  })),
];

export interface ParsedVoiceCommand {
  raw: string;
  lang: LangCode;
  intent: VoiceIntent | 'unknown';
  matchedPhrase: string | null;
  title: string;
  dateTime?: string; // YYYY-MM-DDTHH:mm
  spokenConfirmation: string;
}

export function detectLanguage(text: string, fallback: LangCode = 'es'): LangCode {
  if (/[\u4e00-\u9fff]/.test(text)) return 'zh';
  const lower = text.toLowerCase();
  if (
    /\b(create|remind|alarm|set|wake|note down|jot down|tomorrow|minutes|hours|timer|schedule|please)\b/.test(
      lower
    ) &&
    !/\b(crea|recuérdame|pon|mañana|minutos|horas|nota|alarma|recordatorio|anota)\b/.test(lower)
  ) {
    return 'en';
  }
  if (
    /[áéíóúñ¿¡]|\b(crea|crear|recuérdame|recuerda|pon|poner|mañana|minutos|horas|alarma|recordatorio|anota|apunta|despiértame|avísame)\b/.test(
      lower
    )
  ) {
    return 'es';
  }
  return fallback;
}

function normalizeStr(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function extractDateTimeFromText(
  text: string,
  now = new Date()
): { dateTime?: string; cleanedText: string } {
  let working = text;
  const target = new Date(now.getTime());
  target.setSeconds(0, 0);
  let found = false;

  // Relative minutes: "en 15 minutos", "in 20 minutes", "15分钟后"
  const relMin =
    working.match(/\b(?:en|in)\s+(\d{1,3})\s*(?:min(?:ut[eo])?s?|m)\b/i) ||
    working.match(/(\d{1,3})\s*分钟(?:后|之后|以后)?/);
  if (relMin) {
    const mins = parseInt(relMin[1], 10);
    if (!Number.isNaN(mins)) {
      target.setMinutes(target.getMinutes() + mins);
      working = working.replace(relMin[0], ' ');
      found = true;
    }
  }

  // Relative hours: "en 2 horas", "in 2 hours", "2小时后"
  const relHour =
    working.match(/\b(?:en|in)\s+(\d{1,2})\s*(?:hora?s?|hours?|hrs?|h)\b/i) ||
    working.match(/(\d{1,2})\s*(?:个)?小时(?:后|之后|以后)?/);
  if (relHour && !found) {
    const hrs = parseInt(relHour[1], 10);
    if (!Number.isNaN(hrs)) {
      target.setHours(target.getHours() + hrs);
      working = working.replace(relHour[0], ' ');
      found = true;
    }
  }

  // Day shift keywords: mañana / tomorrow / 明天 / pasado mañana / 后天
  if (/\bpasado\s+ma[ñn]ana\b/i.test(working) || /后天/.test(working)) {
    target.setDate(target.getDate() + 2);
    working = working.replace(/\bpasado\s+ma[ñn]ana\b/gi, ' ').replace(/后天/g, ' ');
    found = true;
  } else if (/\bma[ñn]ana\b/i.test(working) || /\btomorrow\b/i.test(working) || /明天/.test(working)) {
    target.setDate(target.getDate() + 1);
    working = working
      .replace(/\bma[ñn]ana\b/gi, ' ')
      .replace(/\btomorrow\b/gi, ' ')
      .replace(/明天/g, ' ');
    found = true;
  } else if (/\bhoy\b/i.test(working) || /\btoday\b/i.test(working) || /今天/.test(working)) {
    working = working
      .replace(/\bhoy\b/gi, ' ')
      .replace(/\btoday\b/gi, ' ')
      .replace(/今天/g, ' ');
  }

  // Explicit Chinese time: 早上7点半 / 下午3点15 / 晚上8点 / 18点
  const zhTime = working.match(/(早上|上午|中午|下午|晚上)?\s*(\d{1,2})\s*点\s*(半|\d{1,2}分?)?/);
  if (zhTime) {
    const period = zhTime[1] || '';
    let h = parseInt(zhTime[2], 10);
    let m = 0;
    if (zhTime[3] === '半') m = 30;
    else if (zhTime[3]) m = parseInt(zhTime[3].replace('分', ''), 10) || 0;
    if ((period === '下午' || period === '晚上') && h < 12) h += 12;
    if (period === '中午' && h < 11) h += 12;
    target.setHours(Math.min(23, h), Math.min(59, m), 0, 0);
    working = working.replace(zhTime[0], ' ');
    found = true;
  }

  // Explicit ES/EN clock time: "a las 7:30", "at 9am", "at 15:30", "a las 18", "6pm"
  if (!zhTime) {
    const clockMatch = working.match(
      /(?:\b(?:a\s+las?|at)\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\b/i
    );
    if (clockMatch && (clockMatch[2] !== undefined || clockMatch[3] !== undefined || /\b(?:a\s+las?|at)\b/i.test(clockMatch[0]))) {
      let h = parseInt(clockMatch[1], 10);
      const m = clockMatch[2] ? parseInt(clockMatch[2], 10) : 0;
      const meridiem = (clockMatch[3] || '').toLowerCase().replace(/\./g, '');
      if (meridiem === 'pm' && h < 12) h += 12;
      if (meridiem === 'am' && h === 12) h = 0;
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        target.setHours(h, m, 0, 0);
        working = working.replace(clockMatch[0], ' ');
        found = true;
      }
    }
  }

  const cleanedText = working
    .replace(/^[\s,:：\-–]+/, '')
    .replace(/^(?:to|de|para)\s+/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    dateTime: found ? formatLocalDateTimeInput(target) : undefined,
    cleanedText,
  };
}

/**
 * Matches an utterance against all 150 natural commands (longest-phrase first)
 * and builds a structured task + localized TTS confirmation sentence.
 */
export function parseVoiceCommand(
  rawTranscript: string,
  fallbackLang: LangCode = 'es',
  now = new Date()
): ParsedVoiceCommand {
  const raw = rawTranscript.trim();
  const lang = detectLanguage(raw, fallbackLang);
  const normRaw = normalizeStr(raw);

  // Sort longest phrases first so "crea una nota" matches before "nota"
  const sorted = [...VOICE_COMMANDS_150].sort((a, b) => b.phrase.length - a.phrase.length);

  let matched: VoiceCommandDef | null = null;
  let remainder = raw;

  for (const cmd of sorted) {
    const normPhrase = normalizeStr(cmd.phrase);
    if (cmd.lang === 'zh') {
      const idx = raw.indexOf(cmd.phrase);
      if (idx === 0 || (idx > 0 && idx <= 4)) {
        matched = cmd;
        remainder = raw.slice(idx + cmd.phrase.length).trim();
        break;
      }
    } else {
      const re = new RegExp(`^${normPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\b|[\\s,:;.!?-]|$)`, 'i');
      if (re.test(normRaw)) {
        matched = cmd;
        // Slice approximately same length from raw while trimming punctuation
        remainder = raw.slice(cmd.phrase.length).replace(/^[\s,:;.!?-]+/, '').trim();
        break;
      }
    }
  }

  let intent: VoiceIntent | 'unknown' = matched ? matched.intent : 'unknown';
  let effectiveLang: LangCode = matched ? matched.lang : lang;

  const { dateTime, cleanedText } = extractDateTimeFromText(remainder || raw, now);

  // Free-form natural voice fallback: understand intent from task keywords or spoken time
  if (intent === 'unknown' && raw.length > 0) {
    if (
      /\b(alarma|despertador|despi[eé]rtame|alarm|wake\s*me)\b/i.test(normRaw) ||
      /闹钟|叫醒/.test(raw)
    ) {
      intent = 'alarm';
    } else if (
      dateTime ||
      /\b(recordar|recuerda|recordatorio|cita|reuni[oó]n|llamar|pagar|avisar|av[ií]same|remind|appointment|meeting|call|schedule|agenda|event|task|todo)\b/i.test(
        normRaw
      ) ||
      /提醒|约会|开会|记得|日程|待办/.test(raw)
    ) {
      intent = 'reminder';
    } else {
      intent = 'note';
    }
    effectiveLang = lang;
  }

  // Default time for alarm/reminder if none spoken
  let finalDateTime = dateTime;
  if ((intent === 'alarm' || intent === 'reminder') && !finalDateTime) {
    const def = new Date(now.getTime() + 60 * 60 * 1000);
    def.setSeconds(0, 0);
    finalDateTime = formatLocalDateTimeInput(def);
  }

  const fallbackTitles: Record<LangCode, Record<VoiceIntent | 'unknown', string>> = {
    es: { note: 'Nota por voz', reminder: 'Recordatorio por voz', alarm: 'Alarma por voz', unknown: raw || 'Nota rápida' },
    en: { note: 'Voice note', reminder: 'Voice reminder', alarm: 'Voice alarm', unknown: raw || 'Quick note' },
    zh: { note: '语音笔记', reminder: '语音提醒', alarm: '语音闹钟', unknown: raw || '快速笔记' },
  };

  let title = cleanedText
    .replace(/^(que|de|para|to|about|on)\s+/i, '')
    .trim();
  if (!title) {
    title = fallbackTitles[effectiveLang][intent];
  } else if (effectiveLang !== 'zh') {
    title = title.charAt(0).toUpperCase() + title.slice(1);
  }

  const timeLabel = finalDateTime ? finalDateTime.replace('T', ' ') : '';
  let spokenConfirmation = '';
  if (effectiveLang === 'es') {
    if (intent === 'alarm') spokenConfirmation = `Alarma creada: ${title}, programada para ${timeLabel}.`;
    else if (intent === 'reminder') spokenConfirmation = `Recordatorio creado: ${title}, para ${timeLabel}.`;
    else spokenConfirmation = `Nota guardada: ${title}.`;
  } else if (effectiveLang === 'en') {
    if (intent === 'alarm') spokenConfirmation = `Alarm set: ${title}, scheduled for ${timeLabel}.`;
    else if (intent === 'reminder') spokenConfirmation = `Reminder created: ${title}, for ${timeLabel}.`;
    else spokenConfirmation = `Note saved: ${title}.`;
  } else {
    if (intent === 'alarm') spokenConfirmation = `已设置闹钟：${title}，时间 ${timeLabel}。`;
    else if (intent === 'reminder') spokenConfirmation = `已创建提醒：${title}，时间 ${timeLabel}。`;
    else spokenConfirmation = `已保存笔记：${title}。`;
  }

  return {
    raw,
    lang: effectiveLang,
    intent,
    matchedPhrase: matched ? matched.phrase : null,
    title,
    dateTime: finalDateTime,
    spokenConfirmation,
  };
}

export function speakConfirmation(text: string, lang: LangCode): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'es-ES';
    utter.rate = 1.02;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore in headless browsers
  }
}
