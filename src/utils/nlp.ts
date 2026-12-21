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

export type VoiceRecognitionLang = 'auto' | 'es-ES' | 'en-US' | 'zh-CN' | 'zh-HK';

export interface VoiceLangOption {
  value: VoiceRecognitionLang;
  shortLabel: string;
  label: Record<LangCode, string>;
}

export const VOICE_LANG_OPTIONS: VoiceLangOption[] = [
  {
    value: 'auto',
    shortLabel: 'AUTO',
    label: { es: 'Auto (ES/EN/中文/粵)', en: 'Auto (ES/EN/中文/粵)', zh: '自动 (西/英/中/粤)' },
  },
  {
    value: 'es-ES',
    shortLabel: 'ES',
    label: { es: 'Español', en: 'Spanish', zh: '西班牙语' },
  },
  {
    value: 'en-US',
    shortLabel: 'EN',
    label: { es: 'English', en: 'English', zh: '英语' },
  },
  {
    value: 'zh-CN',
    shortLabel: '普通话',
    label: { es: 'Chino (Mandarín)', en: 'Chinese (Mandarin)', zh: '中文（普通话）' },
  },
  {
    value: 'zh-HK',
    shortLabel: '粵語',
    label: { es: 'Cantonés (粵語)', en: 'Cantonese (粵語)', zh: '粤语（广东话）' },
  },
];

export function resolveSpeechRecognitionLang(
  choice: VoiceRecognitionLang,
  uiLang: LangCode
): string {
  if (choice && choice !== 'auto') return choice;
  return uiLang === 'zh' ? 'zh-CN' : uiLang === 'en' ? 'en-US' : 'es-ES';
}

export interface ParsedVoiceCommand {
  raw: string;
  lang: LangCode;
  speechLocale?: string; // e.g. 'zh-HK' when Cantonese detected or selected
  intent: VoiceIntent | 'unknown';
  matchedPhrase: string | null;
  title: string;
  dateTime?: string; // YYYY-MM-DDTHH:mm
  spokenConfirmation: string;
}

const YUE_HINT_RE =
  /[唔嘅係喺啲嗰咁睇嚟聽佢畀冇佢哋我哋你哋]|聽日|聽朝|聽晚|後日|晏晝|下晝|朝早|今晚|半個鐘|一個鐘|兩個鐘|三個鐘|半粒鐘|一粒鐘|兩粒鐘|三粒鐘|一陣間|陣間|晏啲|個字後|提我|記低|整返|較個?|叫我起身|鬧鐘|筆記|備忘|唔該|飲水|食飯|食晏|飲茶|覆機|買餸|返工|收工|放工|交租|過數|落樓|睇醫生/;

export function isCantoneseText(text: string): boolean {
  return YUE_HINT_RE.test(text);
}

