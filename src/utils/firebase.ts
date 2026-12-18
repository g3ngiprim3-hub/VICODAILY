import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentChange,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AuthSession,
  CollabRoom,
  Collaborator,
  RoleType,
  RoomLiveScreenState,
  SavedContact,
  StoreName,
  TeamChatCheckpoint,
  TeamChatMessage,
} from '../types';
import {
  getRecordTimestamp,
  sanitizeForFirestorePayload,
  toSafeFirestoreDocId,
  type CloudWorkspaceRecord,
} from './sync';
import {
  evaluateRoomSubscriptionEligibility,
  isValidFirestoreRoomId,
  type RoomEligibilityResult,
} from './collabSecurity';
import { getAirGapState } from './airgap';

const app = initializeApp(firebaseConfig);
const configuredDbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
function createFirestoreInstance() {
  try {
    return initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      configuredDbId || undefined
    );
  } catch {
    return configuredDbId ? getFirestore(app, configuredDbId) : getFirestore(app);
  }
}
export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if ((typeof navigator !== 'undefined' && navigator.onLine === false) || getAirGapState().enabled) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function subscribeFirebaseAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export function userToAuthSession(user: User): AuthSession {
  return {
    mode: 'google',
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'Google User',
    email: user.email || '',
    photoURL: user.photoURL || undefined,
    syncedAt: Date.now(),
  };
}

export async function checkGoogleRedirectResult(): Promise<{
  session: AuthSession | null;
  errorCode?: string;
}> {
  try {
    const result = await getRedirectResult(auth);
    if (result?.user) {
      return { session: userToAuthSession(result.user) };
    }
    return { session: null };
  } catch (err) {
    const code = (err as { code?: string })?.code || 'unknown';
    return { session: null, errorCode: code };
  }
}

export async function signInWithGooglePopup(): Promise<
  { status: 'signed_in'; session: AuthSession } | { status: 'redirecting' }
> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return { status: 'signed_in', session: userToAuthSession(result.user) };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return { status: 'redirecting' };
    }
    throw err;
  }
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const email = user.email || `${user.uid}@google.local`;
  const displayName = (user.displayName || email.split('@')[0] || 'VICO User').slice(0, 160);
  const photoURL = user.photoURL ? user.photoURL.slice(0, 1000) : undefined;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(ref, payload);
    } else {
      const updatePayload: Record<string, unknown> = {
        email,
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (photoURL) updatePayload.photoURL = photoURL;
      await updateDoc(ref, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function pullCloudWorkspace(
  uid: string
): Promise<{ records: CloudWorkspaceRecord[]; existingDocIds: Set<string> }> {
  const path = `users/${uid}/workspace`;
  try {
    const q = query(
      collection(db, 'users', uid, 'workspace'),
      where('ownerId', '==', uid),
      limit(300)
    );
    const snap = await getDocs(q);
    const records: CloudWorkspaceRecord[] = [];
    const existingDocIds = new Set<string>();
    snap.forEach((d) => {
      existingDocIds.add(d.id);
      const data = d.data();
      if (data && typeof data.store === 'string' && typeof data.itemId === 'string') {
        records.push({
          ownerId: String(data.ownerId || uid),
          store: data.store as StoreName,
          itemId: data.itemId,
          clientUpdatedAt: Number(data.clientUpdatedAt || 0),
          payload: (data.payload || {}) as Record<string, unknown>,
        });
      }
    });
    return { records, existingDocIds };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCloudWorkspaceItem(
  uid: string,
  store: StoreName,
  item: Record<string, unknown> & { id: string },
  knownCloudDocIds: Set<string>
): Promise<{ trimmedBinary: boolean }> {
  const docId = toSafeFirestoreDocId(store, item.id);
  const path = `users/${uid}/workspace/${docId}`;
  const ref = doc(db, 'users', uid, 'workspace', docId);
  const { sanitized, trimmedBinary } = sanitizeForFirestorePayload(item);
  const clientUpdatedAt = getRecordTimestamp(item) || Date.now();

  try {
    if (knownCloudDocIds.has(docId)) {
      try {
        await updateDoc(ref, {
          clientUpdatedAt,
          payload: sanitized,
          updatedAt: serverTimestamp(),
        });
        return { trimmedBinary };
      } catch (innerErr) {
        const msg = innerErr instanceof Error ? innerErr.message : '';
        if (!msg.includes('No document to update') && !msg.includes('not-found')) {
          throw innerErr;
        }
      }
    }

    try {
      await setDoc(ref, {
        ownerId: uid,
        store,
        itemId: item.id.slice(0, 128),
        clientUpdatedAt,
        payload: sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      knownCloudDocIds.add(docId);
    } catch (createErr) {
      // Document may already exist from another device; attempt partial update
      const msg = createErr instanceof Error ? createErr.message : '';
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        await updateDoc(ref, {
          clientUpdatedAt,
          payload: sanitized,
          updatedAt: serverTimestamp(),
        });
        knownCloudDocIds.add(docId);
      } else {
        throw createErr;
      }
    }
    return { trimmedBinary };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudWorkspaceItem(
  uid: string,
  store: StoreName,
  itemId: string,
  knownCloudDocIds: Set<string>
): Promise<void> {
  const docId = toSafeFirestoreDocId(store, itemId);
  const path = `users/${uid}/workspace/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'workspace', docId));
    knownCloudDocIds.delete(docId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface RemoteWorkspaceChange {
  type: 'upsert' | 'remove';
  docId: string;
  record: CloudWorkspaceRecord;
}

export function subscribeCloudWorkspace(
  uid: string,
  onChanges: (changes: RemoteWorkspaceChange[], hasPendingWrites: boolean) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `users/${uid}/workspace`;
  const q = query(
    collection(db, 'users', uid, 'workspace'),
    where('ownerId', '==', uid),
    limit(300)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const changes: RemoteWorkspaceChange[] = [];
      snapshot.docChanges().forEach((change: DocumentChange) => {
        const data = change.doc.data();
        if (!data || typeof data.store !== 'string' || typeof data.itemId !== 'string') return;
        changes.push({
          type: change.type === 'removed' ? 'remove' : 'upsert',
          docId: change.doc.id,
          record: {
            ownerId: String(data.ownerId || uid),
            store: data.store as StoreName,
            itemId: data.itemId,
            clientUpdatedAt: Number(data.clientUpdatedAt || 0),
            payload: (data.payload || {}) as Record<string, unknown>,
          },
        });
      });
      if (changes.length > 0) {
        onChanges(changes, snapshot.metadata.hasPendingWrites);
      }
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// ---------- Saved Team Contacts (Owner-isolated) ----------

export async function upsertSavedContactCloud(uid: string, contact: SavedContact): Promise<void> {
  const safeId = contact.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/contacts/${safeId}`;
  const ref = doc(db, 'users', uid, 'contacts', safeId);
  try {
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      ownerId: uid,
      id: safeId,
      name: contact.name.slice(0, 160),
      preferredRole: contact.preferredRole,
      channel: contact.channel,
      updatedAt: serverTimestamp(),
    };
    if (contact.email) payload.email = contact.email.slice(0, 320);
    if (contact.phone) payload.phone = contact.phone.slice(0, 40);
    if (!snap.exists()) {
      payload.createdAt = serverTimestamp();
      await setDoc(ref, payload);
    } else {
      payload.createdAt = snap.data().createdAt || serverTimestamp();
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSavedContactCloud(uid: string, contactId: string): Promise<void> {
  const safeId = contactId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/contacts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'contacts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSavedContactsCloud(
  uid: string,
  onContacts: (list: SavedContact[]) => void
): () => void {
  if (!auth.currentUser) return () => {};
  const q = query(collection(db, 'users', uid, 'contacts'), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: SavedContact[] = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({
          id: d.id,
          name: String(data.name || ''),
          email: data.email ? String(data.email) : undefined,
          phone: data.phone ? String(data.phone) : undefined,
          preferredRole: (data.preferredRole || 'viewer') as RoleType,
          channel: (data.channel || 'email') as 'email' | 'whatsapp' | 'google',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      });
      onContacts(list);
    },
    (err) => console.warn('Saved contacts listener paused:', err)
  );
}

// ---------- Collaborative Rooms & RBAC Governance ----------

export async function saveCollabRoomCloud(room: CollabRoom): Promise<void> {
  const safeId = room.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `rooms/${safeId}`;
  const ref = doc(db, 'rooms', safeId);
  const ownerId = (auth.currentUser?.uid || room.ownerUid).slice(0, 128);
  try {
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      id: safeId,
      name: (room.name || safeId).slice(0, 120),
      ownerUid: ownerId,
      ownerId,
      ownerEmail: (room.ownerEmail || auth.currentUser?.email || 'host@vico.local').slice(0, 320),
      ownerName: (room.ownerName || auth.currentUser?.displayName || 'Owner').slice(0, 160),
      maxParticipants: Math.max(2, Math.min(50, Math.round(room.maxParticipants || 10))),
      requireLogin: room.requireLogin,
      defaultRole: room.defaultRole,
      updatedAt: serverTimestamp(),
    };
    if (room.topic) payload.topic = room.topic.slice(0, 300);
    if (room.accessPin && room.accessPin.trim()) {
      payload.accessPin = room.accessPin.trim().slice(0, 32);
    } else if (snap.exists()) {
      payload.accessPin = deleteField();
    }
    if (!snap.exists()) {
      payload.createdAt = serverTimestamp();
      await setDoc(ref, payload);
    } else {
      payload.createdAt = snap.data().createdAt || serverTimestamp();
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertRoomOwnerMemberCloud(roomId: string, user: User): Promise<void> {
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeMember = user.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `rooms/${safeRoom}/members/${safeMember}`;
  const ref = doc(db, 'rooms', safeRoom, 'members', safeMember);
  try {
    const snap = await getDoc(ref);
    const existingData = snap.exists() ? snap.data() : null;
    const existingRole = existingData && typeof existingData.role === 'string' ? existingData.role : null;
    const keepWriteRole =
      existingRole === 'owner' || existingRole === 'editor' || existingRole === 'guest_admin'
        ? existingRole
        : 'guest_admin';
    await setDoc(
      ref,
      {
        uid: safeMember,
        name: (user.displayName || user.email?.split('@')[0] || 'Owner').slice(0, 160),
        email: (user.email || '').slice(0, 320),
        channel: 'google',
        role: keepWriteRole,
        status: 'online',
        color: '#0284c7',
        joinedAt: existingData && typeof existingData.joinedAt === 'number' ? existingData.joinedAt : Date.now(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Ensures the room document (with ownerId == uid) and the owner's `/rooms/{roomId}/members/{uid}` document
 * are written sequentially BEFORE activating subcollection `onSnapshot` listeners.
 */
export async function saveOwnedRoomWithMemberCloud(room: CollabRoom, user: User): Promise<void> {
  const normalizedRoom: CollabRoom = {
    ...room,
    ownerUid: user.uid,
    ownerEmail: user.email || room.ownerEmail,
    ownerName: user.displayName || room.ownerName || 'Owner',
  };
  await saveCollabRoomCloud(normalizedRoom);
  await upsertRoomOwnerMemberCloud(normalizedRoom.id, user);
}

export interface VerifiedRoomCheckResult {
  eligibility: RoomEligibilityResult;
  room: CollabRoom | null;
}

/**
 * Verifies `/rooms/{roomId}` exists and the signed-in user is either the room owner or a confirmed member
 * (or self-joins when entering via an explicit invite link to an existing room) BEFORE subscribing to
 * `/members`, `/messages`, `/checkpoints`, or `/live_state`.
 */
export async function verifyAndPrepareRoomSubscriptionCloud(
  roomId: string,
  user: User,
  joinedViaLink: boolean
): Promise<VerifiedRoomCheckResult> {
  if (!isValidFirestoreRoomId(roomId)) {
    return {
      eligibility: evaluateRoomSubscriptionEligibility({
        roomExists: false,
        currentUid: user.uid,
        memberExists: false,
        joinedViaLink,
      }),
      room: null,
    };
  }

  const safeRoom = roomId.trim().slice(0, 128);
  const roomSnap = await getDoc(doc(db, 'rooms', safeRoom));
  if (!roomSnap.exists()) {
    return {
      eligibility: evaluateRoomSubscriptionEligibility({
        roomExists: false,
        currentUid: user.uid,
        memberExists: false,
        joinedViaLink,
      }),
      room: null,
    };
  }

  const roomData = roomSnap.data();
  const roomOwnerUid = roomData.ownerUid ? String(roomData.ownerUid) : undefined;
  const roomOwnerId = roomData.ownerId ? String(roomData.ownerId) : undefined;
  const room: CollabRoom = {
    id: roomSnap.id,
    name: String(roomData.name || roomSnap.id),
    topic: roomData.topic ? String(roomData.topic) : undefined,
    ownerUid: roomOwnerUid || roomOwnerId || '',
    ownerEmail: String(roomData.ownerEmail || ''),
    ownerName: String(roomData.ownerName || ''),
    maxParticipants: Number(roomData.maxParticipants || 10),
    requireLogin: roomData.requireLogin !== false,
    defaultRole: (roomData.defaultRole || 'viewer') as RoleType,
    accessPin: roomData.accessPin ? String(roomData.accessPin) : undefined,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const memberSnap = await getDoc(doc(db, 'rooms', safeRoom, 'members', user.uid));
  const memberData = memberSnap.exists() ? memberSnap.data() : null;

  const eligibility = evaluateRoomSubscriptionEligibility({
    roomExists: true,
    roomOwnerUid,
    roomOwnerId,
    currentUid: user.uid,
    memberExists: memberSnap.exists(),
    memberStatus: memberData?.status ? String(memberData.status) : null,
    memberRole: memberData?.role ? String(memberData.role) : null,
    joinedViaLink,
  });

  if (!eligibility.allowed) {
    return { eligibility, room: null };
  }

  if (eligibility.needsOwnerMemberBootstrap) {
    await upsertRoomOwnerMemberCloud(safeRoom, user);
  } else if (eligibility.needsSelfJoinBootstrap) {
    await joinRoomMemberIfAbsentCloud(safeRoom, {
      id: user.uid,
      uid: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'Invitado',
      email: user.email || '',
      channel: 'google',
      role: 'viewer',
      status: 'online',
      joinedAt: Date.now(),
      color: '#0284c7',
    });
  }

  return { eligibility, room };
}

export async function fetchOwnedRoomsOnceCloud(ownerUid: string): Promise<CollabRoom[]> {
  if (!auth.currentUser) return [];
  const q = query(collection(db, 'rooms'), where('ownerUid', '==', ownerUid), limit(10));
  const snap = await getDocs(q);
  const out: CollabRoom[] = [];
  snap.forEach((d) => {
    const data = d.data();
    out.push({
      id: d.id,
      name: String(data.name || d.id),
      topic: data.topic ? String(data.topic) : undefined,
      ownerUid: String(data.ownerUid || data.ownerId || ownerUid),
      ownerEmail: String(data.ownerEmail || ''),
      ownerName: String(data.ownerName || ''),
      maxParticipants: Number(data.maxParticipants || 10),
      requireLogin: data.requireLogin !== false,
      defaultRole: (data.defaultRole || 'viewer') as RoleType,
      accessPin: data.accessPin ? String(data.accessPin) : undefined,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  });
  return out;
}

export async function deleteCollabRoomCloud(roomId: string): Promise<void> {
  const safeId = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `rooms/${safeId}`;
  try {
    await deleteDoc(doc(db, 'rooms', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeOwnedRoomsCloud(
  ownerUid: string,
  onRooms: (rooms: CollabRoom[]) => void
): () => void {
  if (!auth.currentUser) return () => {};
  const q = query(collection(db, 'rooms'), where('ownerUid', '==', ownerUid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const out: CollabRoom[] = [];
      snap.forEach((d) => {
        const data = d.data();
        out.push({
          id: d.id,
          name: String(data.name || d.id),
          topic: data.topic ? String(data.topic) : undefined,
          ownerUid: String(data.ownerUid || data.ownerId || ownerUid),
          ownerEmail: String(data.ownerEmail || ''),
          ownerName: String(data.ownerName || ''),
          maxParticipants: Number(data.maxParticipants || 10),
          requireLogin: data.requireLogin !== false,
          defaultRole: (data.defaultRole || 'viewer') as RoleType,
          accessPin: data.accessPin ? String(data.accessPin) : undefined,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      });
      onRooms(out);
    },
    (err) => console.warn('Rooms listener paused:', err)
  );
}

export function subscribeRoomDocCloud(
  roomId: string,
  onRoom: (room: CollabRoom | null) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!auth.currentUser) return () => {};
  const safeId = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return onSnapshot(
    doc(db, 'rooms', safeId),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      const data = snap.data();
      onRoom({
        id: snap.id,
        name: String(data.name || snap.id),
        topic: data.topic ? String(data.topic) : undefined,
        ownerUid: String(data.ownerUid || data.ownerId || ''),
        ownerEmail: String(data.ownerEmail || ''),
        ownerName: String(data.ownerName || ''),
        maxParticipants: Number(data.maxParticipants || 10),
        requireLogin: data.requireLogin !== false,
        defaultRole: (data.defaultRole || 'viewer') as RoleType,
        accessPin: data.accessPin ? String(data.accessPin) : undefined,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('Active room doc listener paused:', err);
    }
  );
}

export async function upsertRoomMemberCloud(roomId: string, member: Collaborator): Promise<void> {
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeMember = (member.uid || member.id).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `rooms/${safeRoom}/members/${safeMember}`;
  const ref = doc(db, 'rooms', safeRoom, 'members', safeMember);
  try {
    const payload: Record<string, unknown> = {
      uid: safeMember,
      name: (member.name || 'Guest').slice(0, 160),
      email: (member.email || '').slice(0, 320),
      role: member.role,
      status: member.status,
      color: member.color || '#0284c7',
      joinedAt: member.joinedAt || Date.now(),
      updatedAt: serverTimestamp(),
    };
    if (member.phone) payload.phone = member.phone.slice(0, 40);
    if (member.channel) payload.channel = member.channel;
    if (member.verifyCode) payload.verifyCode = member.verifyCode.slice(0, 24);
    await setDoc(ref, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function joinRoomMemberIfAbsentCloud(
  roomId: string,
  member: Collaborator
): Promise<void> {
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeMember = (member.uid || member.id).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `rooms/${safeRoom}/members/${safeMember}`;
  const ref = doc(db, 'rooms', safeRoom, 'members', safeMember);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return;
    }
    await setDoc(ref, {
      uid: safeMember,
      name: (member.name || 'Invitado').slice(0, 160),
      email: (member.email || '').slice(0, 320),
      channel: member.channel || 'google',
      role: 'viewer',
      status: 'online',
      color: member.color || '#0284c7',
      joinedAt: member.joinedAt || Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRoomMemberCloud(roomId: string, memberId: string): Promise<void> {
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeMember = memberId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `rooms/${safeRoom}/members/${safeMember}`;
  try {
    await deleteDoc(doc(db, 'rooms', safeRoom, 'members', safeMember));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeRoomMembersCloud(
  roomId: string,
  onMembers: (list: Collaborator[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!auth.currentUser) return () => {};
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const q = query(collection(db, 'rooms', safeRoom, 'members'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list: Collaborator[] = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({
          id: d.id,
          uid: String(data.uid || d.id),
          name: String(data.name || 'Guest'),
          email: String(data.email || ''),
          phone: data.phone ? String(data.phone) : undefined,
          channel: (data.channel || 'google') as 'email' | 'whatsapp' | 'google',
          role: (data.role === 'owner' ? 'guest_admin' : data.role || 'viewer') as RoleType,
          status: (data.status || 'pending') as Collaborator['status'],
          verifyCode: data.verifyCode ? String(data.verifyCode) : undefined,
          color: String(data.color || '#0284c7'),
          joinedAt: Number(data.joinedAt || Date.now()),
        });
      });
      onMembers(list);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('Room members listener paused:', err);
    }
  );
}

// ---------- Team Chat & Live Admin Screen Mirror ----------

export async function sendTeamChatMessageCloud(roomId: string, msg: TeamChatMessage): Promise<void> {
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeMsgId = msg.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `rooms/${safeRoom}/messages/${safeMsgId}`;
  try {
    const cleanAttachments = (msg.attachments || []).map((a) => ({
      id: a.id,
      name: a.name.slice(0, 160),
      mimeType: a.mimeType.slice(0, 100),
      size: a.size,
      kind: a.kind,
      inlinePreview: a.inlinePreview ? a.inlinePreview.slice(0, 32000) : '',
    }));
    await setDoc(doc(db, 'rooms', safeRoom, 'messages', safeMsgId), {
      id: safeMsgId,
      roomId: safeRoom,
      senderUid: msg.senderUid,
      senderName: (msg.senderName || 'User').slice(0, 120),
      senderEmail: (msg.senderEmail || '').slice(0, 320),
      senderRole: msg.senderRole,
      text: msg.text.slice(0, 16000),
      attachments: cleanAttachments,
      clientCreatedAt: msg.createdAt,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTeamChatMessageCloud(
  roomId: string,
  messageId: string
): Promise<void> {
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeMsgId = messageId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `rooms/${safeRoom}/messages/${safeMsgId}`;
  try {
    await deleteDoc(doc(db, 'rooms', safeRoom, 'messages', safeMsgId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTeamChatCheckpointCloud(
  roomId: string,
  cp: TeamChatCheckpoint,
  createdByUid: string
): Promise<void> {
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeCpId = cp.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `rooms/${safeRoom}/checkpoints/${safeCpId}`;
  try {
    const cleanMessages = cp.messages.slice(-150).map((m) => ({
      id: m.id.slice(0, 128),
      roomId: safeRoom,
      senderUid: m.senderUid,
      senderName: (m.senderName || 'User').slice(0, 120),
      senderRole: m.senderRole,
      text: m.text.slice(0, 4000),
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
    }));
    await setDoc(doc(db, 'rooms', safeRoom, 'checkpoints', safeCpId), {
      id: safeCpId,
      roomId: safeRoom,
      createdByUid,
      label: (cp.label || 'Checkpoint').slice(0, 160),
      messageCount: cp.messageCount,
      messages: cleanMessages,
      clientCreatedAt: cp.createdAt,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeTeamChatCheckpointsCloud(
  roomId: string,
  onCheckpoints: (cps: TeamChatCheckpoint[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!auth.currentUser) return () => {};
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const q = query(
    collection(db, 'rooms', safeRoom, 'checkpoints'),
    orderBy('clientCreatedAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const out: TeamChatCheckpoint[] = [];
      snap.forEach((d) => {
        const data = d.data();
        out.push({
          id: d.id,
          roomId: String(data.roomId || safeRoom),
          label: String(data.label || 'Checkpoint'),
          messageCount: Number(data.messageCount || 0),
          messages: Array.isArray(data.messages) ? (data.messages as TeamChatMessage[]) : [],
          createdAt: Number(data.clientCreatedAt || Date.now()),
        });
      });
      onCheckpoints(out);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('Team checkpoints listener paused:', err);
    }
  );
}

export function subscribeTeamChatCloud(
  roomId: string,
  onMessages: (msgs: TeamChatMessage[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!auth.currentUser) return () => {};
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const q = query(
    collection(db, 'rooms', safeRoom, 'messages'),
    orderBy('clientCreatedAt', 'asc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const out: TeamChatMessage[] = [];
      snap.forEach((d) => {
        const data = d.data();
        out.push({
          id: d.id,
          roomId: String(data.roomId || safeRoom),
          senderUid: String(data.senderUid || ''),
          senderName: String(data.senderName || 'User'),
          senderEmail: data.senderEmail ? String(data.senderEmail) : undefined,
          senderRole: (data.senderRole === 'owner' ? 'guest_admin' : data.senderRole || 'viewer') as RoleType,
          text: String(data.text || ''),
          attachments: Array.isArray(data.attachments) ? data.attachments : [],
          createdAt: Number(data.clientCreatedAt || Date.now()),
          updatedAt: Number(data.clientCreatedAt || Date.now()),
        });
      });
      onMessages(out);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('Team chat listener paused:', err);
    }
  );
}

export async function publishRoomLiveStateCloud(state: RoomLiveScreenState): Promise<void> {
  const safeRoom = state.roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `rooms/${safeRoom}/live_state/current`;
  try {
    await setDoc(doc(db, 'rooms', safeRoom, 'live_state', 'current'), {
      roomId: safeRoom,
      adminUid: state.adminUid,
      adminName: (state.adminName || 'Admin').slice(0, 120),
      activeSection: state.activeSection || 'collab',
      activeSummary: (state.activeSummary || '').slice(0, 300),
      boardCards: (state.boardCards || []).slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeRoomLiveStateCloud(
  roomId: string,
  onState: (state: RoomLiveScreenState | null) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!auth.currentUser) return () => {};
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return onSnapshot(
    doc(db, 'rooms', safeRoom, 'live_state', 'current'),
    (snap) => {
      if (!snap.exists()) {
        onState(null);
        return;
      }
      const data = snap.data();
      onState({
        roomId: safeRoom,
        adminUid: String(data.adminUid || ''),
        adminName: String(data.adminName || ''),
        activeSection: (data.activeSection || 'collab') as RoomLiveScreenState['activeSection'],
        activeSummary: String(data.activeSummary || ''),
        boardCards: Array.isArray(data.boardCards) ? data.boardCards : [],
        updatedAt: Date.now(),
      });
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('Room live state listener paused:', err);
    }
  );
}

// ---------- Ephemeral WebRTC Video/Audio Signaling ----------

export async function sendRoomSignalCloud(
  roomId: string,
  signalId: string,
  senderUid: string,
  senderName: string,
  kind: 'offer' | 'answer' | 'ice' | 'hangup',
  payload: Record<string, unknown>
): Promise<void> {
  if (!auth.currentUser) return;
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeSig = signalId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  try {
    await setDoc(doc(db, 'rooms', safeRoom, 'signals', safeSig), {
      senderUid,
      senderName: senderName.slice(0, 120),
      kind,
      payload,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('WebRTC signal skipped:', err);
  }
}

export function subscribeRoomSignalsCloud(
  roomId: string,
  onSignal: (sig: {
    id: string;
    senderUid: string;
    senderName: string;
    kind: 'offer' | 'answer' | 'ice' | 'hangup';
    payload: Record<string, unknown>;
  }) => void
): () => void {
  if (!auth.currentUser) return () => {};
  const safeRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const q = query(collection(db, 'rooms', safeRoom, 'signals'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      snap.docChanges().forEach((ch) => {
        if (ch.type !== 'added') return;
        const data = ch.doc.data();
        onSignal({
          id: ch.doc.id,
          senderUid: String(data.senderUid || ''),
          senderName: String(data.senderName || ''),
          kind: data.kind as 'offer' | 'answer' | 'ice' | 'hangup',
          payload: (data.payload || {}) as Record<string, unknown>,
        });
      });
    },
    (err) => console.warn('WebRTC signals listener paused:', err)
  );
}

