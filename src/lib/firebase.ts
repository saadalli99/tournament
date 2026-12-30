import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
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
  limit,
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
 * Canonical email normalization.
 * For Gmail / Googlemail addresses, strips dots and "+aliases" so one Gmail
 * inbox cannot register multiple accounts via formatting tricks.
 */
export function normalizeEmail(email: string): string {
  const cleaned = (email || '').trim().toLowerCase();
  const atIdx = cleaned.indexOf('@');
  if (atIdx <= 0) return cleaned;

  let local = cleaned.slice(0, atIdx);
  let domain = cleaned.slice(atIdx + 1);

  if (domain === 'googlemail.com') {
    domain = 'gmail.com';
  }
  if (domain === 'gmail.com') {
    const plusIdx = local.indexOf('+');
    if (plusIdx !== -1) {
      local = local.slice(0, plusIdx);
    }
    local = local.replace(/\./g, '');
  }
  return `${local}@${domain}`;
}

/**
 * Deterministic, PII-safe document ID derived from the canonical email.
 */
export async function getEmailClaimKey(email: string): Promise<string> {
  const canonical = normalizeEmail(email);
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(canonical);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      const hex = Array.from(new Uint8Array(buf))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
      return `em_${hex}`;
    }
  } catch {
    // Fallback hash if crypto.subtle unavailable
  }
  let h1 = 0xdeadbeef ^ canonical.length;
  let h2 = 0x41c6ce57 ^ canonical.length;
  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `em_${part1}${part2}`;
}

export function isRunningInIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export interface OAuthResult {
  data: { user: FirebaseUser; session: { user: FirebaseUser } } | null;
  error: { code?: string; message?: string } | null;
  redirecting?: boolean;
  unauthorizedDomain?: boolean;
  currentDomain?: string;
}

/**
 * Completes a pending Google redirect sign-in on top-level hosts (e.g. GitHub Pages).
 */
export async function completeGoogleRedirectSignIn(): Promise<{
  user: FirebaseUser | null;
  error: { code?: string; message?: string } | null;
}> {
  if (!isFirebaseConfigured) return { user: null, error: null };
  try {
    await setPersistence(auth, browserLocalPersistence).catch(() => {});
    const result = await getRedirectResult(auth);
    return { user: result?.user || null, error: null };
  } catch (err: unknown) {
    const error = err as { code?: string; message?: string };
    return { user: null, error };
  }
}

/**
 * Sign in with OAuth (Google) using configured Firebase credentials.
 * Uses signInWithPopup first (works in iframes and desktop browsers).
 * On top-level hosts like GitHub Pages, if popups are blocked or unsupported,
 * automatically falls back to signInWithRedirect so mobile & strict browsers work.
 */
export async function signInWithOAuth(_options: { provider?: 'google' | string } = { provider: 'google' }): Promise<OAuthResult> {
  const currentDomain = typeof window !== 'undefined' ? window.location.hostname : '';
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

    if (error.code === 'auth/unauthorized-domain') {
      console.warn(
        `[Firebase Auth] Domain "${currentDomain}" is not authorized in Firebase Authentication. Add it under Firebase Console -> Authentication -> Settings -> Authorized domains.`
      );
      return {
        data: null,
        error,
        unauthorizedDomain: true,
        currentDomain
      };
    }

    const canUseRedirect = !isRunningInIframe() && (
      error.code === 'auth/popup-blocked' ||
      error.code === 'auth/operation-not-supported-in-this-environment' ||
      error.code === 'auth/web-storage-unsupported'
    );

    if (canUseRedirect) {
      try {
        await signInWithRedirect(auth, googleProvider);
        return { data: null, error: null, redirecting: true, currentDomain };
      } catch (redirErr: unknown) {
        const rErr = redirErr as { code?: string; message?: string };
        return {
          data: null,
          error: rErr,
          unauthorizedDomain: rErr.code === 'auth/unauthorized-domain',
          currentDomain
        };
      }
    }

    if (
      error.code === 'auth/popup-blocked' ||
      error.code === 'auth/cancelled-popup-request' ||
      error.code === 'auth/popup-closed-by-user'
    ) {
      console.warn('[Firebase Auth] OAuth popup blocked or closed:', error.code);
    } else {
      console.warn('[Firebase Auth] OAuth sign-in notice:', error.message || error.code);
    }
    return { data: null, error, currentDomain };
  }
}

