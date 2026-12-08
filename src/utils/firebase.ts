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
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentChange,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AuthSession, StoreName } from '../types';
import {
  getRecordTimestamp,
  sanitizeForFirestorePayload,
  toSafeFirestoreDocId,
  type CloudWorkspaceRecord,
} from './sync';

const app = initializeApp(firebaseConfig);
const configuredDbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db = configuredDbId ? getFirestore(app, configuredDbId) : getFirestore(app);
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
