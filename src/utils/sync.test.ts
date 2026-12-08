import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeLocalAndCloudSnapshots,
  RESTORE_POINTS_MAX,
  sanitizeForFirestorePayload,
  toSafeFirestoreDocId,
  trimRestorePoints,
} from './sync';
import type { AppSettings, DatabaseSnapshot, PreSyncRestorePoint } from '../types';

const baseSettings: AppSettings = {
  id: 'app_settings',
  lang: 'es',
  theme: 'crystal',
  airGap: false,
  hapticsEnabled: true,
  activeHapticId: 'crystal_tap',
  customHaptics: [],
  bannerPreset: 'crystal',
  showAllFloatingNotes: false,
  floatingDiamond: false,
  downloadedPacks: [],
  lastSublemaIndex: 0,
  auth: {
    mode: 'guest',
    displayName: 'Invitado Local',
    email: 'offline@vico.local',
  },
  activeRole: 'guest_admin',
  collabSessionId: 'room-1',
};

function makeEmptySnapshot(): DatabaseSnapshot {
  return {
    version: 1,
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
      settings: [{ ...baseSettings }],
      collaborators: [],
      spreadsheets: [],
      mindmaps: [],
    },
  };
}

test('trimRestorePoints keeps at most 5 newest restore points', () => {
  const points: PreSyncRestorePoint[] = Array.from({ length: 7 }, (_, i) => ({
    id: `rp_${i}`,
    createdAt: 1000 + i * 100,
    reason: 'pre_google_sync',
    counts: { notes: i, reminders: 0, alarms: 0, links: 0 },
    snapshot: makeEmptySnapshot(),
  }));

  const res = trimRestorePoints(points);
  assert.equal(res.keep.length, RESTORE_POINTS_MAX);
  assert.deepEqual(
    res.keep.map((p) => p.id),
    ['rp_6', 'rp_5', 'rp_4', 'rp_3', 'rp_2']
  );
  assert.deepEqual(res.removeIds.sort(), ['rp_0', 'rp_1']);
});

test('toSafeFirestoreDocId enforces ^[a-zA-Z0-9_-]+$ and <= 128 chars', () => {
  const docId = toSafeFirestoreDocId('notes', 'note/with spaces:and@weird#chars+' + 'a'.repeat(160));
  assert.ok(docId.length <= 128);
  assert.match(docId, /^[a-zA-Z0-9_-]+$/);
});

test('sanitizeForFirestorePayload strips undefined recursively', () => {
  const { sanitized } = sanitizeForFirestorePayload({
    id: 'n1',
    title: 'Hola',
    date: undefined,
    nested: { ok: true, missing: undefined },
    arr: [1, undefined, 'x'],
  });
  assert.equal('date' in sanitized, false);
  assert.deepEqual(sanitized.nested, { ok: true });
  assert.deepEqual(sanitized.arr, [1, 'x']);
});

test('mergeLocalAndCloudSnapshots resolves conflicts by timestamp and preserves local airGap/auth', () => {
  const localSnap = makeEmptySnapshot();
  localSnap.stores.notes = [
    {
      id: 'n_local_newer',
      title: 'Local Newer',
      content: 'v2',
      category: 'Work',
      tags: [],
      color: 'sky',
      pinned: true,
      attachments: [],
      createdAt: 100,
      updatedAt: 500,
    },
    {
      id: 'n_remote_newer',
      title: 'Old Local',
      content: 'v1',
      category: 'Work',
      tags: [],
      color: 'sky',
      pinned: false,
      attachments: [],
      createdAt: 100,
      updatedAt: 200,
    },
  ];

  const { mergedSnapshot, itemsToPush } = mergeLocalAndCloudSnapshots(localSnap, [
    {
      ownerId: 'uid_1',
      store: 'notes',
      itemId: 'n_local_newer',
      clientUpdatedAt: 300,
      payload: { title: 'Remote Older', updatedAt: 300 },
    },
    {
      ownerId: 'uid_1',
      store: 'notes',
      itemId: 'n_remote_newer',
      clientUpdatedAt: 900,
      payload: { title: 'Remote Newer', updatedAt: 900 },
    },
    {
      ownerId: 'uid_1',
      store: 'notes',
      itemId: 'n_cloud_only',
      clientUpdatedAt: 400,
      payload: {
        id: 'n_cloud_only',
        title: 'From Phone',
        content: '',
        category: 'General',
        tags: [],
        color: 'emerald',
        pinned: false,
        attachments: [],
        createdAt: 400,
        updatedAt: 400,
      },
    },
  ]);

  assert.equal(mergedSnapshot.stores.notes.length, 3);
  assert.equal(
    mergedSnapshot.stores.notes.find((n) => n.id === 'n_local_newer')?.title,
    'Local Newer'
  );
  assert.equal(
    mergedSnapshot.stores.notes.find((n) => n.id === 'n_remote_newer')?.title,
    'Remote Newer'
  );
  assert.equal(
    mergedSnapshot.stores.notes.find((n) => n.id === 'n_cloud_only')?.title,
    'From Phone'
  );
  assert.ok(itemsToPush.some((p) => p.store === 'notes' && p.item.id === 'n_local_newer'));
  assert.equal(mergedSnapshot.stores.settings[0].airGap, false);
});