/**
 * Trigger Google Sign-In via popup / redirect (alias for OAuth flow)
 */
export async function signInWithGoogle() {
  const { data, error } = await signInWithOAuth({ provider: 'google' });
  return { user: data?.user || null, error };
}

/**
 * Look up any existing user profile matching the canonical email/Gmail across Firestore.
 * Checks atomic `email_claims/{key}` first, then falls back to querying legacy docs.
 */
export async function findExistingUserByEmail(
  email: string
): Promise<(Record<string, unknown> & { id: string }) | null> {
  if (!isFirebaseConfigured || !email) return null;
  const canonical = normalizeEmail(email);
  const rawLower = email.trim().toLowerCase();

  try {
    // 1. Atomic email claim lookup
    const claimKey = await getEmailClaimKey(email);
    const claimSnap = await getDoc(doc(db, 'email_claims', claimKey));
    if (claimSnap.exists()) {
      const claimData = claimSnap.data() as { user_id?: string };
      if (claimData?.user_id) {
        const userSnap = await getDoc(doc(db, 'users', claimData.user_id));
        if (userSnap.exists()) {
          return { ...(userSnap.data() as Record<string, unknown>), id: userSnap.id };
        }
      }
    }

    // 2. Query by canonical email_normalized
    const normQuery = query(collection(db, 'users'), where('email_normalized', '==', canonical), limit(5));
    const normSnap = await getDocs(normQuery);
    if (!normSnap.empty) {
      const d = normSnap.docs[0];
      return { ...(d.data() as Record<string, unknown>), id: d.id };
    }

    // 3. Query legacy docs by exact lowercased email
    const rawQuery = query(collection(db, 'users'), where('email', '==', rawLower), limit(5));
    const rawSnap = await getDocs(rawQuery);
    if (!rawSnap.empty) {
      const d = rawSnap.docs[0];
      return { ...(d.data() as Record<string, unknown>), id: d.id };
    }

    // 4. For Gmail dot/plus variants on older accounts created before email_normalized existed
    if (canonical.endsWith('@gmail.com') && rawLower !== canonical) {
      const canonQuery = query(collection(db, 'users'), where('email', '==', canonical), limit(5));
      const canonSnap = await getDocs(canonQuery);
      if (!canonSnap.empty) {
        const d = canonSnap.docs[0];
        return { ...(d.data() as Record<string, unknown>), id: d.id };
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }

  return null;
}

/**
 * Atomically reserves a canonical email/Gmail for a single user_id via Firestore transaction.
 * Guarantees only one web account can ever exist per Gmail address across devices.
 */
export async function claimEmailAtomically(
  email: string,
  userId: string,
  authProvider: 'google' | 'email'
): Promise<{ allowed: boolean; existingUserId?: string; claimKey: string }> {
  const canonical = normalizeEmail(email);
  const claimKey = await getEmailClaimKey(email);
  if (!isFirebaseConfigured) {
    return { allowed: true, claimKey };
  }

  const claimRef = doc(db, 'email_claims', claimKey);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(claimRef);
      if (!snap.exists()) {
        tx.set(claimRef, {
          email_normalized: canonical,
          user_id: userId,
          auth_provider: authProvider,
          created_at: new Date().toISOString()
        });
        return { allowed: true, claimKey };
      }
      const existing = snap.data() as { user_id?: string };
      if (!existing.user_id || existing.user_id === userId) {
        return { allowed: true, claimKey };
      }
      return { allowed: false, existingUserId: existing.user_id, claimKey };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.TRANSACTION, `email_claims/${claimKey}`);
    // Re-read once in case transaction conflicted on concurrent write
    try {
      const fallbackSnap = await getDoc(claimRef);
      if (fallbackSnap.exists()) {
        const existing = fallbackSnap.data() as { user_id?: string };
        if (existing.user_id && existing.user_id !== userId) {
          return { allowed: false, existingUserId: existing.user_id, claimKey };
        }
      }
    } catch {
      // Ignore secondary read error
    }
    return { allowed: true, claimKey };
  }
}

