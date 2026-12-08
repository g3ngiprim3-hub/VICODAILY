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

import {
  mergeLocalAndCloudSnapshots,
  sanitizeForFirestorePayload,
  toSafeFirestoreDocId,
  trimRestorePoints,
} from './sync';
import type { AppSettings, DatabaseSnapshot, PreSyncRestorePoint } from '../types';

const TEST_SETTINGS: AppSettings = {
  id: 'app_settings',
  lang: 'en',
  theme: 'crystal',
  airGap: false,
  hapticsEnabled: true,
  activeHapticId: 'haptic_glass',
  customHaptics: [],
  bannerPreset: 'crystal',
  showAllFloatingNotes: true,
  floatingDiamond: false,
  downloadedPacks: [],
  lastSublemaIndex: 0,
  auth: { mode: 'guest', displayName: 'Local Guest', email: 'offline@vico.local' },
  activeRole: 'guest_admin',
  collabSessionId: 'vico-test',
};

test('trimRestorePoints caps stored points at 5 most recent and returns pruned IDs', () => {
  const emptySnap: DatabaseSnapshot = {
    version: 2,
    exportedAt: '2026-12-07T00:00:00.000Z',
    stores: {
      notes: [],
      reminders: [],
      alarms: [],
      links: [],
      rss_feeds: [],
      sandbox_checkpoints: [],
      sandbox_library: [],
      voice_logs: [],
      settings: [TEST_SETTINGS],
      collaborators: [],
      spreadsheets: [],
      mindmaps: [],
    },
  };
  const points: PreSyncRestorePoint[] = Array.from({ length: 7 }, (_, i) => ({
    id: `rp_${i + 1}`,
    createdAt: 1000 + i * 100,
    reason: 'pre_google_sync',
    counts: { notes: i, reminders: 0, alarms: 0, links: 0 },
    snapshot: emptySnap,
  }));

  const { keep, removeIds } = trimRestorePoints(points, 5);
  assert.equal(keep.length, 5);
  assert.deepEqual(
    keep.map((p) => p.id),
    ['rp_7', 'rp_6', 'rp_5', 'rp_4', 'rp_3']
  );
  assert.deepEqual(removeIds.sort(), ['rp_1', 'rp_2']);
});

test('toSafeFirestoreDocId & sanitizeForFirestorePayload enforce Firestore rules constraints', () => {
  const docId = toSafeFirestoreDocId('notes', 'note with spaces/$weird#chars');
  assert.ok(/^[a-zA-Z0-9_-]{1,128}$/.test(docId));
  const longId = toSafeFirestoreDocId('notes', 'x'.repeat(200));
  assert.ok(longId.length <= 128);
  assert.ok(/^[a-zA-Z0-9_-]{1,128}$/.test(longId));

  const { sanitized, trimmedBinary } = sanitizeForFirestorePayload({
    id: 'n1',
    title: 'Big attachment test',
    optionalUndef: undefined,
    attachments: [{ id: 'a1', name: 'img.png', mimeType: 'image/png', size: 900000, dataUrl: 'A'.repeat(850000) }],
  });
  assert.equal('optionalUndef' in sanitized, false);
  assert.equal(trimmedBinary, true);
});

test('mergeLocalAndCloudSnapshots merges PC and Mobile updates without losing offline items or local Air-Gap', () => {
  const localSnap: DatabaseSnapshot = {
    version: 2,
    exportedAt: '2026-12-07T00:00:00.000Z',
    stores: {
      notes: [
        {
          id: 'n_shared',
          title: 'Older PC Title',
          content: 'v1',
          category: 'Work',
          tags: [],
          color: 'sky',
          pinned: false,
          attachments: [],
          createdAt: 1000,
          updatedAt: 1000,
        },
        {
          id: 'n_local_only',
          title: 'Local Offline Note',
          content: 'created offline',
          category: 'Ideas',
          tags: [],
          color: 'amber',
          pinned: false,
          attachments: [],
          createdAt: 2000,
          updatedAt: 2000,
        },
      ],
      reminders: [],
      alarms: [],
      links: [],
      rss_feeds: [],
      sandbox_checkpoints: [],
      sandbox_library: [],
      voice_logs: [],
      settings: [{ ...TEST_SETTINGS, airGap: true }],
      collaborators: [],
      spreadsheets: [],
      mindmaps: [],
    },
  };

  const cloudRecords = [
    {
      ownerId: 'u1',
      store: 'notes' as const,
      itemId: 'n_shared',
      clientUpdatedAt: 5000,
      payload: {
        id: 'n_shared',
        title: 'Newer Mobile Title',
        content: 'v2 from mobile',
        category: 'Work',
        tags: [],
        color: 'emerald',
        pinned: true,
        attachments: [],
        createdAt: 1000,
        updatedAt: 5000,
      },
    },
    {
      ownerId: 'u1',
      store: 'alarms' as const,
      itemId: 'alm_mobile',
      clientUpdatedAt: 4000,
      payload: {
        id: 'alm_mobile',
        title: 'Mobile Standup',
        description: '',
        dateTime: '2026-12-08T09:00',
        toneId: 'crystal_chime',
        enabled: true,
        repeat: 'daily',
        createdAt: 4000,
      },
    },
  ];

  const { mergedSnapshot, itemsToPush } = mergeLocalAndCloudSnapshots(localSnap, cloudRecords);
  assert.equal(mergedSnapshot.stores.notes.length, 2);
  assert.equal(
    mergedSnapshot.stores.notes.find((n) => n.id === 'n_shared')?.title,
    'Newer Mobile Title'
  );
  assert.equal(mergedSnapshot.stores.alarms.length, 1);
  assert.equal(mergedSnapshot.stores.alarms[0].id, 'alm_mobile');
  assert.equal(mergedSnapshot.stores.settings[0].airGap, true);
  assert.ok(itemsToPush.some((p) => p.store === 'notes' && p.item.id === 'n_local_only'));
});
