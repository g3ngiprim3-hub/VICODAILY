import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canDeleteTeamChatMessage,
  generateSecureInviteCode,
  generateSecureRoomId,
  verifyRoomInviteCode,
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