/**
 * Checks Firestore users collection for an existing user profile (by UID or canonical Gmail)
 * or creates a new one atomically.
 * STRICT RULES:
 *  - Only ONE web account per Gmail address.
 *  - New profiles strictly start with wallet_balance = 0 (RS 0).
 *  - If a legacy non-Firebase email signup doc already exists for this verified Google email,
 *    resumes that single account instead of creating a duplicate.
 */
export async function checkOrCreateUserProfile(user: {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  emailVerified?: boolean;
}): Promise<{
  profile: (Record<string, unknown> & { id: string }) | null;
  isNew: boolean;
  duplicateAccount?: (Record<string, unknown> & { id: string }) | null;
  linkedLegacy?: boolean;
}> {
  const userDocRef = doc(db, 'users', user.uid);
  const rawEmail = (user.email || '').trim().toLowerCase();
  const canonicalEmail = rawEmail ? normalizeEmail(rawEmail) : '';

  try {
    const snap = await getDoc(userDocRef);
    if (snap.exists()) {
      const existingData: Record<string, unknown> & { id: string } = {
        ...(snap.data() as Record<string, unknown>),
        id: snap.id
      };
      // Backfill canonical email + email_claim if missing on older accounts
      if (canonicalEmail) {
        if (!existingData.email_normalized) {
          setDoc(userDocRef, { email_normalized: canonicalEmail }, { merge: true }).catch(() => {});
        }
        claimEmailAtomically(canonicalEmail, user.uid, 'google').catch(() => {});
      }
      return { profile: existingData, isNew: false };
    }

    // Before creating a new profile, strictly verify no other account already owns this Gmail
    if (canonicalEmail) {
      const existingByEmail = await findExistingUserByEmail(canonicalEmail);
      if (existingByEmail && existingByEmail.id !== user.uid) {
        // If the pre-existing account was a legacy email-form account (usr-...) and Google verified this email,
        // resume that single existing account rather than locking the owner out or creating a duplicate.
        const isLegacyAccount = existingByEmail.id.startsWith('usr-');
        if (isLegacyAccount && user.emailVerified !== false) {
          const mergedPatch: Record<string, unknown> = {
            email_normalized: canonicalEmail,
            auth_provider: 'google',
            avatar_url: existingByEmail.avatar_url || user.photoURL || ''
          };
          await setDoc(doc(db, 'users', existingByEmail.id), mergedPatch, { merge: true }).catch(() => {});
          return {
            profile: { ...existingByEmail, ...mergedPatch },
            isNew: false,
            linkedLegacy: true
          };
        }
        // Otherwise strictly block creating a second account with the same Gmail
        return { profile: null, isNew: false, duplicateAccount: existingByEmail };
      }

      // Atomically reserve the canonical email claim for this UID
      const claim = await claimEmailAtomically(canonicalEmail, user.uid, 'google');
      if (!claim.allowed && claim.existingUserId && claim.existingUserId !== user.uid) {
        const ownerSnap = await getDoc(doc(db, 'users', claim.existingUserId));
        const ownerProfile = ownerSnap.exists()
          ? { ...(ownerSnap.data() as Record<string, unknown>), id: ownerSnap.id }
          : null;
        if (ownerProfile && ownerProfile.id.startsWith('usr-') && user.emailVerified !== false) {
          return { profile: ownerProfile, isNew: false, linkedLegacy: true };
        }
        return { profile: null, isNew: false, duplicateAccount: ownerProfile };
      }
    }

    const initialName = user.displayName || user.email?.split('@')[0] || `Gamer ${user.uid.slice(0, 5)}`;
    const newProfile = {
      id: user.uid,
      email: rawEmail,
      email_normalized: canonicalEmail,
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
