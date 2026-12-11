import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canDeleteTeamChatMessage,
  clearStaleCachedRoomId,
  evaluateRoomSubscriptionEligibility,
  generateSecureInviteCode,
  generateSecureRoomId,
  readCachedRoomId,
  ROOM_CACHE_STORAGE_KEY,
  verifyRoomInviteCode,
  writeCachedRoomId,
  type StorageLike,
} from './collabSecurity';
import type { Collaborator } from '../types';

test('generateSecureRoomId produces high-entropy VICO-ROOM-8CHAR IDs', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 50; i += 1) {
    const id = generateSecureRoomId();
    assert.match(id, /^VICO-ROOM-[A-Z2-9]{8}$/);
    seen.add(id);
  }
  assert.equal(seen.size, 50);
});

test('generateSecureInviteCode returns 6-digit numeric codes', () => {
  for (let i = 0; i < 30; i += 1) {
    const code = generateSecureInviteCode();
    assert.match(code, /^[1-9][0-9]{5}$/);
  }
});

test('verifyRoomInviteCode rejects arbitrary 6-char text and validates real member code or room PIN', () => {
  const collaborators: Collaborator[] = [
    {
      id: 'col_wa_1',
      name: 'Carlos',
      email: '34600111222@whatsapp.guest',
      phone: '+34600111222',
      channel: 'whatsapp',
      role: 'viewer',
      status: 'invited',
      verifyCode: '482913',
      joinedAt: 1000,
      color: '#0284c7',
    },
  ];

  // Arbitrary 6-char strings MUST fail
  assert.deepEqual(
    verifyRoomInviteCode({ inputCode: '123456', collaborators, roomAccessPin: '998877' }),
    { valid: false, via: 'none' }
  );
  assert.deepEqual(
    verifyRoomInviteCode({ inputCode: 'ABCDEF', collaborators }),
    { valid: false, via: 'none' }
  );
  assert.deepEqual(
    verifyRoomInviteCode({ inputCode: '   ', collaborators, roomAccessPin: '998877' }),
    { valid: false, via: 'none' }
  );

  // Real member verifyCode passes
  const memberRes = verifyRoomInviteCode({ inputCode: ' 482913 ', collaborators });
  assert.equal(memberRes.valid, true);
  assert.equal(memberRes.via, 'member_code');
  assert.equal(memberRes.matchedCollaborator?.id, 'col_wa_1');

  // Configured room owner PIN passes (case-insensitive trimmed)
  const pinRes = verifyRoomInviteCode({
    inputCode: ' pin774 ',
    collaborators,
    roomAccessPin: 'PIN774',
  });
  assert.equal(pinRes.valid, true);
  assert.equal(pinRes.via, 'room_pin');
});

test('canDeleteTeamChatMessage restricts deletion to room owner or message sender', () => {
  assert.equal(
    canDeleteTeamChatMessage({
      message: { senderUid: 'user_a' },
      currentUserUid: 'user_a',
      isRoomOwner: false,
    }),
    true
  );
  assert.equal(
    canDeleteTeamChatMessage({
      message: { senderUid: 'user_a' },
      currentUserUid: 'user_b',
      isRoomOwner: true,
    }),
    true
  );
  assert.equal(
    canDeleteTeamChatMessage({
      message: { senderUid: 'user_a' },
      currentUserUid: 'user_b',
      isRoomOwner: false,
    }),
    false
  );
});

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & { dump(): Record<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

test('clearStaleCachedRoomId wipes legacy and arbitrary cached roomId keys without touching unrelated settings', () => {
  const store = createMemoryStorage({
    [ROOM_CACHE_STORAGE_KEY]: 'VICO-ROOM-OLD99',
    vico_room_id: 'VICO-ROOM-OLD99',
    custom_room_ref: 'VICO-ROOM-OLD99',
    unrelated_pref: 'keep_me',
  });

  assert.equal(readCachedRoomId(store), 'VICO-ROOM-OLD99');
  const cleared = clearStaleCachedRoomId('VICO-ROOM-OLD99', store);
  assert.ok(cleared.includes(ROOM_CACHE_STORAGE_KEY));
  assert.ok(cleared.includes('vico_room_id'));
  assert.ok(cleared.includes('custom_room_ref'));
  assert.equal(readCachedRoomId(store), null);
  assert.equal(store.getItem('unrelated_pref'), 'keep_me');

  writeCachedRoomId('VICO-ROOM-NEW12345', store);
  assert.equal(readCachedRoomId(store), 'VICO-ROOM-NEW12345');
});

test('evaluateRoomSubscriptionEligibility blocks missing or unowned cached rooms and prevents permission loops', () => {
  // 1. Non-existent room (e.g. default placeholder VICO-ROOM-7492) MUST block subcollection listeners
  const missing = evaluateRoomSubscriptionEligibility({
    roomExists: false,
    currentUid: 'uid_owner',
    memberExists: false,
    joinedViaLink: false,
  });
  assert.equal(missing.allowed, false);
  assert.equal(missing.shouldClearCache, true);
  assert.equal(missing.reason, 'room_missing');

  // 2. Existing room owned by someone else, user not a member and didn't join via link -> block & clear cache
  const stranger = evaluateRoomSubscriptionEligibility({
    roomExists: true,
    roomOwnerId: 'uid_other',
    roomOwnerUid: 'uid_other',
    currentUid: 'uid_me',
    memberExists: false,
    joinedViaLink: false,
  });
  assert.equal(stranger.allowed, false);
  assert.equal(stranger.shouldClearCache, true);
  assert.equal(stranger.reason, 'not_owner_or_member');

  // 3. Owner matched via ownerId (even if member doc missing) -> allowed, needsOwnerMemberBootstrap
  const ownerNeedsMember = evaluateRoomSubscriptionEligibility({
    roomExists: true,
    roomOwnerId: 'uid_me',
    currentUid: 'uid_me',
    memberExists: false,
    joinedViaLink: false,
  });
  assert.equal(ownerNeedsMember.allowed, true);
  assert.equal(ownerNeedsMember.isOwner, true);
  assert.equal(ownerNeedsMember.needsOwnerMemberBootstrap, true);
  assert.equal(ownerNeedsMember.effectiveRole, 'guest_admin');

  // 4. Existing confirmed member -> allowed cleanly
  const member = evaluateRoomSubscriptionEligibility({
    roomExists: true,
    roomOwnerUid: 'uid_other',
    currentUid: 'uid_me',
    memberExists: true,
    memberStatus: 'online',
    memberRole: 'editor',
    joinedViaLink: false,
  });
  assert.equal(member.allowed, true);
  assert.equal(member.isOwner, false);
  assert.equal(member.effectiveRole, 'editor');

  // 5. Invite link guest on valid existing room -> allowed after self-join bootstrap
  const invitee = evaluateRoomSubscriptionEligibility({
    roomExists: true,
    roomOwnerUid: 'uid_other',
    currentUid: 'uid_me',
    memberExists: false,
    joinedViaLink: true,
  });
  assert.equal(invitee.allowed, true);
  assert.equal(invitee.needsSelfJoinBootstrap, true);
  assert.equal(invitee.effectiveRole, 'viewer');
});

