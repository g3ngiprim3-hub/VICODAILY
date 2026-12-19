import test from 'node:test';
import assert from 'node:assert/strict';
import type { AlarmItem, NoteItem, ReminderItem } from '../types';
import {
  buildGlobalSearchResults,
  filterAndSortAlarms,
  filterAndSortNotes,
  filterAndSortReminders,
  formatByteSize,
  getNoteSizeBytes,
  localizeNoteCategory,
  localizeNoteColor,
  sortNotes,
} from './sortAndSearch';
import { parseVoiceCommand, resolveSpeechRecognitionLang } from './nlp';

const sampleNotes: NoteItem[] = [
  {
    id: 'n1',
    title: 'Beta Strategy',
    content: 'Short note',
    category: 'Trabajo',
    tags: ['q4'],
    color: 'sky',
    pinned: false,
    attachments: [],
    createdAt: 1000,
    updatedAt: 5000,
  },
  {
    id: 'n2',
    title: 'Alpha Archive',
    content: 'A much longer note with detailed requirements and extra context for size sorting testing.'.repeat(4),
    category: 'Ideas',
    tags: ['roadmap', 'ia'],
    color: 'emerald',
    pinned: true,
    floating: true,
    attachments: [{ id: 'a1', name: 'spec.pdf', mimeType: 'application/pdf', size: 20480, dataUrl: '' }],
    createdAt: 3000,
    updatedAt: 3000,
  },
  {
    id: 'n3',
    title: 'Gamma Checklist',
    content: 'Medium length note body',
    category: 'Personal',
    tags: ['salud'],
    color: 'rose',
    pinned: false,
    attachments: [],
    createdAt: 2000,
    updatedAt: 2500,
  },
];

const sampleAlarms: AlarmItem[] = [
  {
    id: 'al1',
    title: 'Morning Coffee',
    description: 'Brew espresso',
    dateTime: '2026-12-20T07:30',
    toneId: 'crystal_chime',
    enabled: true,
    repeat: 'daily',
    createdAt: 1000,
    updatedAt: 4000,
  },
  {
    id: 'al2',
    title: 'Gym Workout',
    description: 'Legs day routine with warm up and stretch',
    dateTime: '2026-12-19T18:00',
    toneId: 'crystal_chime',
    enabled: false,
    repeat: 'once',
    attachments: [{ id: 'aa1', name: 'plan.png', mimeType: 'image/png', size: 15000, dataUrl: '' }],
    createdAt: 3000,
    updatedAt: 3000,
  },
];

const sampleReminders: ReminderItem[] = [
  {
    id: 'r1',
    title: 'Call dentist',
    description: 'Confirm appointment',
    dateTime: '2026-12-21T10:00',
    toneId: 'ambient_harp',
    completed: false,
    createdAt: 1000,
    updatedAt: 1500,
  },
  {
    id: 'r2',
    title: 'Pay electricity bill',
    description: 'Online bank transfer before Friday',
    dateTime: '2026-12-19T12:00',
    toneId: 'ambient_harp',
    completed: true,
    createdAt: 4000,
    updatedAt: 4500,
  },
];

test('sortNotes defaults to newest created first and supports modified, size, oldest, and title', () => {
  assert.deepEqual(
    sortNotes(sampleNotes, 'date_desc').map((n) => n.id),
    ['n2', 'n3', 'n1']
  );
  assert.deepEqual(
    sortNotes(sampleNotes, 'date_asc').map((n) => n.id),
    ['n1', 'n3', 'n2']
  );
  assert.deepEqual(
    sortNotes(sampleNotes, 'modified_desc').map((n) => n.id),
    ['n1', 'n2', 'n3']
  );
  assert.deepEqual(
    sortNotes(sampleNotes, 'size_desc').map((n) => n.id),
    ['n2', 'n3', 'n1']
  );
  assert.deepEqual(
    sortNotes(sampleNotes, 'title_asc').map((n) => n.id),
    ['n2', 'n1', 'n3']
  );
  assert.ok(getNoteSizeBytes(sampleNotes[1]) > 20480);
  assert.equal(formatByteSize(2048), '2.0 KB');
});