const YUE_COMMANDS: Array<[VoiceIntent, string, string]> = [
  // Notes (Cantonese / Traditional Chinese)
  ['note', '幫我記低', '幫我記低 買牛奶同麵包'],
  ['note', '記低', '記低 覆客戶電話'],
  ['note', '寫筆記', '寫筆記 下星期開會重點'],
  ['note', '開個筆記', '開個筆記 裝修報價單'],
  ['note', '整返個筆記', '整返個筆記 團隊建議'],
  ['note', '加個筆記', '加個筆記 銀行戶口備註'],
  ['note', '記低個筆記', '記低個筆記 買餸清單'],
  ['note', '創建筆記', '創建筆記 季度預算'],
  ['note', '新增筆記', '新增筆記 會議紀錄'],
  ['note', '記住', '記住 帶鎖匙出門'],
  ['note', '備忘錄', '備忘錄 繳費清單'],
  ['note', '筆記', '筆記 整理文件'],
  // Reminders (Cantonese / Traditional Chinese)
  ['reminder', '唔好俾我唔記得', '唔好俾我唔記得 簽合約'],
  ['reminder', '唔好畀我唔記得', '唔好畀我唔記得 寄包裹'],
  ['reminder', '幫我提醒', '幫我提醒 15分鐘後 出門'],
  ['reminder', '提一提我', '提一提我 聽朝9點開會'],
  ['reminder', '提醒我', '提醒我 聽日下晝3點睇醫生'],
  ['reminder', '提我', '提我 15分鐘後飲水'],
  ['reminder', '較個提醒', '較個提醒 聽日10點交報告'],
  ['reminder', '整返個提醒', '整返個提醒 今晚8點覆電郵'],
  ['reminder', '加個提醒', '加個提醒 聽朝交租'],
  ['reminder', '設置提醒', '設置提醒 18點 打畀媽咪'],
  ['reminder', '提醒', '提醒 晚上8點 睇書'],
  // Alarms (Cantonese / Traditional Chinese)
  ['alarm', '叫我起身', '叫我起身 聽朝7點半'],
  ['alarm', '幫我較個鬧鐘', '幫我較個鬧鐘 聽朝7點半 返工'],
  ['alarm', '幫我較鬧鐘', '幫我較鬧鐘 一粒鐘後 食飯'],
  ['alarm', '整返個鬧鐘', '整返個鬧鐘 聽朝7點半 跑步'],
  ['alarm', '整鬧鐘', '整鬧鐘 兩粒鐘後 落樓'],
  ['alarm', '較返個鬧鐘', '較返個鬧鐘 10分鐘後 煲水'],
  ['alarm', '較個鬧鐘', '較個鬧鐘 聽日朝早7點'],
  ['alarm', '較鬧鐘', '較鬧鐘 6:45 起身'],
  ['alarm', '設鬧鐘', '設鬧鐘 半粒鐘後 休息'],
  ['alarm', '開個鬧鐘', '開個鬧鐘 半個鐘後 休息'],
  ['alarm', '設置鬧鐘', '設置鬧鐘 聽日7點半'],
  ['alarm', '定個鬧鐘', '定個鬧鐘 25分鐘後'],
  ['alarm', '叫醒我', '叫醒我 聽朝6點半'],
  ['alarm', '倒數計時', '倒數計時 5分鐘'],
  ['alarm', '鬧鐘', '鬧鐘 18:00 做運動'],
];

const dynamicPackCommands: VoiceCommandDef[] = [];

export function registerExtendedVoiceCommands(packId: string, cmds: VoiceCommandDef[]): void {
  for (let i = dynamicPackCommands.length - 1; i >= 0; i--) {
    if (dynamicPackCommands[i].id.startsWith(`${packId}:`)) {
      dynamicPackCommands.splice(i, 1);
    }
  }
  for (const cmd of cmds) {
    dynamicPackCommands.push({
      ...cmd,
      id: cmd.id.startsWith(`${packId}:`) ? cmd.id : `${packId}:${cmd.id}`,
    });
  }
}

