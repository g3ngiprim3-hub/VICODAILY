import test from 'node:test';
import assert from 'node:assert/strict';
import { VOICE_COMMANDS_150, parseVoiceCommand, detectLanguage } from './nlp';

test('VOICE_COMMANDS_150 has exact 150 commands (50 ES, 50 EN, 50 ZH)', () => {
  assert.equal(VOICE_COMMANDS_150.length, 150);
  const es = VOICE_COMMANDS_150.filter((c) => c.lang === 'es');
  const en = VOICE_COMMANDS_150.filter((c) => c.lang === 'en');
  const zh = VOICE_COMMANDS_150.filter((c) => c.lang === 'zh');
  assert.equal(es.length, 50);
  assert.equal(en.length, 50);
  assert.equal(zh.length, 50);
});

test('parseVoiceCommand handles Spanish note, reminder, and alarm with time extraction', () => {
  const ref = new Date(2026, 11, 6, 10, 0, 0);

  const note = parseVoiceCommand('crea una nota revisar auditoría trimestral', 'es', ref);
  assert.equal(note.intent, 'note');
  assert.equal(note.lang, 'es');
  assert.equal(note.title, 'Revisar auditoría trimestral');

  const rem = parseVoiceCommand('recuérdame enviar informe mañana a las 9:30', 'es', ref);
  assert.equal(rem.intent, 'reminder');
  assert.equal(rem.dateTime, '2026-12-07T09:30');
  assert.match(rem.title, /enviar informe/i);

  const alarm = parseVoiceCommand('pon una alarma en 15 minutos pausa activa', 'es', ref);
  assert.equal(alarm.intent, 'alarm');
  assert.equal(alarm.dateTime, '2026-12-06T10:15');
  assert.match(alarm.title, /pausa activa/i);
});

test('parseVoiceCommand handles English note, reminder, and alarm', () => {
  const ref = new Date(2026, 11, 6, 8, 0, 0);

  const note = parseVoiceCommand('take a note buy ergonomic keyboard', 'en', ref);
  assert.equal(note.intent, 'note');
  assert.equal(note.lang, 'en');
  assert.equal(note.title, 'Buy ergonomic keyboard');

  const alarm = parseVoiceCommand('set an alarm tomorrow at 6:45pm workout', 'en', ref);
  assert.equal(alarm.intent, 'alarm');
  assert.equal(alarm.dateTime, '2026-12-07T18:45');
  assert.match(alarm.title, /workout/i);

  const rem = parseVoiceCommand('remind me in 30 minutes stretch break', 'en', ref);
  assert.equal(rem.intent, 'reminder');
  assert.equal(rem.dateTime, '2026-12-06T08:30');
});

test('parseVoiceCommand handles Chinese note, reminder, and alarm', () => {
  const ref = new Date(2026, 11, 6, 14, 0, 0);

  const note = parseVoiceCommand('创建笔记 季度预算复盘', 'es', ref);
  assert.equal(note.intent, 'note');
  assert.equal(note.lang, 'zh');
  assert.equal(note.title, '季度预算复盘');

  const alarm = parseVoiceCommand('设置闹钟 明天早上7点半 晨跑', 'es', ref);
  assert.equal(alarm.intent, 'alarm');
  assert.equal(alarm.lang, 'zh');
  assert.equal(alarm.dateTime, '2026-12-07T07:30');
  assert.equal(alarm.title, '晨跑');

  const rem = parseVoiceCommand('提醒我 20分钟后 喝水', 'en', ref);
  assert.equal(rem.intent, 'reminder');
  assert.equal(rem.dateTime, '2026-12-06T14:20');
  assert.equal(rem.title, '喝水');
});

test('detectLanguage detects zh, en, and es cleanly', () => {
  assert.equal(detectLanguage('记一下 开会', 'es'), 'zh');
  assert.equal(detectLanguage('set an alarm tomorrow', 'es'), 'en');
  assert.equal(detectLanguage('pon una alarma mañana', 'en'), 'es');
});

test('parseVoiceCommand handles free-form spoken tasks without exact prefixes', () => {
  const ref = new Date(2026, 11, 6, 9, 0, 0);

  const freeAlarm = parseVoiceCommand('despiértame mañana a las 6:30 para el vuelo', 'es', ref);
  assert.equal(freeAlarm.intent, 'alarm');
  assert.equal(freeAlarm.dateTime, '2026-12-07T06:30');

  const freeMeeting = parseVoiceCommand('team sync tomorrow at 11am with engineering', 'en', ref);
  assert.equal(freeMeeting.intent, 'reminder');
  assert.equal(freeMeeting.dateTime, '2026-12-07T11:00');

  const freeNote = parseVoiceCommand('architectural ideas for quarterly security review', 'en', ref);
  assert.equal(freeNote.intent, 'note');
});

test('parseVoiceCommand accurately resolves 1pm across Chinese, English, and Spanish without +1h drift', () => {
  const ref = new Date(2026, 11, 6, 10, 0, 0);

  const zh1 = parseVoiceCommand('设置闹钟 下午一点 午休', 'zh', ref);
  assert.equal(zh1.intent, 'alarm');
  assert.equal(zh1.dateTime, '2026-12-06T13:00');

  const zh2 = parseVoiceCommand('提醒我 中午1点 开会', 'zh', ref);
  assert.equal(zh2.intent, 'reminder');
  assert.equal(zh2.dateTime, '2026-12-06T13:00');

  const zh3 = parseVoiceCommand('定闹钟 晚上八点一刻 复盘', 'zh', ref);
  assert.equal(zh3.intent, 'alarm');
  assert.equal(zh3.dateTime, '2026-12-06T20:15');

  const zh4 = parseVoiceCommand('闹钟 1pm 午餐', 'zh', ref);
  assert.equal(zh4.intent, 'alarm');
  assert.equal(zh4.dateTime, '2026-12-06T13:00');

  const en1 = parseVoiceCommand('set an alarm at 1 p.m. call client', 'en', ref);
  assert.equal(en1.intent, 'alarm');
  assert.equal(en1.dateTime, '2026-12-06T13:00');

  const en2 = parseVoiceCommand('remind me for 1pm standup', 'en', ref);
  assert.equal(en2.intent, 'reminder');
  assert.equal(en2.dateTime, '2026-12-06T13:00');

  const es1 = parseVoiceCommand('pon una alarma a la 1 de la tarde almuerzo', 'es', ref);
  assert.equal(es1.intent, 'alarm');
  assert.equal(es1.dateTime, '2026-12-06T13:00');
});

