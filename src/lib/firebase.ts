import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
  browserLocalPersistence,
  setPersistence
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  Firestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  onSnapshot,
  getDocs,
  runTransaction,
  getDocFromServer
} from 'firebase/firestore';
import firebaseConfigData from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  READ = 'read',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  BATCH = 'batch',
  TRANSACTION = 'transaction'
}

export interface FirestoreSecurityError {
  isSecurityError: boolean;
  message: string;
  code?: string;
  operation?: OperationType;
  path?: string;
}

export function handleFirestoreError(
  error: unknown,
  operation: OperationType,
  path?: string
): FirestoreSecurityError {
  const err = error as { code?: string; message?: string };
  const isSecurity = Boolean(
    err?.code === 'permission-denied' ||
    err?.message?.toLowerCase().includes('permission') ||
    err?.message?.toLowerCase().includes('insufficient permissions')
  );

  const customError: FirestoreSecurityError = {
    isSecurityError: isSecurity,
    code: err?.code,
    message: err?.message || 'Database error occurred',
    operation,
    path
  };

  console.error(`[Firestore ${operation.toUpperCase()} Error]`, {
    path,
    code: err?.code,
    message: err?.message
  });

  return customError;
}

// Initialize Firebase App
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfigData);

// Initialize Firebase Auth
export const auth = getAuth(app);
try {
  setPersistence(auth, browserLocalPersistence).catch(() => {});
} catch {
  // Ignore in environments where setPersistence isn't needed
}

// Google Auth Provider
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

// Initialize Firestore with configured databaseId (or default database)
// Auto-detect long polling prevents WebChannel hangs in iframe/proxy/restricted networks
const firestoreDbId =
  firebaseConfigData.firestoreDatabaseId && firebaseConfigData.firestoreDatabaseId.trim() !== ''
    ? firebaseConfigData.firestoreDatabaseId
    : undefined;

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      experimentalAutoDetectLongPolling: true
    },
    firestoreDbId
  );
} catch {
  firestoreInstance = firestoreDbId ? getFirestore(app, firestoreDbId) : getFirestore(app);
}
export const db: Firestore = firestoreInstance;

export const isFirebaseConfigured = Boolean(
  firebaseConfigData.apiKey && firebaseConfigData.projectId
);

// Validate connection to Firestore on initialization
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('the client is offline')) {
      console.warn(
        '[Firestore] Backend unreachable right now; continuing with local cache until connection resumes.'
      );
    }
  }
}
if (isFirebaseConfigured) {
  testConnection();
}

/**
 * Sign in with OAuth (Google) using configured Firebase credentials.
 * Ensures browserLocalPersistence is active and opens the OAuth provider flow.
 */
export async function signInWithOAuth(options: { provider?: 'google' | string } = { provider: 'google' }) {
  try {
    await setPersistence(auth, browserLocalPersistence).catch(() => {});
    const result = await signInWithPopup(auth, googleProvider);
    return {
      data: {
        user: result.user,
        session: { user: result.user }
      },
      error: null
    };
  } catch (err: unknown) {
    const error = err as { code?: string; message?: string };
    if (
      error.code === 'auth/popup-blocked' ||
      error.code === 'auth/cancelled-popup-request' ||
      error.code === 'auth/popup-closed-by-user'
    ) {
      console.warn('[Firebase Auth] OAuth popup blocked or closed by browser in iframe environment:', error.code);
    } else {
      console.warn('[Firebase Auth] OAuth sign-in notice:', error.message || error.code);
    }
    return { data: null, error };
  }
}

/**
 * Trigger Google Sign-In via popup (alias for OAuth flow)
 */
export async function signInWithGoogle() {
  const { data, error } = await signInWithOAuth({ provider: 'google' });
  return { user: data?.user || null, error };
}

/**
 * Checks Firestore users collection for existing user profile or creates a new one.
 * STRICT RULE: If new user profile is created, wallet_balance MUST strictly be set to 0 (RS 0).
 */
export async function checkOrCreateUserProfile(user: {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
}) {
  const userDocRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userDocRef);
    if (!snap.exists()) {
      const initialName = user.displayName || user.email?.split('@')[0] || `Gamer ${user.uid.slice(0, 5)}`;
      const newProfile = {
        id: user.uid,
        email: user.email || '',
        full_name: initialName,
        phone: '',
        game_uid: '',
        wallet_balance: 0, // STRICT RS 0 RULE: Initial balance is strictly 0 RS
        role: 'user',
        auth_provider: 'google',
        avatar_url: user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(initialName)}`,
        is_banned: false,
        created_at: new Date().toISOString()
      };
      await setDoc(userDocRef, newProfile);
      return { profile: newProfile, isNew: true };
    } else {
      return { profile: snap.data(), isNew: false };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.READ, `users/${user.uid}`);
    throw err;
  }
}

/**
 * Sign out current Firebase user
 */
export async function signOutUser() {
  try {
    await signOut(auth);
    return { success: true };
  } catch (err) {
    console.error('Sign Out Error:', err);
    return { success: false, error: err };
  }
}

export {
  onAuthStateChanged,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  onSnapshot,
  getDocs,
  runTransaction
};
export type { FirebaseUser };
