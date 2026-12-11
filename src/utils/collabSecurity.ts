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

export interface StorageLike {
  length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const ROOM_CACHE_STORAGE_KEY = 'vico_active_room_id';
export const LEGACY_ROOM_CACHE_KEYS = [
  ROOM_CACHE_STORAGE_KEY,
  'vico_room_id',
  'vico_collab_session_id',
  'collabSessionId',
  'roomId',
  'vico_active_room',
] as const;

function resolveStorage(customStorage?: StorageLike | null): StorageLike | null {
  if (customStorage !== undefined) return customStorage;
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

export function isValidFirestoreRoomId(roomId: string | null | undefined): roomId is string {
  if (!roomId || typeof roomId !== 'string') return false;
  const trimmed = roomId.trim();
  return trimmed.length >= 1 && trimmed.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(trimmed);
}

export function readCachedRoomId(customStorage?: StorageLike | null): string | null {
  const storage = resolveStorage(customStorage);
  if (!storage) return null;
  for (const key of LEGACY_ROOM_CACHE_KEYS) {
    try {
      const val = storage.getItem(key);
      if (isValidFirestoreRoomId(val)) {
        return val.trim();
      }
    } catch {
      // ignore storage access errors
    }
  }
  return null;
}

export function writeCachedRoomId(roomId: string, customStorage?: StorageLike | null): void {
  const storage = resolveStorage(customStorage);
  if (!storage || !isValidFirestoreRoomId(roomId)) return;
  try {
    storage.setItem(ROOM_CACHE_STORAGE_KEY, roomId.trim());
  } catch {
    // ignore storage access errors
  }
}

/**
 * Clears cached roomId keys from localStorage (including any dynamic key matching staleRoomId)
 * so stale/unauthorized rooms never cause listener permission loops.
 */
export function clearStaleCachedRoomId(
  staleRoomId?: string | null,
  customStorage?: StorageLike | null
): string[] {
  const storage = resolveStorage(customStorage);
  if (!storage) return [];
  const removed: string[] = [];
  const normalizedStale = typeof staleRoomId === 'string' ? staleRoomId.trim() : '';

  for (const key of LEGACY_ROOM_CACHE_KEYS) {
    try {
      if (storage.getItem(key) !== null) {
        storage.removeItem(key);
        removed.push(key);
      }
    } catch {
      // ignore
    }
  }

  if (normalizedStale) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (!k) continue;
        const val = storage.getItem(k);
        if (val && val.trim() === normalizedStale) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        storage.removeItem(k);
        if (!removed.includes(k)) removed.push(k);
      }
    } catch {
      // ignore
    }
  }

  return removed;
}

export interface RoomEligibilityInput {
  roomExists: boolean;
  roomOwnerUid?: string | null;
  roomOwnerId?: string | null;
  currentUid?: string | null;
  memberExists: boolean;
  memberStatus?: string | null;
  memberRole?: string | null;
  joinedViaLink: boolean;
}

export interface RoomEligibilityResult {
  allowed: boolean;
  isOwner: boolean;
  needsOwnerMemberBootstrap: boolean;
  needsSelfJoinBootstrap: boolean;
  shouldClearCache: boolean;
  effectiveRole: 'viewer' | 'editor' | 'guest_admin' | null;
  reason: 'ok_owner' | 'ok_member' | 'ok_invite_join' | 'room_missing' | 'not_owner_or_member' | 'unauthenticated';
}

/**
 * Determines whether the authenticated user is allowed to attach onSnapshot listeners
 * to `/rooms/{roomId}/members`, `/checkpoints`, `/messages`, and `/live_state`.
 */
export function evaluateRoomSubscriptionEligibility(input: RoomEligibilityInput): RoomEligibilityResult {
  const uid = input.currentUid?.trim() || '';
  if (!uid) {
    return {
      allowed: false,
      isOwner: false,
      needsOwnerMemberBootstrap: false,
      needsSelfJoinBootstrap: false,
      shouldClearCache: false,
      effectiveRole: null,
      reason: 'unauthenticated',
    };
  }

  if (!input.roomExists) {
    return {
      allowed: false,
      isOwner: false,
      needsOwnerMemberBootstrap: false,
      needsSelfJoinBootstrap: false,
      shouldClearCache: true,
      effectiveRole: null,
      reason: 'room_missing',
    };
  }

  const isOwner =
    (Boolean(input.roomOwnerUid) && input.roomOwnerUid === uid) ||
    (Boolean(input.roomOwnerId) && input.roomOwnerId === uid);

  if (isOwner) {
    const validWriteRole =
      input.memberRole === 'guest_admin' || input.memberRole === 'editor' || input.memberRole === 'owner';
    return {
      allowed: true,
      isOwner: true,
      needsOwnerMemberBootstrap: !input.memberExists || !validWriteRole || input.memberStatus === 'pending',
      needsSelfJoinBootstrap: false,
      shouldClearCache: false,
      effectiveRole: 'guest_admin',
      reason: 'ok_owner',
    };
  }

  if (input.memberExists && input.memberStatus !== 'pending') {
    const role: 'viewer' | 'editor' | 'guest_admin' =
      input.memberRole === 'guest_admin' || input.memberRole === 'owner'
        ? 'guest_admin'
        : input.memberRole === 'editor'
        ? 'editor'
        : 'viewer';
    return {
      allowed: true,
      isOwner: false,
      needsOwnerMemberBootstrap: false,
      needsSelfJoinBootstrap: false,
      shouldClearCache: false,
      effectiveRole: role,
      reason: 'ok_member',
    };
  }

  if (input.joinedViaLink) {
    return {
      allowed: true,
      isOwner: false,
      needsOwnerMemberBootstrap: false,
      needsSelfJoinBootstrap: true,
      shouldClearCache: false,
      effectiveRole: 'viewer',
      reason: 'ok_invite_join',
    };
  }

  return {
    allowed: false,
    isOwner: false,
    needsOwnerMemberBootstrap: false,
    needsSelfJoinBootstrap: false,
    shouldClearCache: true,
    effectiveRole: null,
    reason: 'not_owner_or_member',
  };
}