export function getRegisteredExtendedCommandCount(): number {
  return dynamicPackCommands.length;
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

const ZH_DIGIT_MAP: Record<string, number> = {
  '零': 0,
  '〇': 0,
  '一': 1,
  '二': 2,
  '两': 2,
  '兩': 2,
  '三': 3,
  '四': 4,
  '五': 5,
  '六': 6,
  '七': 7,
  '八': 8,
  '九': 9,
  '十': 10,
};

function chineseNumToInt(token: string): number | null {
  const clean = token.trim();
  if (!clean) return null;
  if (/^\d+$/.test(clean)) return parseInt(clean, 10);
  if (clean.length === 1 && clean in ZH_DIGIT_MAP) return ZH_DIGIT_MAP[clean];

  // Forms like 十一 (11), 二十 (20), 二十三 (23), 三十五 (35)
  const tenIdx = clean.indexOf('十');
  if (tenIdx !== -1) {
    const tensChar = clean.slice(0, tenIdx);
    const onesChar = clean.slice(tenIdx + 1);
    const tens = tensChar ? ZH_DIGIT_MAP[tensChar] ?? 1 : 1;
    const ones = onesChar ? ZH_DIGIT_MAP[onesChar] ?? 0 : 0;
    return tens * 10 + ones;
  }

  // Spoken digit-by-digit like 二四 -> 24
  let val = 0;
  for (const ch of clean) {
    if (!(ch in ZH_DIGIT_MAP)) return null;
    val = val * 10 + ZH_DIGIT_MAP[ch];
  }
  return val;
}

export function extractDateTimeFromText(
  text: string,
  now = new Date()
): { dateTime?: string; cleanedText: string } {
  let working = text;
  const target = new Date(now.getTime());
  target.setSeconds(0, 0);
  let found = false;

  // Relative half-hour / colloquial HK Cantonese durations:
  // "半個鐘後" / "半粒鐘後" / "半小时后" / "一陣間" (+15m) / "晏啲" (+2h) / "兩個字後" (1字 = 5 min)
  if (!found && /半[個粒]?鐘(?:後|之後)?|半(?:个)?[小]?[时時](?:后|後|之后|之後)?/.test(working)) {
    target.setMinutes(target.getMinutes() + 30);
    working = working.replace(/半[個粒]?鐘(?:後|之後)?|半(?:个)?[小]?[时時](?:后|後|之后|之後)?/, ' ');
    found = true;
  } else if (!found && /一陣間|陣間/.test(working)) {
    target.setMinutes(target.getMinutes() + 15);
    working = working.replace(/一陣間|陣間/, ' ');
    found = true;
  } else if (!found && /晏啲/.test(working)) {
    target.setHours(target.getHours() + 2);
    working = working.replace(/晏啲/, ' ');
    found = true;
  } else {
    const yueZi = working.match(/([一二两兩三四五六七八九十\d]{1,2})\s*個字(?:後|之後)?/);
    if (!found && yueZi) {
      const units = chineseNumToInt(yueZi[1]);
      if (units !== null && units > 0 && units <= 24) {
        target.setMinutes(target.getMinutes() + units * 5);
        working = working.replace(yueZi[0], ' ');
        found = true;
      }
    }
  }

  // Relative minutes: "en 15 minutos", "in 20 minutes", "15分钟后", "十五分鐘後"
  const relMinNum = working.match(/\b(?:en|in|for)\s+(\d{1,3})\s*(?:min(?:ut[eo])?s?|m)\b/i);
  const relMinZh = working.match(/([零〇一二两兩三四五六七八九十\d]{1,3})\s*分[钟鐘](?:后|後|之后|之後|以后|以後)?/);
  if (!found && relMinNum) {
    const mins = parseInt(relMinNum[1], 10);
    if (!Number.isNaN(mins)) {
      target.setMinutes(target.getMinutes() + mins);
      working = working.replace(relMinNum[0], ' ');
      found = true;
    }
  } else if (!found && relMinZh) {
    const mins = chineseNumToInt(relMinZh[1]);
    if (mins !== null && !Number.isNaN(mins)) {
      target.setMinutes(target.getMinutes() + mins);
      working = working.replace(relMinZh[0], ' ');
      found = true;
    }
  }

  // Relative hours: "en 2 horas", "in 2 hours", "2小时后", "两小时后", "兩個鐘後", "兩粒鐘後"
  const relHourNum = working.match(/\b(?:en|in|for)\s+(\d{1,2})\s*(?:hora?s?|hours?|hrs?|h)\b/i);
  const relHourZh = working.match(/([零〇一二两兩三四五六七八九十\d]{1,2})\s*(?:[个個粒])?(?:[小]?[时時]|鐘|鐘頭)(?:后|後|之后|之後|以后|以後)?/);
  if (!found && relHourNum) {
    const hrs = parseInt(relHourNum[1], 10);
    if (!Number.isNaN(hrs)) {
      target.setHours(target.getHours() + hrs);
      working = working.replace(relHourNum[0], ' ');
      found = true;
    }
  } else if (!found && relHourZh) {
    const hrs = chineseNumToInt(relHourZh[1]);
    if (hrs !== null && !Number.isNaN(hrs)) {
      target.setHours(target.getHours() + hrs);
      working = working.replace(relHourZh[0], ' ');
      found = true;
    }
  }

  // Day shift keywords: mañana / tomorrow / 明天 / 聽日 / pasado mañana / 后天 / 後日
  if (/\bpasado\s+ma[ñn]ana\b/i.test(working) || /后天|後天|後日/.test(working)) {
    target.setDate(target.getDate() + 2);
    working = working.replace(/\bpasado\s+ma[ñn]ana\b/gi, ' ').replace(/后天|後天|後日/g, ' ');
    found = true;
  } else if (
    /\bma[ñn]ana\b/i.test(working) ||
    /\btomorrow\b/i.test(working) ||
    /明天|明早|聽日|聽朝|聽晚/.test(working)
  ) {
    target.setDate(target.getDate() + 1);
    working = working
      .replace(/\bma[ñn]ana\b/gi, ' ')
      .replace(/\btomorrow\b/gi, ' ')
      .replace(/明天|明早|聽日|聽朝/g, ' ');
    found = true;
  } else if (/\bhoy\b/i.test(working) || /\btoday\b/i.test(working) || /今天|今日|今朝|今晚|聽晚/.test(working)) {
    working = working
      .replace(/\bhoy\b/gi, ' ')
      .replace(/\btoday\b/gi, ' ')
      .replace(/今天|今日|今朝/g, ' ');
  }

  // Explicit Chinese / Cantonese time: 早上7点半 / 聽朝七點半 / 下午一点 / 晏晝2點 / 晚上八点一刻 / 十三点二十分 / 1点钟
  const zhTime = working.match(
    /(凌晨|早上|早晨|朝早|早|上午|中午|下午|下晝|晏晝|傍晚|晚上|夜晚|聽晚|今晚|夜里|夜裡|半夜)?\s*([零〇一二两兩三四五六七八九十\d]{1,3})\s*[点點时時]鐘?\s*(半|一刻|三刻|[零〇一二两兩三四五六七八九十\d]{1,3}分?)?/
  );
  if (zhTime) {
    const period = zhTime[1] || '';
    const parsedH = chineseNumToInt(zhTime[2]);
    if (parsedH !== null) {
      let h = parsedH;
      let m = 0;
      const minToken = (zhTime[3] || '').trim();
      if (minToken === '半') m = 30;
      else if (minToken === '一刻') m = 15;
      else if (minToken === '三刻') m = 45;
      else if (minToken) {
        const parsedM = chineseNumToInt(minToken.replace(/分$/, ''));
        if (parsedM !== null) m = parsedM;
      }

      if (
        period === '下午' ||
        period === '下晝' ||
        period === '晏晝' ||
        period === '傍晚' ||
        period === '晚上' ||
        period === '夜晚' ||
        period === '聽晚' ||
        period === '今晚' ||
        period === '夜里' ||
        period === '夜裡'
      ) {
        if (h < 12) h += 12;
        else if (h === 12 && (period === '晚上' || period === '夜晚' || period === '夜里' || period === '夜裡')) h = 0;
      } else if (period === '中午') {
        if (h >= 1 && h <= 10) h += 12;
      } else if (period === '半夜' || period === '凌晨') {
        if (h === 12) h = 0;
      }

      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        target.setHours(h, m, 0, 0);
        working = working.replace(zhTime[0], ' ');
        found = true;
      }
    }
  } else if (/聽晚|今晚/.test(working)) {
    target.setHours(20, 0, 0, 0);
    working = working.replace(/聽晚|今晚/g, ' ');
    found = true;
  } else if (/晏晝|下晝/.test(working)) {
    target.setHours(14, 0, 0, 0);
    working = working.replace(/晏晝|下晝/g, ' ');
    found = true;
  } else if (/朝早|今朝/.test(working)) {
    target.setHours(8, 0, 0, 0);
    working = working.replace(/朝早|今朝/g, ' ');
    found = true;
  }

  // English special keywords: noon / midnight / half past X / quarter past X
  if (!zhTime) {
    if (/\b(?:noon|mediod[ií]a)\b/i.test(working)) {
      target.setHours(12, 0, 0, 0);
      working = working.replace(/\b(?:at\s+|al?\s+)?(?:noon|mediod[ií]a)\b/gi, ' ');
      found = true;
    } else if (/\b(?:midnight|medianoche)\b/i.test(working)) {
      target.setHours(0, 0, 0, 0);
      working = working.replace(/\b(?:at\s+|al?\s+)?(?:midnight|medianoche)\b/gi, ' ');
      found = true;
    }
  }

  // Explicit ES/EN/international clock time:
  // "a las 7:30", "at 1 p.m.", "for 1pm", "at 15:30", "a la 1 de la tarde", "1 pm", "6pm"
  if (!zhTime) {
    const clockMatch = working.match(
      /(?:\b(?:a\s+las?|at|for)\s+)?(\d{1,2})(?::(\d{2}))?\s*(?:(am|pm|a\.m\.|p\.m\.)(?=\s|$|[,;.!?])|(y\s+media|y\s+cuarto))?(?:\s*(?:de\s+la\s+(ma[ñn]ana|tarde|noche)|in\s+the\s+(morning|afternoon|evening)|tonight))?/i
    );
    const hasPrefixOrMeridiem =
      clockMatch &&
      (clockMatch[2] !== undefined ||
        clockMatch[3] !== undefined ||
        clockMatch[4] !== undefined ||
        clockMatch[5] !== undefined ||
        clockMatch[6] !== undefined ||
        /\b(?:a\s+las?|at|for)\b/i.test(clockMatch[0]));

    if (clockMatch && hasPrefixOrMeridiem) {
      let h = parseInt(clockMatch[1], 10);
      let m = clockMatch[2] ? parseInt(clockMatch[2], 10) : 0;
      const esFrac = (clockMatch[4] || '').toLowerCase();
      if (esFrac.includes('media')) m = 30;
      else if (esFrac.includes('cuarto')) m = 15;

      const meridiem = (clockMatch[3] || '').toLowerCase().replace(/\./g, '');
      const esPeriod = (clockMatch[5] || '').toLowerCase();
      const enPeriod = (clockMatch[6] || '').toLowerCase();
      const isPmPeriod =
        meridiem === 'pm' ||
        esPeriod === 'tarde' ||
        esPeriod === 'noche' ||
        enPeriod === 'afternoon' ||
        enPeriod === 'evening' ||
        /\btonight\b/i.test(clockMatch[0]);
      const isAmPeriod =
        meridiem === 'am' ||
        esPeriod.startsWith('ma') ||
        enPeriod === 'morning';

      if (isPmPeriod && h < 12) h += 12;
      if (isAmPeriod && h === 12) h = 0;

      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        target.setHours(h, m, 0, 0);
        working = working.replace(clockMatch[0], ' ');
        found = true;
      }
    }
  }

  const cleanedText = working
    .replace(/^[\s,:：\-–的]+/, '')
    .replace(/^(?:to|de|para|for)\s+/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    dateTime: found ? formatLocalDateTimeInput(target) : undefined,
    cleanedText,
  };
}

