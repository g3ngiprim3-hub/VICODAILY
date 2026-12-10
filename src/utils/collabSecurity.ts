import type { Collaborator, TeamChatMessage } from '../types';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomInt(maxExclusive: number): number {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    while (true) {
      cryptoObj.getRandomValues(buf);
      if (buf[0] < limit) {
        return buf[0] % maxExclusive;
      }
    }
  }
  return Math.floor(Math.random() * maxExclusive);
}

/**
 * Generates a high-entropy collaborative room ID (`VICO-ROOM-` + 8 secure alphanumeric chars).
 */
export function generateSecureRoomId(length = 8): string {
  let suffix = '';
  for (let i = 0; i < length; i += 1) {
    suffix += ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)];
  }
  return `VICO-ROOM-${suffix}`;
}

/**
 * Generates a cryptographically random 6-digit numeric verification code for WhatsApp invites.
 */
export function generateSecureInviteCode(): string {
  const value = 100000 + randomInt(900000);
  return String(value);
}

export interface InviteVerificationResult {
  valid: boolean;
  via: 'member_code' | 'room_pin' | 'none';
  matchedCollaborator?: Collaborator;
}

/**
 * Strictly validates an invite code against real collaborator verifyCodes in the room
 * or the room owner's configured accessPin. Never accepts arbitrary 6-character strings.
 */
export function verifyRoomInviteCode(params: {
  inputCode: string;
  collaborators: Collaborator[];
  roomAccessPin?: string;
}): InviteVerificationResult {
  const normalized = params.inputCode.trim().toUpperCase();
  if (normalized.length < 4) {
    return { valid: false, via: 'none' };
  }

  const matchedMember = params.collaborators.find(
    (c) =>
      typeof c.verifyCode === 'string' &&
      c.verifyCode.trim().length >= 4 &&
      c.verifyCode.trim().toUpperCase() === normalized
  );
  if (matchedMember) {
    return {
      valid: true,
      via: 'member_code',
      matchedCollaborator: matchedMember,
    };
  }

  const normalizedPin = typeof params.roomAccessPin === 'string' ? params.roomAccessPin.trim().toUpperCase() : '';
  if (normalizedPin.length >= 4 && normalizedPin === normalized) {
    return { valid: true, via: 'room_pin' };
  }

  return { valid: false, via: 'none' };
}

/**
 * Determines whether the current user is authorized to delete a Team Chat message.
 */
export function canDeleteTeamChatMessage(params: {
  message: Pick<TeamChatMessage, 'senderUid'>;
  currentUserUid: string;
  isRoomOwner: boolean;
}): boolean {
  if (params.isRoomOwner) return true;
  return Boolean(params.currentUserUid && params.message.senderUid === params.currentUserUid);
}