test('filterAndSortNotes, Alarms, and Reminders apply extra filters cleanly', () => {
  assert.deepEqual(
    filterAndSortNotes(sampleNotes, { extraFilter: 'with_attachments' }).map((n) => n.id),
    ['n2']
  );
  assert.deepEqual(
    filterAndSortNotes(sampleNotes, { extraFilter: 'floating' }).map((n) => n.id),
    ['n2']
  );
  assert.deepEqual(
    filterAndSortAlarms(sampleAlarms, { sortMode: 'date_desc' }).map((a) => a.id),
    ['al2', 'al1']
  );
  assert.deepEqual(
    filterAndSortAlarms(sampleAlarms, { sortMode: 'modified_desc' }).map((a) => a.id),
    ['al1', 'al2']
  );
  assert.deepEqual(
    filterAndSortAlarms(sampleAlarms, { sortMode: 'scheduled_asc' }).map((a) => a.id),
    ['al2', 'al1']
  );
  assert.deepEqual(
    filterAndSortAlarms(sampleAlarms, { extraFilter: 'active' }).map((a) => a.id),
    ['al1']
  );
  assert.deepEqual(
    filterAndSortAlarms(sampleAlarms, { extraFilter: 'with_attachments' }).map((a) => a.id),
    ['al2']
  );
  assert.deepEqual(
    filterAndSortReminders(sampleReminders, { extraFilter: 'inactive' }).map((r) => r.id),
    ['r2']
  );
  assert.deepEqual(
    filterAndSortReminders(sampleReminders, { sortMode: 'date_desc' }).map((r) => r.id),
    ['r2', 'r1']
  );
});

test('localizeNoteCategory and localizeNoteColor support ES, EN, and ZH', () => {
  assert.equal(localizeNoteCategory('Trabajo', 'en'), 'Work');
  assert.equal(localizeNoteCategory('Trabajo', 'zh'), '工作');
  assert.equal(localizeNoteCategory('Privado', 'en'), 'Private');
  assert.equal(localizeNoteColor('emerald', 'en'), 'Mint');
  assert.equal(localizeNoteColor('rose', 'zh'), '玫红');
});

test('buildGlobalSearchResults returns ranked matches and live suggestions across modules', () => {
  const out = buildGlobalSearchResults('road', {
    notes: sampleNotes,
    alarms: sampleAlarms,
    reminders: sampleReminders,
    links: [],
    feeds: [],
    voiceLogs: [],
    mindmaps: [],
    sandboxLibrary: [],
  });
  assert.ok(out.results.some((r) => r.kind === 'note' && r.id === 'n2'));
  assert.ok(out.suggestions.some((s) => s.toLowerCase().includes('road')));

  const multi = buildGlobalSearchResults('gym', {
    notes: sampleNotes,
    alarms: sampleAlarms,
    reminders: sampleReminders,
    links: [],
    feeds: [],
    voiceLogs: [],
    mindmaps: [],
    sandboxLibrary: [],
  });
  assert.equal(multi.results[0]?.kind, 'alarm');
  assert.equal(multi.results[0]?.id, 'al2');
});

test('Cantonese (zh-HK) voice recognition locale and NLP parsing work accurately', () => {
  assert.equal(resolveSpeechRecognitionLang('zh-HK', 'es'), 'zh-HK');
  assert.equal(resolveSpeechRecognitionLang('zh-CN', 'en'), 'zh-CN');
  assert.equal(resolveSpeechRecognitionLang('auto', 'zh'), 'zh-CN');
  assert.equal(resolveSpeechRecognitionLang('auto', 'en'), 'en-US');
  assert.equal(resolveSpeechRecognitionLang('auto', 'es'), 'es-ES');

  const ref = new Date(2026, 11, 19, 10, 0, 0);

  const alarm = parseVoiceCommand('唔該較個鬧鐘 聽朝七點半 跑步', 'es', ref, 'zh-HK');
  assert.equal(alarm.intent, 'alarm');
  assert.equal(alarm.lang, 'zh');
  assert.equal(alarm.speechLocale, 'zh-HK');
  assert.equal(alarm.dateTime, '2026-12-20T07:30');
  assert.match(alarm.title, /跑步/);

  const rem = parseVoiceCommand('提我 半個鐘後 飲水', 'en', ref);
  assert.equal(rem.intent, 'reminder');
  assert.equal(rem.speechLocale, 'zh-HK');
  assert.equal(rem.dateTime, '2026-12-19T10:30');
  assert.match(rem.title, /飲水/);

  const note = parseVoiceCommand('幫我記低 買牛奶同麵包', 'es', ref);
  assert.equal(note.intent, 'note');
  assert.equal(note.speechLocale, 'zh-HK');
  assert.match(note.title, /買牛奶/);
});