/**
 * Matches an utterance against all 150 natural commands (plus Cantonese/Traditional aliases)
 * longest-phrase first and builds a structured task + localized TTS confirmation sentence.
 */
export function parseVoiceCommand(
  rawTranscript: string,
  fallbackLang: LangCode = 'es',
  now = new Date(),
  preferredSpeechLocale?: string
): ParsedVoiceCommand {
  const raw = rawTranscript.trim();
  const lang = detectLanguage(raw, fallbackLang);
  const normRaw = normalizeStr(raw);
  const isCantonese =
    preferredSpeechLocale === 'zh-HK' || (lang === 'zh' && isCantoneseText(raw));

  const yueDefs: VoiceCommandDef[] = YUE_COMMANDS.map(([intent, phrase, example], i) => ({
    id: `yue_${i + 1}`,
    lang: 'zh',
    intent,
    phrase,
    example,
  }));

  // Sort longest phrases first so "crea una nota" matches before "nota"
  const sorted = [...VOICE_COMMANDS_150, ...yueDefs, ...dynamicPackCommands].sort(
    (a, b) => b.phrase.length - a.phrase.length
  );

  let matched: VoiceCommandDef | null = null;
  let remainder = raw;

  for (const cmd of sorted) {
    const normPhrase = normalizeStr(cmd.phrase);
    if (cmd.lang === 'zh') {
      const idx = raw.indexOf(cmd.phrase);
      if (idx !== -1 && (idx <= 8 || cmd.phrase.length >= 2)) {
        matched = cmd;
        remainder = (raw.slice(0, idx) + ' ' + raw.slice(idx + cmd.phrase.length))
          .replace(/^(?:唔該|請|请|麻煩|麻烦)?[\s,:：;.!?的嘅-]+/, '')
          .trim();
        break;
      }
    } else {
      const re = new RegExp(`^${normPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\b|[\\s,:;.!?-]|$)`, 'i');
      if (re.test(normRaw)) {
        matched = cmd;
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
      /闹钟|鬧鐘|叫醒|起床|叫我起身/.test(raw)
    ) {
      intent = 'alarm';
    } else if (
      dateTime ||
      /\b(recordar|recuerda|recordatorio|cita|reuni[oó]n|llamar|pagar|avisar|av[ií]same|remind|appointment|meeting|call|schedule|agenda|event|task|todo)\b/i.test(
        normRaw
      ) ||
      /提醒|提我|约会|約會|开会|開會|记得|記得|日程|待办|待辦/.test(raw)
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
    zh: isCantonese
      ? { note: '語音筆記', reminder: '語音提醒', alarm: '語音鬧鐘', unknown: raw || '快速筆記' }
      : { note: '语音笔记', reminder: '语音提醒', alarm: '语音闹钟', unknown: raw || '快速笔记' },
  };

  let title = cleanedText
    .replace(/^(que|de|para|to|about|on)\s+/i, '')
    .replace(/^(?:唔該|幫我|帮我|俾我|畀我)\s*/, '')
    .trim();
  if (!title) {
    title = fallbackTitles[effectiveLang][intent];
  } else if (effectiveLang !== 'zh') {
    title = title.charAt(0).toUpperCase() + title.slice(1);
  }

  const timeLabel = finalDateTime ? finalDateTime.replace('T', ' ') : '';
  const speechLocale =
    effectiveLang === 'zh'
      ? isCantonese
        ? 'zh-HK'
        : 'zh-CN'
      : effectiveLang === 'en'
      ? 'en-US'
      : 'es-ES';

  let spokenConfirmation = '';
  if (effectiveLang === 'es') {
    if (intent === 'alarm') spokenConfirmation = `Alarma creada: ${title}, programada para ${timeLabel}.`;
    else if (intent === 'reminder') spokenConfirmation = `Recordatorio creado: ${title}, para ${timeLabel}.`;
    else spokenConfirmation = `Nota guardada: ${title}.`;
  } else if (effectiveLang === 'en') {
    if (intent === 'alarm') spokenConfirmation = `Alarm set: ${title}, scheduled for ${timeLabel}.`;
    else if (intent === 'reminder') spokenConfirmation = `Reminder created: ${title}, for ${timeLabel}.`;
    else spokenConfirmation = `Note saved: ${title}.`;
  } else if (isCantonese) {
    if (intent === 'alarm') spokenConfirmation = `已較好鬧鐘：${title}，時間 ${timeLabel}。`;
    else if (intent === 'reminder') spokenConfirmation = `已建立提醒：${title}，時間 ${timeLabel}。`;
    else spokenConfirmation = `已記低筆記：${title}。`;
  } else {
    if (intent === 'alarm') spokenConfirmation = `已设置闹钟：${title}，时间 ${timeLabel}。`;
    else if (intent === 'reminder') spokenConfirmation = `已创建提醒：${title}，时间 ${timeLabel}。`;
    else spokenConfirmation = `已保存笔记：${title}。`;
  }

  return {
    raw,
    lang: effectiveLang,
    speechLocale,
    intent,
    matchedPhrase: matched ? matched.phrase : null,
    title,
    dateTime: finalDateTime,
    spokenConfirmation,
  };
}

export function pickBestSpeechVoice(
  locale: string
): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices?.() || [];
  if (voices.length === 0) return null;
  const target = locale.toLowerCase();
  const isCantoneseTarget = target.startsWith('zh-hk') || target.startsWith('yue');

  if (isCantoneseTarget) {
    return (
      voices.find((v) => /zh[-_]hk|yue[-_]hk|yue/i.test(v.lang)) ||
      voices.find((v) => /sinji|tracy|danny|cantonese|粵語|粤语|hong\s*kong/i.test(v.name)) ||
      voices.find((v) => /zh[-_]tw|zh[-_]hant/i.test(v.lang)) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('zh')) ||
      null
    );
  }

  return (
    voices.find((v) => v.lang.toLowerCase() === target) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(target.slice(0, 2))) ||
    null
  );
}

export function getSpeechVoiceAvailability(): Record<'es-ES' | 'en-US' | 'zh-CN' | 'zh-HK', boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { 'es-ES': false, 'en-US': false, 'zh-CN': false, 'zh-HK': false };
  }
  const voices = window.speechSynthesis.getVoices?.() || [];
  return {
    'es-ES': voices.some((v) => v.lang.toLowerCase().startsWith('es')),
    'en-US': voices.some((v) => v.lang.toLowerCase().startsWith('en')),
    'zh-CN': voices.some((v) => /zh[-_]cn|cmn|mandarin/i.test(v.lang)),
    'zh-HK': voices.some(
      (v) =>
        /zh[-_]hk|yue[-_]hk|yue/i.test(v.lang) ||
        /sinji|tracy|danny|cantonese|粵語|粤语|hong\s*kong/i.test(v.name)
    ),
  };
}

export function speakConfirmation(text: string, lang: LangCode, speechLocale?: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const resolvedLocale =
      speechLocale || (lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'es-ES');
    utter.lang = resolvedLocale;
    const voice = pickBestSpeechVoice(resolvedLocale);
    if (voice) utter.voice = voice;
    utter.rate = 1.02;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore in headless browsers
  }
}
