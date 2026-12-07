import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoGenerateTag,
  generateCalendarMatrix,
  getDayItemsWithOverflow,
  getFirstTwoWords,
  isRoleAllowed,
  parseRssXml,
} from './core';
import { SUBLEMAS, pickNextSublemaIndex } from '../data/sublemas';
import { ALARM_TONES, BUILTIN_HAPTICS, getAlarmToneBase64, getHapticBase64, normalizeBase64Audio } from './audio';
import type { CalendarCellEntry } from '../types';

test('SUBLEMAS contains exactly 100 unique entries translated in ES, EN, ZH', () => {
  assert.equal(SUBLEMAS.length, 100);
  const uniqueEs = new Set(SUBLEMAS.map((s) => s.es));
  const uniqueEn = new Set(SUBLEMAS.map((s) => s.en));
  const uniqueZh = new Set(SUBLEMAS.map((s) => s.zh));
  assert.equal(uniqueEs.size, 100);
  assert.equal(uniqueEn.size, 100);
  assert.equal(uniqueZh.size, 100);

  for (let i = 0; i < 20; i++) {
    const next = pickNextSublemaIndex(i);
    assert.notEqual(next, i);
    assert.ok(next >= 0 && next < 100);
  }
});

test('getFirstTwoWords returns exact first two words for minimized floating note pill', () => {
  assert.equal(getFirstTwoWords('Arquitectura Privacidad Q4 Empresarial'), 'Arquitectura Privacidad');
  assert.equal(getFirstTwoWords('   Solo   '), 'Solo');
  assert.equal(getFirstTwoWords('', 'Comprar café orgánico hoy'), 'Comprar café');
});

test('autoGenerateTag extracts relevant smart tags from link titles', () => {
  assert.ok(autoGenerateTag('Personalized mRNA vaccine trial results').includes('medicina'));
  assert.ok(autoGenerateTag('Building offline-first React PWA with IndexedDB').includes('dev'));
  assert.ok(autoGenerateTag('New Quantum Physics Fusion Milestone').includes('ciencia'));
});

test('generateCalendarMatrix produces 42 cells and enforces 6-line cap with overflow', () => {
  const cells = generateCalendarMatrix(2026, 11, new Date(2026, 11, 6));
  assert.equal(cells.length, 42);
  assert.equal(cells.filter((c) => c.isToday).length, 1);

  const entries: CalendarCellEntry[] = Array.from({ length: 8 }, (_, i) => ({
    id: `e_${i}`,
    kind: 'reminder',
    title: `Item ${i + 1}`,
    dateKey: '2026-12-06',
    colorClass: '',
    dotColor: '#0284c7',
  }));
  const { visible, overflow } = getDayItemsWithOverflow(entries, 6);
  assert.equal(visible.length, 6);
  assert.equal(overflow, 2);
});

test('parseRssXml parses RSS 2.0 XML feeds cleanly', () => {
  const xml = `<?xml version="1.0"?>
  <rss version="2.0"><channel>
    <item>
      <title><![CDATA[Offline PWA Engines]]></title>
      <link>https://example.com/pwa</link>
      <description><![CDATA[<p>Fast <b>local-first</b> apps.</p>]]></description>
      <pubDate>Sun, 06 Dec 2026 12:00:00 GMT</pubDate>
    </item>
  </channel></rss>`;
  const items = parseRssXml(xml, 'f1', 'Tech Feed', 'Technology');
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Offline PWA Engines');
  assert.equal(items[0].url, 'https://example.com/pwa');
  assert.match(items[0].content, /Fast local-first apps/);
});

test('RBAC role permissions match Viewer, Editor, Guest Admin', () => {
  assert.equal(isRoleAllowed('viewer', 'read'), true);
  assert.equal(isRoleAllowed('viewer', 'edit_workspace'), false);
  assert.equal(isRoleAllowed('viewer', 'edit_settings'), false);

  assert.equal(isRoleAllowed('editor', 'edit_workspace'), true);
  assert.equal(isRoleAllowed('editor', 'edit_settings'), false);

  assert.equal(isRoleAllowed('guest_admin', 'edit_workspace'), true);
  assert.equal(isRoleAllowed('guest_admin', 'edit_settings'), true);
  assert.equal(isRoleAllowed('guest_admin', 'manage_roles'), true);
});

test('Audio engine provides 10 alarm tones and 5 haptic Base64 WAV URIs', () => {
  assert.equal(ALARM_TONES.length, 10);
  assert.equal(BUILTIN_HAPTICS.length, 5);
  const toneUri = getAlarmToneBase64(ALARM_TONES[0].id);
  const hapticUri = getHapticBase64(BUILTIN_HAPTICS[0].id);
  assert.ok(toneUri.startsWith('data:audio/wav;base64,'));
  assert.ok(hapticUri.startsWith('data:audio/wav;base64,'));
  assert.ok(normalizeBase64Audio('UklGRiQAAABXQVZFZm10IBAAAAABAAEA') !== null);
  assert.equal(normalizeBase64Audio('not valid!!!'), null);
});
