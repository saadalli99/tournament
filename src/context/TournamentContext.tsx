import React, { createContext, useContext, useState, useEffect, ReactNode, useMemo, useRef } from 'react';
import {
  UserProfile,
  Tournament,
  TournamentRegistration,
  DepositRequest,
  WithdrawalRequest,
  TopUpOrder,
  TopUpItem,
  PaymentGateway,
  GameTitle,
  MatchMode,
  UserLastState
} from '../types';
import { INITIAL_TOURNAMENTS, FREEFIRE_BANNER, PUBG_BANNER } from '../lib/initialData';
import {
  auth,
  db,
  signInWithOAuth as firebaseSignInWithOAuth,
  completeGoogleRedirectSignIn,
  checkOrCreateUserProfile,
  findExistingUserByEmail,
  claimEmailAtomically,
  normalizeEmail,
  signOutUser,
  onAuthStateChanged,
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  onSnapshot,
  handleFirestoreError,
  OperationType,
  isFirebaseConfigured
} from '../lib/firebase';
import { deleteDoc, limit } from 'firebase/firestore';
import {
  getSupabaseConfig,
  fetchSupabaseData,
  upsertSupabaseProfile,
  updateSupabaseProfile,
  upsertSupabaseTournament,
  updateSupabaseTournament,
  deleteSupabaseTournament,
  insertSupabaseRegistration,
  upsertSupabaseDeposit,
  updateSupabaseDeposit,
  upsertSupabaseWithdrawal,
  updateSupabaseWithdrawal,
  upsertSupabaseTopUp,
  updateSupabaseTopUp,
  subscribeToAuthChanges
} from '../lib/supabaseClient';

interface TournamentContextType {
  // Current Auth State
  currentUser: UserProfile | null;
  allUsers: UserProfile[];
  tournaments: Tournament[];
  isGoogleLoading: boolean;
  authReady: boolean;
  
  // Strict User Data Isolation (Guaranteed: User A can NEVER view User B's records)
  myDeposits: DepositRequest[];
  myWithdrawals: WithdrawalRequest[];
  myRegistrations: TournamentRegistration[];
  myTopUpOrders: TopUpOrder[];

  // Administrative Raw Data (Only accessible in secret panel)
  adminDeposits: DepositRequest[];
  adminWithdrawals: WithdrawalRequest[];
  adminTopUpOrders: TopUpOrder[];

  // Admin Security State
  isAdminModalOpen: boolean;
  isAdminUnlocked: boolean;
  adminError: string | null;
  openAdminModal: () => void;
  closeAdminModal: () => void;
  unlockAdmin: (passcode: string) => boolean;
  lockAdmin: () => void;

  // Notification Toast
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Database sync status
  supabaseConnected: boolean;
  refreshSupabaseSync: () => Promise<void>;

  // Cross-session progress save & resume
  saveUserProgress: (partial: Partial<UserLastState>, options?: { immediate?: boolean }) => void;

  // Real Google Sign-In & Dual Auth Operations
  signInWithOAuth: (options?: { provider?: string }) => Promise<{
    success: boolean;
    isNewUser?: boolean;
    fallbackNeeded?: boolean;
    unauthorizedDomain?: boolean;
    currentDomain?: string;
    redirecting?: boolean;
    duplicateBlocked?: boolean;
    message: string;
    user?: UserProfile;
  }>;
  loginWithRealGoogle: () => Promise<{ success: boolean; fallbackNeeded?: boolean; unauthorizedDomain?: boolean; currentDomain?: string; message: string }>;
  login: (email: string) => Promise<{ success: boolean; message: string }>;
  signup: (data: { email: string; full_name: string; phone: string; game_uid: string }) => Promise<{ success: boolean; message: string }>;
  loginWithGoogle: (googleAccount: { email: string; name: string; avatarUrl?: string }) => { success: boolean; isNewUser: boolean; message: string };
  updateUserProfile: (data: { phone?: string; game_uid?: string; full_name?: string }) => Promise<void>;
  logout: () => Promise<void>;

  // Financial Checks & Actions
  checkSufficientBalance: (requiredAmount: number) => { sufficient: boolean; missing: number; currentBalance: number };
  submitDeposit: (gateway: PaymentGateway, amount: number, trxId: string, screenshotUrl: string) => Promise<{ success: boolean; message: string }>;
  submitWithdrawal: (accountTitle: string, accountNumber: string, method: PaymentGateway, amount: number) => Promise<{ success: boolean; message: string }>;
  joinTournament: (tournamentId: string) => Promise<{ success: boolean; message: string }>;
  buyTopUp: (item: TopUpItem, gameUid: string) => Promise<{ success: boolean; message: string }>;

  // Admin Management Actions
  approveDeposit: (depositId: string) => Promise<void>;
  rejectDeposit: (depositId: string, note?: string) => Promise<void>;
  approveWithdrawal: (withdrawalId: string) => Promise<void>;
  rejectAndRefundWithdrawal: (withdrawalId: string) => Promise<void>;
  createTournament: (data: {
    title: string;
    game: GameTitle;
    mode: MatchMode;
    map: string;
    entry_fee: number;
    prize_pool: number;
    per_kill_reward: number;
    max_slots: number;
    match_time: string;
    banner_url?: string;
  }) => Promise<void>;
  updateTournamentRoom: (tournamentId: string, roomId: string, roomPassword: string) => Promise<void>;
  deleteTournament: (tournamentId: string) => Promise<void>;
  updateTopUpStatus: (orderId: string, status: 'COMPLETED' | 'REJECTED') => Promise<void>;
  adjustUserBalance: (userId: string, deltaAmount: number, reason?: string) => Promise<void>;
  toggleBanUser: (userId: string) => Promise<void>;
  resetAllData: () => void;
}

const TournamentContext = createContext<TournamentContextType | undefined>(undefined);

const STORAGE_KEY = 'netflix_tournament_v4_data';

// Legacy demo/sample ID guard — strips any leftover fake records automatically
function isDemoId(id?: string | null): boolean {
  if (!id) return false;
  return (
    id.startsWith('usr-demo') ||
    id.startsWith('dep-sample') ||
    id.startsWith('wth-sample') ||
    id === 'reg-01'
  );
}

function sanitizeTournament(t: Tournament): Tournament {
  const defaultBanner = t.game === 'Free Fire' ? FREEFIRE_BANNER : PUBG_BANNER;
  return {
    ...t,
    banner_url:
      !t.banner_url || t.banner_url.startsWith('/src/assets/') ? defaultBanner : t.banner_url,
    registered_players: Array.isArray(t.registered_players)
      ? Array.from(new Set(t.registered_players.filter(pid => Boolean(pid) && !isDemoId(pid))))
      : []
  };
}

function dedupeById<T extends { id?: string }>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    if (!item || !item.id || isDemoId(item.id)) continue;
    map.set(item.id, item);
  }
  return Array.from(map.values());
}

export const TournamentProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [authReady, setAuthReady] = useState<boolean>(() => !isFirebaseConfigured);
  const [supabaseConnected, setSupabaseConnected] = useState<boolean>(() => getSupabaseConfig().isConnected);

  // Load persisted real user accounts only (zero demo accounts)
  const [allUsers, setAllUsers] = useState<UserProfile[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_users');
      if (!saved) return [];
      const parsed = JSON.parse(saved) as UserProfile[];
      return Array.isArray(parsed) ? dedupeById(parsed) : [];
    } catch {
      return [];
    }
  });

  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_auth_id');
      return saved && !isDemoId(saved) ? saved : null;
    } catch {
      return null;
    }
  });

  const [tournaments, setTournaments] = useState<Tournament[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_tournaments');
      if (!saved) return INITIAL_TOURNAMENTS;
      const parsed = JSON.parse(saved) as Tournament[];
      return Array.isArray(parsed) && parsed.length > 0
        ? dedupeById(parsed.map(sanitizeTournament))
        : INITIAL_TOURNAMENTS;
    } catch {
      return INITIAL_TOURNAMENTS;
    }
  });

  const [registrations, setRegistrations] = useState<TournamentRegistration[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_registrations');
      if (!saved) return [];
      const parsed = JSON.parse(saved) as TournamentRegistration[];
      return Array.isArray(parsed)
        ? dedupeById(parsed.filter(r => !isDemoId(r.user_id)))
        : [];
    } catch {
      return [];
    }
  });

  const [deposits, setDeposits] = useState<DepositRequest[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_deposits');
      if (!saved) return [];
      const parsed = JSON.parse(saved) as DepositRequest[];
      return Array.isArray(parsed)
        ? dedupeById(parsed.filter(d => !isDemoId(d.user_id)))
        : [];
    } catch {
      return [];
    }
  });

  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_withdrawals');
      if (!saved) return [];
      const parsed = JSON.parse(saved) as WithdrawalRequest[];
      return Array.isArray(parsed)
        ? dedupeById(parsed.filter(w => !isDemoId(w.user_id)))
        : [];
    } catch {
      return [];
    }
  });

  const [topupOrders, setTopupOrders] = useState<TopUpOrder[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY + '_topups');
      if (!saved) return [];
      const parsed = JSON.parse(saved) as TopUpOrder[];
      return Array.isArray(parsed)
        ? dedupeById(parsed.filter(o => !isDemoId(o.user_id)))
        : [];
    } catch {
      return [];
    }
  });

  // Admin Gate State
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => prev === msg ? null : prev);
    }, 4500);
  };

  // Sync state to LocalStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY + '_users', JSON.stringify(allUsers));
  }, [allUsers]);

  useEffect(() => {
    if (currentUserId) {
      localStorage.setItem(STORAGE_KEY + '_auth_id', currentUserId);
    } else {
      localStorage.removeItem(STORAGE_KEY + '_auth_id');
    }
  }, [currentUserId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY + '_tournaments', JSON.stringify(tournaments));
  }, [tournaments]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY + '_registrations', JSON.stringify(registrations));
  }, [registrations]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY + '_deposits', JSON.stringify(deposits));
  }, [deposits]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY + '_withdrawals', JSON.stringify(withdrawals));
  }, [withdrawals]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY + '_topups', JSON.stringify(topupOrders));
  }, [topupOrders]);

  // Track Firestore seeded state & progress save debounce
  const hasSeededTournaments = useRef(false);
  const progressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingProgressRef = useRef<UserLastState | null>(null);
  const lastPersistedProgressSigRef = useRef<string>('');
  const currentUserIdRef = useRef<string | null>(currentUserId);
  useEffect(() => {
    currentUserIdRef.current = currentUserId;
  }, [currentUserId]);

  const flushProgressToFirestore = (uid: string | null, stateToSave: UserLastState | null) => {
    if (!isFirebaseConfigured || !uid || isDemoId(uid) || !stateToSave) return;
    const sig = `${stateToSave.last_tab}|${stateToSave.last_game_filter}|${stateToSave.last_topup_game || ''}|${Math.round(stateToSave.last_scroll_y / 20)}`;
    if (sig === lastPersistedProgressSigRef.current) return;
    lastPersistedProgressSigRef.current = sig;
    setDoc(doc(db, 'users', uid), { last_state: stateToSave }, { merge: true }).catch(() => {});
  };

  const saveUserProgress = (partial: Partial<UserLastState>, options?: { immediate?: boolean }) => {
    const uid = currentUserIdRef.current;
    const base: UserLastState = pendingProgressRef.current || {
      last_tab: 'tournaments',
      last_game_filter: 'ALL',
      last_scroll_y: 0,
      last_visited_at: new Date().toISOString()
    };
    const next: UserLastState = {
      ...base,
      ...partial,
      last_scroll_y: Math.max(0, Math.min(50000, Math.round(partial.last_scroll_y ?? base.last_scroll_y ?? 0))),
      last_visited_at: new Date().toISOString()
    };
    pendingProgressRef.current = next;

    // Mirror locally for instant zero-flicker restore
    try {
      localStorage.setItem('netflix_tournament_ui_tab', next.last_tab);
      localStorage.setItem('netflix_tournament_ui_filter', next.last_game_filter);
      localStorage.setItem('netflix_tournament_ui_scroll', String(next.last_scroll_y));
      if (next.last_topup_game) {
        localStorage.setItem('netflix_tournament_topup_game', next.last_topup_game);
      }
    } catch {
      // Ignore storage quota errors
    }

    if (!uid || isDemoId(uid)) return;

    // Update cached user object in memory so state stays fresh
    setAllUsers(prev =>
      prev.map(u => (u.id === uid ? { ...u, last_state: next } : u))
    );

    if (progressTimerRef.current) {
      clearTimeout(progressTimerRef.current);
      progressTimerRef.current = null;
    }

    if (options?.immediate) {
      flushProgressToFirestore(uid, next);
    } else {
      progressTimerRef.current = setTimeout(() => {
        flushProgressToFirestore(currentUserIdRef.current, pendingProgressRef.current);
        progressTimerRef.current = null;
      }, 2000);
    }
  };

  // Flush unsaved progress immediately when user closes/leaves tab
  useEffect(() => {
    const handleFlush = () => {
      if (progressTimerRef.current) {
        clearTimeout(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      flushProgressToFirestore(currentUserIdRef.current, pendingProgressRef.current);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') handleFlush();
    };
    window.addEventListener('pagehide', handleFlush);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', handleFlush);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (progressTimerRef.current) {
        clearTimeout(progressTimerRef.current);
      }
    };
  }, []);

  // ==========================================
  // SUPABASE CLOUD SYNC (SAVE & RESUME DATA)
  // ==========================================
  const refreshSupabaseSync = async () => {
    const isConnected = getSupabaseConfig().isConnected;
    setSupabaseConnected(isConnected);
    if (!isConnected) return;

    const remote = await fetchSupabaseData();
    if (!remote) return;

    if (remote.profiles && remote.profiles.length > 0) {
      const cleanProfiles = dedupeById(remote.profiles);
      setAllUsers(prev => {
        const merged = new Map<string, UserProfile>();
        dedupeById(prev).forEach(u => merged.set(u.id, u));
        cleanProfiles.forEach(u => merged.set(u.id, u));
        return Array.from(merged.values());
      });
    }
    if (remote.tournaments && remote.tournaments.length > 0) {
      setTournaments(dedupeById(remote.tournaments.map(sanitizeTournament)));
    }
    if (remote.registrations) {
      setRegistrations(dedupeById(remote.registrations.filter(r => !isDemoId(r.user_id))));
    }
    if (remote.deposits) {
      setDeposits(dedupeById(remote.deposits.filter(d => !isDemoId(d.user_id))));
    }
    if (remote.withdrawals) {
      setWithdrawals(dedupeById(remote.withdrawals.filter(w => !isDemoId(w.user_id))));
    }
    if (remote.topups) {
      setTopupOrders(dedupeById(remote.topups.filter(o => !isDemoId(o.user_id))));
    }
  };

  useEffect(() => {
    refreshSupabaseSync();
    const unsubSupaAuth = subscribeToAuthChanges((_session, supaUser) => {
      if (supaUser) {
        const uid = supaUser.id;
        setCurrentUserId(uid);
        setAllUsers(prev => {
          if (prev.some(u => u.id === uid)) return prev;
          const profile: UserProfile = {
            id: uid,
            email: supaUser.email || '',
            full_name:
              (supaUser.user_metadata?.full_name as string) ||
              (supaUser.user_metadata?.name as string) ||
              supaUser.email?.split('@')[0] ||
              'Gamer',
            phone: '',
            game_uid: '',
            wallet_balance: 0, // Strict RS 0 initial balance
            role: 'user',
            auth_provider: supaUser.app_metadata?.provider === 'google' ? 'google' : 'email',
            avatar_url: (supaUser.user_metadata?.avatar_url as string) || '',
            is_banned: false,
            created_at: supaUser.created_at || new Date().toISOString()
          };
          upsertSupabaseProfile(profile);
          return [...prev, profile];
        });
        refreshSupabaseSync();
      }
    });
    return () => unsubSupaAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ==========================================
  // REAL-TIME FIRESTORE SYNCHRONIZATION
  // ==========================================

  // 1. Handle Google redirect sign-in result (GitHub Pages / mobile) & listen to Firebase Auth state
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }

    let isActive = true;

    const hydrateFirebaseUser = async (fbUser: {
      uid: string;
      email?: string | null;
      displayName?: string | null;
      photoURL?: string | null;
      emailVerified?: boolean;
    }) => {
      try {
        const { profile, isNew, duplicateAccount, linkedLegacy } = await checkOrCreateUserProfile({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName,
          photoURL: fbUser.photoURL,
          emailVerified: fbUser.emailVerified
        });

        if (!isActive) return;

        if (duplicateAccount) {
          await signOutUser();
          showToast('Only one account is allowed per Gmail address. Please sign in with the account already linked to this Gmail.');
          return;
        }

        if (!profile) return;
        const userProfile = profile as unknown as UserProfile;

        if (userProfile.is_banned) {
          await signOutUser();
          setCurrentUserId(null);
          showToast('This Google account has been banned by tournament administration.');
          return;
        }

        setAllUsers(prev => dedupeById([...prev.filter(u => u.id !== userProfile.id), userProfile]));
        setCurrentUserId(userProfile.id);
        await upsertSupabaseProfile(userProfile);

        if (isNew) {
          showToast(`Google Sign-In successful! Welcome, ${userProfile.full_name}. Initial balance: RS 0`);
        } else if (linkedLegacy) {
          showToast(`Linked your existing account (${userProfile.full_name}) with Google! Your saved data is restored.`);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.READ, `users/${fbUser.uid}`);
      }
    };

    // Complete redirect sign-in when returning from Google OAuth on GitHub Pages
    completeGoogleRedirectSignIn().then(async ({ user, error }) => {
      if (!isActive) return;
      if (error) {
        if (error.code === 'auth/unauthorized-domain') {
          showToast(`Add "${window.location.hostname}" to Firebase Authorized domains to enable Google Login.`);
        } else if (error.code && error.code !== 'auth/no-current-user') {
          showToast(`Google Sign-In notice: ${error.message || error.code}`);
        }
      }
      if (user) {
        await hydrateFirebaseUser(user);
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!isActive) return;
      if (fbUser) {
        await hydrateFirebaseUser(fbUser);
      }
      if (isActive) {
        setAuthReady(true);
      }
    });

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, []);

  // 2. Real-time listener for current user document
  useEffect(() => {
    if (!isFirebaseConfigured || !currentUserId || isDemoId(currentUserId)) return;

    const userDocRef = doc(db, 'users', currentUserId);
    const unsubscribe = onSnapshot(
      userDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const updatedUser = { ...(snapshot.data() as UserProfile), id: snapshot.id };
          setAllUsers(prev => {
            const idx = prev.findIndex(u => u.id === updatedUser.id);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = updatedUser;
              return dedupeById(copy);
            }
            return dedupeById([...prev, updatedUser]);
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.READ, `users/${currentUserId}`);
      }
    );

    return () => unsubscribe();
  }, [currentUserId]);

  // 3. Real-time listener for Tournaments collection
  useEffect(() => {
    if (!isFirebaseConfigured) return;

    const tournamentsRef = query(collection(db, 'tournaments'), limit(50));
    const unsubscribe = onSnapshot(
      tournamentsRef,
      async (snapshot) => {
        if (snapshot.empty && !hasSeededTournaments.current) {
          hasSeededTournaments.current = true;
          try {
            for (const t of INITIAL_TOURNAMENTS) {
              await setDoc(doc(db, 'tournaments', t.id), t);
            }
          } catch {
            // Continue with local data if write permissions restricted
          }
        } else if (!snapshot.empty) {
          const list: Tournament[] = [];
          snapshot.forEach(docSnap => {
            list.push(sanitizeTournament({ ...(docSnap.data() as Tournament), id: docSnap.id }));
          });
          setTournaments(dedupeById(list));
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'tournaments');
      }
    );

    return () => unsubscribe();
  }, []);

  // 4. Real-time listener for user-isolated data
  useEffect(() => {
    if (!isFirebaseConfigured || !currentUserId || isDemoId(currentUserId)) return;

    const depQuery = query(collection(db, 'deposits'), where('user_id', '==', currentUserId), limit(50));
    const unsubDep = onSnapshot(
      depQuery,
      (snap) => {
        const userDeps: DepositRequest[] = [];
        snap.forEach(d => {
          const data = { ...(d.data() as DepositRequest), id: d.id };
          if (!isDemoId(data.id) && !isDemoId(data.user_id)) userDeps.push(data);
        });
        setDeposits(prev => {
          const others = prev.filter(d => d.user_id !== currentUserId && !isDemoId(d.id) && !isDemoId(d.user_id));
          return dedupeById([...userDeps, ...others]);
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'deposits')
    );

    const wthQuery = query(collection(db, 'withdrawals'), where('user_id', '==', currentUserId), limit(50));
    const unsubWth = onSnapshot(
      wthQuery,
      (snap) => {
        const userWths: WithdrawalRequest[] = [];
        snap.forEach(w => {
          const data = { ...(w.data() as WithdrawalRequest), id: w.id };
          if (!isDemoId(data.id) && !isDemoId(data.user_id)) userWths.push(data);
        });
        setWithdrawals(prev => {
          const others = prev.filter(w => w.user_id !== currentUserId && !isDemoId(w.id) && !isDemoId(w.user_id));
          return dedupeById([...userWths, ...others]);
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'withdrawals')
    );

    const regQuery = query(collection(db, 'registrations'), where('user_id', '==', currentUserId), limit(50));
    const unsubReg = onSnapshot(
      regQuery,
      (snap) => {
        const userRegs: TournamentRegistration[] = [];
        snap.forEach(r => {
          const data = { ...(r.data() as TournamentRegistration), id: r.id };
          if (!isDemoId(data.id) && !isDemoId(data.user_id)) userRegs.push(data);
        });
        setRegistrations(prev => {
          const others = prev.filter(r => r.user_id !== currentUserId && !isDemoId(r.id) && !isDemoId(r.user_id));
          return dedupeById([...userRegs, ...others]);
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'registrations')
    );

    const topQuery = query(collection(db, 'topups'), where('user_id', '==', currentUserId), limit(50));
    const unsubTop = onSnapshot(
      topQuery,
      (snap) => {
        const userTops: TopUpOrder[] = [];
        snap.forEach(t => {
          const data = { ...(t.data() as TopUpOrder), id: t.id };
          if (!isDemoId(data.id) && !isDemoId(data.user_id)) userTops.push(data);
        });
        setTopupOrders(prev => {
          const others = prev.filter(t => t.user_id !== currentUserId && !isDemoId(t.id) && !isDemoId(t.user_id));
          return dedupeById([...userTops, ...others]);
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'topups')
    );

    return () => {
      unsubDep();
      unsubWth();
      unsubReg();
      unsubTop();
    };
  }, [currentUserId]);

  // 5. Real-time admin listeners (only active when Admin Panel is unlocked)
  useEffect(() => {
    if (!isFirebaseConfigured || !isAdminUnlocked) return;

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(100)),
      (snap) => {
        const list: UserProfile[] = [];
        snap.forEach(docSnap => {
          const data = { ...(docSnap.data() as UserProfile), id: docSnap.id };
          if (!isDemoId(data.id)) list.push(data);
        });
        setAllUsers(dedupeById(list));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    const unsubDeps = onSnapshot(
      query(collection(db, 'deposits'), limit(100)),
      (snap) => {
        const list: DepositRequest[] = [];
        snap.forEach(docSnap => {
          const data = { ...(docSnap.data() as DepositRequest), id: docSnap.id };
          if (!isDemoId(data.id) && !isDemoId(data.user_id)) list.push(data);
        });
        const deduped = dedupeById(list);
        deduped.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
        setDeposits(deduped);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'deposits')
    );

    const unsubWths = onSnapshot(
      query(collection(db, 'withdrawals'), limit(100)),
      (snap) => {
        const list: WithdrawalRequest[] = [];
        snap.forEach(docSnap => {
          const data = { ...(docSnap.data() as WithdrawalRequest), id: docSnap.id };
          if (!isDemoId(data.id) && !isDemoId(data.user_id)) list.push(data);
        });
        const deduped = dedupeById(list);
        deduped.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
        setWithdrawals(deduped);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'withdrawals')
    );

    const unsubTops = onSnapshot(
      query(collection(db, 'topups'), limit(100)),
      (snap) => {
        const list: TopUpOrder[] = [];
        snap.forEach(docSnap => {
          const data = { ...(docSnap.data() as TopUpOrder), id: docSnap.id };
          if (!isDemoId(data.id) && !isDemoId(data.user_id)) list.push(data);
        });
        const deduped = dedupeById(list);
        deduped.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
        setTopupOrders(deduped);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'topups')
    );

    return () => {
      unsubUsers();
      unsubDeps();
      unsubWths();
      unsubTops();
    };
  }, [isAdminUnlocked]);

  // Derived current user
  const currentUser = useMemo(() => {
    return allUsers.find(u => u.id === currentUserId) || null;
  }, [allUsers, currentUserId]);

  // STRICT DATA PRIVACY & ISOLATION GUARD:
  // Under NO circumstances can User A see User B's financial transactions or personal records!
  const myDeposits = useMemo(() => {
    if (!currentUser) return [];
    return deposits.filter(d => d.user_id === currentUser.id);
  }, [deposits, currentUser]);

  const myWithdrawals = useMemo(() => {
    if (!currentUser) return [];
    return withdrawals.filter(w => w.user_id === currentUser.id);
  }, [withdrawals, currentUser]);

  const myRegistrations = useMemo(() => {
    if (!currentUser) return [];
    return registrations.filter(r => r.user_id === currentUser.id);
  }, [registrations, currentUser]);

  const myTopUpOrders = useMemo(() => {
    if (!currentUser) return [];
    return topupOrders.filter(t => t.user_id === currentUser.id);
  }, [topupOrders, currentUser]);

  // Balance Checker
  const checkSufficientBalance = (requiredAmount: number) => {
    const currentBalance = currentUser ? currentUser.wallet_balance : 0;
    const sufficient = currentBalance >= requiredAmount;
    const missing = Math.max(0, requiredAmount - currentBalance);
    return { sufficient, missing, currentBalance };
  };

  // GOOGLE OAUTH FLOW USING FIREBASE CREDENTIALS (signInWithOAuth)
  // Supports popup (desktop / iframe) and automatic redirect fallback (GitHub Pages / mobile)
  // Enforces strictly ONE web account per Gmail & initial RS 0 wallet balance
  const signInWithOAuth = async (options: { provider?: string } = { provider: 'google' }): Promise<{
    success: boolean;
    isNewUser?: boolean;
    fallbackNeeded?: boolean;
    unauthorizedDomain?: boolean;
    currentDomain?: string;
    redirecting?: boolean;
    duplicateBlocked?: boolean;
    message: string;
    user?: UserProfile;
  }> => {
    setIsGoogleLoading(true);
    try {
      const { data, error, unauthorizedDomain, currentDomain, redirecting } = await firebaseSignInWithOAuth(options);

      if (redirecting) {
        return {
          success: false,
          redirecting: true,
          message: 'Redirecting to Google Sign-In...'
        };
      }

      if (unauthorizedDomain) {
        setIsGoogleLoading(false);
        const host = currentDomain || (typeof window !== 'undefined' ? window.location.hostname : '');
        const msg = `Domain "${host}" is not authorized in Firebase Auth. Add it in Firebase Console → Authentication → Settings → Authorized domains.`;
        showToast(msg);
        return {
          success: false,
          unauthorizedDomain: true,
          currentDomain: host,
          message: msg
        };
      }

      if (error) {
        setIsGoogleLoading(false);
        if (
          error.code === 'auth/popup-blocked' ||
          error.code === 'auth/cancelled-popup-request' ||
          error.code === 'auth/popup-closed-by-user' ||
          error.message?.includes('iframe')
        ) {
          showToast('Google sign-in popup was blocked or closed. Please allow popups and try again.');
          return {
            success: false,
            fallbackNeeded: true,
            message: 'Popup blocked or closed by browser. Please allow popups and retry.'
          };
        }
        if (error.code === 'auth/network-request-failed') {
          showToast('Network error during Google Sign-In. Check your connection or disable ad blockers.');
          return {
            success: false,
            message: 'Network error during Google Sign-In. Check your connection or disable ad blockers.'
          };
        }
        showToast(`Google Sign-In error: ${error.message || error.code || 'Please try again.'}`);
        return { success: false, message: error.message || error.code || 'Error occurred' };
      }

      if (!data?.user) {
        setIsGoogleLoading(false);
        return { success: false, message: 'No Google user received. Please try again.' };
      }

      const fbUser = data.user;
      // Database check / atomic Gmail claim creation with STRICT initial 0 RS wallet balance
      const { profile, isNew, duplicateAccount, linkedLegacy } = await checkOrCreateUserProfile({
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName,
        photoURL: fbUser.photoURL,
        emailVerified: fbUser.emailVerified
      });

      if (duplicateAccount) {
        await signOutUser();
        setIsGoogleLoading(false);
        const dupMsg = 'Only one web account is allowed per Gmail address. This Gmail is already linked to another account.';
        showToast(dupMsg);
        return {
          success: false,
          duplicateBlocked: true,
          message: dupMsg
        };
      }

      if (!profile) {
        setIsGoogleLoading(false);
        return { success: false, message: 'Could not load your Google profile. Please try again.' };
      }

      const userProfile = profile as unknown as UserProfile;
      if (userProfile.is_banned) {
        await signOutUser();
        setIsGoogleLoading(false);
        showToast('This Google account has been banned by tournament administration.');
        return { success: false, message: 'Account banned' };
      }

      setAllUsers(prev => dedupeById([...prev.filter(u => u.id !== userProfile.id), userProfile]));
      setCurrentUserId(userProfile.id);
      await upsertSupabaseProfile(userProfile);
      setIsGoogleLoading(false);

      if (isNew) {
        showToast(`Google Sign-In successful! Welcome, ${userProfile.full_name}. Initial balance: RS 0`);
      } else if (linkedLegacy) {
        showToast(`Welcome back, ${userProfile.full_name}! Linked your existing account with Google.`);
      } else {
        showToast(`Welcome back, ${userProfile.full_name}! Resuming your saved account.`);
      }

      return {
        success: true,
        isNewUser: isNew,
        message: 'Google Sign-In successful!',
        user: userProfile
      };
    } catch (err: unknown) {
      setIsGoogleLoading(false);
      const error = err as Error;
      return { success: false, message: error.message || 'Google Sign-In failed.' };
    }
  };

  // Backwards compatible alias for existing consumers
  const loginWithRealGoogle = async () => {
    return signInWithOAuth({ provider: 'google' });
  };

  // Legacy direct chooser (strictly guarded by canonical Gmail uniqueness; never creates duplicates)
  const loginWithGoogle = (googleAccount: { email: string; name: string; avatarUrl?: string }) => {
    const emailNormalized = normalizeEmail(googleAccount.email);
    const existing = allUsers.find(u => normalizeEmail(u.email) === emailNormalized);

    if (existing) {
      if (existing.is_banned) {
        return { success: false, isNewUser: false, message: 'This Google account has been banned by tournament administration.' };
      }
      setCurrentUserId(existing.id);
      showToast(`Welcome back, ${existing.full_name}!`);
      return { success: true, isNewUser: false, message: 'Authenticated via Google.' };
    }

    return {
      success: false,
      isNewUser: false,
      message: 'Please sign in using the official Continue with Google button.'
    };
  };

  // Update User Profile (Gaming UID, Phone)
  const updateUserProfile = async (data: { phone?: string; game_uid?: string; full_name?: string }) => {
    if (!currentUser) return;

    setAllUsers(prev =>
      prev.map(u => (u.id === currentUser.id ? { ...u, ...data } : u))
    );

    if (isFirebaseConfigured) {
      try {
        const ref = doc(db, 'users', currentUser.id);
        await setDoc(ref, data, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.id}`);
      }
    }
    await updateSupabaseProfile(currentUser.id, data);

    showToast('Profile information updated successfully!');
  };

  // Standard Email Login — checks local state AND Firestore so accounts resume across devices & GitHub Pages
  const login = async (email: string) => {
    const canonical = normalizeEmail(email);
    let found = allUsers.find(u => normalizeEmail(u.email) === canonical) || null;

    if (!found && isFirebaseConfigured) {
      const remote = await findExistingUserByEmail(email);
      if (remote) {
        found = remote as unknown as UserProfile;
        setAllUsers(prev => dedupeById([...prev.filter(u => u.id !== found!.id), found!]));
      }
    }

    if (!found) {
      return { success: false, message: 'Account not found. Please register or sign in with Google.' };
    }
    if (found.is_banned) {
      return { success: false, message: 'This account has been banned. Please contact tournament support.' };
    }
    setCurrentUserId(found.id);
    showToast(`Welcome back, ${found.full_name}! Resuming where you left off.`);
    return { success: true, message: 'Logged in successfully.' };
  };

  // Email Signup — strictly enforces ONE web account per canonical Gmail across all devices via Firestore
  const signup = async (data: { email: string; full_name: string; phone: string; game_uid: string }) => {
    const rawEmail = data.email.trim().toLowerCase();
    const canonicalEmail = normalizeEmail(rawEmail);

    const existingLocal = allUsers.find(u => normalizeEmail(u.email) === canonicalEmail);
    if (existingLocal) {
      return {
        success: false,
        message: 'Only one account is allowed per Gmail address. This Gmail is already registered — please Sign In instead.'
      };
    }

    if (isFirebaseConfigured) {
      const existingRemote = await findExistingUserByEmail(rawEmail);
      if (existingRemote) {
        const remoteProfile = existingRemote as unknown as UserProfile;
        setAllUsers(prev => dedupeById([...prev.filter(u => u.id !== remoteProfile.id), remoteProfile]));
        return {
          success: false,
          message: 'Only one account is allowed per Gmail address. This Gmail is already registered — please Sign In instead.'
        };
      }
    }

    // STRICT RULE: Initial wallet balance MUST strictly be set to 0 (RS 0)
    const newUser: UserProfile = {
      id: `usr-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      email: rawEmail,
      email_normalized: canonicalEmail,
      full_name: data.full_name.trim(),
      phone: data.phone.trim(),
      game_uid: data.game_uid.trim(),
      wallet_balance: 0, // Strict rule RS 0
      role: 'user',
      auth_provider: 'email',
      is_banned: false,
      created_at: new Date().toISOString()
    };

    if (isFirebaseConfigured) {
      const claim = await claimEmailAtomically(rawEmail, newUser.id, 'email');
      if (!claim.allowed) {
        return {
          success: false,
          message: 'Only one account is allowed per Gmail address. Please Sign In to your existing account.'
        };
      }
      try {
        await setDoc(doc(db, 'users', newUser.id), newUser);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${newUser.id}`);
        return { success: false, message: 'Could not save account to database. Please try again.' };
      }
    }

    setAllUsers(prev => dedupeById([...prev, newUser]));
    setCurrentUserId(newUser.id);
    await upsertSupabaseProfile(newUser);

    showToast(`Account created! Welcome, ${newUser.full_name}. Initial balance: RS 0`);
    return { success: true, message: 'Account created successfully.' };
  };

  const logout = async () => {
    // Save final position/tab before signing out so next login resumes right where they left off
    if (progressTimerRef.current) {
      clearTimeout(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    flushProgressToFirestore(currentUserIdRef.current, pendingProgressRef.current);
    lastPersistedProgressSigRef.current = '';

    try {
      await signOutUser();
    } catch {
      // Ignore
    }
    setCurrentUserId(null);
    showToast('Your progress is saved. You have been signed out.');
  };

  // Deposit Handling (Pending until Admin approves)
  const submitDeposit = async (gateway: PaymentGateway, amount: number, trxId: string, screenshotUrl: string) => {
    if (!currentUser) {
      return { success: false, message: 'You must be logged in to make a deposit.' };
    }
    if (currentUser.is_banned) {
      return { success: false, message: 'This account is suspended. Deposits are disabled.' };
    }
    if (amount <= 0) {
      return { success: false, message: 'Please enter a valid deposit amount greater than 0.' };
    }
    if (!trxId || trxId.trim().length < 4) {
      return { success: false, message: 'Please enter a valid Transaction ID (TRX ID).' };
    }

    const newDeposit: DepositRequest = {
      id: `dep-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      user_phone: currentUser.phone || 'Google User',
      gateway,
      amount,
      trx_id: trxId.trim().toUpperCase(),
      screenshot_url: screenshotUrl || '',
      status: 'PENDING',
      created_at: new Date().toISOString()
    };

    setDeposits(prev => [newDeposit, ...prev]);

    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'deposits', newDeposit.id), newDeposit);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `deposits/${newDeposit.id}`);
      }
    }
    await upsertSupabaseDeposit(newDeposit);

    showToast(`Deposit request of RS ${amount} submitted! Status: PENDING admin approval.`);
    return { success: true, message: 'Deposit request submitted successfully.' };
  };

  // Withdrawal Handling (Immediate Balance Lock / Deduction + Automatic Refund if rejected)
  const submitWithdrawal = async (accountTitle: string, accountNumber: string, method: PaymentGateway, amount: number) => {
    if (!currentUser) {
      return { success: false, message: 'You must be logged in to request a withdrawal.' };
    }
    if (currentUser.is_banned) {
      return { success: false, message: 'This account is suspended. Withdrawals are disabled.' };
    }
    if (amount <= 0) {
      return { success: false, message: 'Please enter a valid amount to withdraw.' };
    }
    if (currentUser.wallet_balance < amount) {
      const missing = amount - currentUser.wallet_balance;
      return {
        success: false,
        message: `INSUFFICIENT FUNDS ⚠️. You need RS ${missing} more to withdraw RS ${amount}. Current balance: RS ${currentUser.wallet_balance}.`
      };
    }

    const updatedBalance = currentUser.wallet_balance - amount;

    // STRICT REQUIREMENT: Immediate Lock
    // The requested amount is immediately deducted from user's active wallet balance!
    setAllUsers(prev =>
      prev.map(u => (u.id === currentUser.id ? { ...u, wallet_balance: updatedBalance } : u))
    );

    const newWithdrawal: WithdrawalRequest = {
      id: `wth-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      account_title: accountTitle.trim(),
      account_number: accountNumber.trim(),
      payment_method: method,
      amount,
      status: 'PENDING',
      created_at: new Date().toISOString()
    };

    setWithdrawals(prev => [newWithdrawal, ...prev]);

    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'users', currentUser.id), { wallet_balance: updatedBalance }, { merge: true });
        await setDoc(doc(db, 'withdrawals', newWithdrawal.id), newWithdrawal);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `withdrawals/${newWithdrawal.id}`);
      }
    }
    await updateSupabaseProfile(currentUser.id, { wallet_balance: updatedBalance });
    await upsertSupabaseWithdrawal(newWithdrawal);

    showToast(`Withdrawal of RS ${amount} submitted. RS ${amount} locked from wallet. Awaiting admin transfer.`);
    return { success: true, message: 'Withdrawal submitted. Amount locked from balance.' };
  };

  // Join Tournament with Strict Balance Guard
  const joinTournament = async (tournamentId: string) => {
    if (!currentUser) {
      return { success: false, message: 'Please login or register to join tournaments.' };
    }
    if (currentUser.is_banned) {
      return { success: false, message: 'This account is suspended. You cannot join tournaments.' };
    }

    const match = tournaments.find(t => t.id === tournamentId);
    if (!match) {
      return { success: false, message: 'Tournament not found.' };
    }

    if (match.status !== 'UPCOMING') {
      return { success: false, message: 'This tournament is no longer accepting new registrations.' };
    }

    if (match.registered_players.includes(currentUser.id)) {
      return { success: false, message: 'You are already registered in this match!' };
    }

    if (match.registered_players.length >= match.max_slots) {
      return { success: false, message: 'Tournament slots are completely full.' };
    }

    // Strict Balance Guard: No Funds = No Access
    if (currentUser.wallet_balance < match.entry_fee) {
      const missing = match.entry_fee - currentUser.wallet_balance;
      return {
        success: false,
        message: `INSUFFICIENT FUNDS ⚠️ Missing RS ${missing} needed to join! (Entry: RS ${match.entry_fee}, Your Balance: RS ${currentUser.wallet_balance})`
      };
    }

    const updatedBalance = currentUser.wallet_balance - match.entry_fee;
    const updatedPlayers = [...match.registered_players, currentUser.id];

    // Deduct entry fee
    setAllUsers(prev =>
      prev.map(u => (u.id === currentUser.id ? { ...u, wallet_balance: updatedBalance } : u))
    );

    // Add to registered players
    setTournaments(prev =>
      prev.map(t =>
        t.id === tournamentId ? { ...t, registered_players: updatedPlayers } : t
      )
    );

    const newReg: TournamentRegistration = {
      id: `reg-${Date.now()}`,
      tournament_id: tournamentId,
      user_id: currentUser.id,
      player_name: currentUser.full_name,
      game_uid: currentUser.game_uid || 'UID-NOT-SET',
      paid_fee: match.entry_fee,
      registered_at: new Date().toISOString()
    };
    setRegistrations(prev => [newReg, ...prev]);

    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'users', currentUser.id), { id: currentUser.id, wallet_balance: updatedBalance }, { merge: true });
        await setDoc(doc(db, 'tournaments', tournamentId), { ...match, registered_players: updatedPlayers }, { merge: true });
        await setDoc(doc(db, 'registrations', newReg.id), newReg);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `tournaments/${tournamentId}`);
      }
    }
    await updateSupabaseProfile(currentUser.id, { wallet_balance: updatedBalance });
    await updateSupabaseTournament(tournamentId, { registered_players: updatedPlayers });
    await insertSupabaseRegistration(newReg);

    showToast(`Registered for ${match.title}! RS ${match.entry_fee} deducted.`);
    return { success: true, message: 'Successfully joined tournament!' };
  };

  // Buy In-Game Top-Up with Balance Guard
  const buyTopUp = async (item: TopUpItem, gameUid: string) => {
    if (!currentUser) {
      return { success: false, message: 'Please login to purchase game top-ups.' };
    }
    if (currentUser.is_banned) {
      return { success: false, message: 'This account is suspended. Top-up purchases are locked.' };
    }

    if (currentUser.wallet_balance < item.price_rs) {
      const missing = item.price_rs - currentUser.wallet_balance;
      return {
        success: false,
        message: `INSUFFICIENT FUNDS ⚠️ Missing RS ${missing} needed to purchase ${item.title}.`
      };
    }

    const updatedBalance = currentUser.wallet_balance - item.price_rs;

    // Deduct cost from wallet
    setAllUsers(prev =>
      prev.map(u => (u.id === currentUser.id ? { ...u, wallet_balance: updatedBalance } : u))
    );

    const newOrder: TopUpOrder = {
      id: `ord-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      game: item.game,
      item_title: item.title,
      amount_cost: item.price_rs,
      game_uid: gameUid || currentUser.game_uid,
      status: 'PENDING',
      created_at: new Date().toISOString()
    };

    setTopupOrders(prev => [newOrder, ...prev]);

    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'users', currentUser.id), { wallet_balance: updatedBalance }, { merge: true });
        await setDoc(doc(db, 'topups', newOrder.id), newOrder);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `topups/${newOrder.id}`);
      }
    }
    await updateSupabaseProfile(currentUser.id, { wallet_balance: updatedBalance });
    await upsertSupabaseTopUp(newOrder);

    showToast(`Order for ${item.title} placed! RS ${item.price_rs} deducted.`);
    return { success: true, message: 'Top-up order placed successfully.' };
  };

  // Admin Security Controls
  const openAdminModal = () => {
    setAdminError(null);
    setIsAdminModalOpen(true);
  };

  const closeAdminModal = () => {
    setIsAdminModalOpen(false);
  };

  const unlockAdmin = (passcode: string): boolean => {
    if (passcode.trim() === '782091') {
      setIsAdminUnlocked(true);
      setAdminError(null);
      showToast('Admin Panel unlocked (Session active)');
      return true;
    } else {
      setAdminError('Invalid Security Passcode! Access Denied.');
      return false;
    }
  };

  const lockAdmin = () => {
    setIsAdminUnlocked(false);
    setIsAdminModalOpen(false);
    showToast('Admin session locked.');
  };

  // Admin Deposit Processing: ACCEPT credits user wallet instantly
  const approveDeposit = async (depositId: string) => {
    const dep = deposits.find(d => d.id === depositId);
    if (!dep || dep.status !== 'PENDING') return;

    // Credit user's wallet balance
    setAllUsers(prev =>
      prev.map(u => (u.id === dep.user_id ? { ...u, wallet_balance: u.wallet_balance + dep.amount } : u))
    );

    // Update deposit status
    setDeposits(prev =>
      prev.map(d =>
        d.id === depositId ? { ...d, status: 'ACCEPTED', processed_at: new Date().toISOString() } : d
      )
    );

    const targetUser = allUsers.find(u => u.id === dep.user_id);
    const nextLocalBal = (targetUser?.wallet_balance || 0) + dep.amount;
    const processedAt = new Date().toISOString();

    if (isFirebaseConfigured) {
      try {
        const userRef = doc(db, 'users', dep.user_id);
        const userSnap = await getDoc(userRef);
        const currentBal = userSnap.exists()
          ? Number((userSnap.data() as UserProfile).wallet_balance ?? 0)
          : Number(targetUser?.wallet_balance ?? 0);
        await setDoc(userRef, { id: dep.user_id, wallet_balance: currentBal + dep.amount }, { merge: true });
        await setDoc(
          doc(db, 'deposits', depositId),
          {
            ...dep,
            status: 'ACCEPTED',
            processed_at: processedAt
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `deposits/${depositId}`);
      }
    }
    await updateSupabaseProfile(dep.user_id, { wallet_balance: nextLocalBal });
    await updateSupabaseDeposit(depositId, { status: 'ACCEPTED', processed_at: processedAt });

    showToast(`Approved deposit of RS ${dep.amount} for ${dep.user_name}. Balance credited!`);
  };

  const rejectDeposit = async (depositId: string, note?: string) => {
    setDeposits(prev =>
      prev.map(d =>
        d.id === depositId
          ? { ...d, status: 'REJECTED', admin_note: note || 'TRX ID verification failed', processed_at: new Date().toISOString() }
          : d
      )
    );

    const processedAt = new Date().toISOString();
    const adminNote = note || 'TRX ID verification failed';
    if (isFirebaseConfigured) {
      try {
        await setDoc(
          doc(db, 'deposits', depositId),
          {
            status: 'REJECTED',
            admin_note: adminNote,
            processed_at: processedAt
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `deposits/${depositId}`);
      }
    }
    await updateSupabaseDeposit(depositId, { status: 'REJECTED', admin_note: adminNote, processed_at: processedAt });

    showToast(`Deposit ${depositId} rejected.`);
  };

  // Admin Withdrawal Processing: ACCEPT marks completed
  const approveWithdrawal = async (withdrawalId: string) => {
    const targetWth = withdrawals.find(w => w.id === withdrawalId);
    setWithdrawals(prev =>
      prev.map(w =>
        w.id === withdrawalId ? { ...w, status: 'COMPLETED', processed_at: new Date().toISOString() } : w
      )
    );

    const processedAt = new Date().toISOString();
    if (isFirebaseConfigured) {
      try {
        await setDoc(
          doc(db, 'withdrawals', withdrawalId),
          {
            ...(targetWth || {}),
            status: 'COMPLETED',
            processed_at: processedAt
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `withdrawals/${withdrawalId}`);
      }
    }
    await updateSupabaseWithdrawal(withdrawalId, { status: 'COMPLETED', processed_at: processedAt });

    showToast(`Withdrawal ${withdrawalId} marked as COMPLETED.`);
  };

  // Admin Withdrawal Processing: REJECT & REFUND (Automatic Wallet Return)
  const rejectAndRefundWithdrawal = async (withdrawalId: string) => {
    const wth = withdrawals.find(w => w.id === withdrawalId);
    if (!wth || wth.status !== 'PENDING') return;

    // STRICT REQUIREMENT: Return locked funds to user's wallet
    setAllUsers(prev =>
      prev.map(u => (u.id === wth.user_id ? { ...u, wallet_balance: u.wallet_balance + wth.amount } : u))
    );

    // Update withdrawal status to REJECTED
    setWithdrawals(prev =>
      prev.map(w =>
        w.id === withdrawalId ? { ...w, status: 'REJECTED', processed_at: new Date().toISOString() } : w
      )
    );

    const refundUser = allUsers.find(u => u.id === wth.user_id);
    const refundLocalBal = (refundUser?.wallet_balance || 0) + wth.amount;
    const processedAt = new Date().toISOString();

    if (isFirebaseConfigured) {
      try {
        const userRef = doc(db, 'users', wth.user_id);
        const userSnap = await getDoc(userRef);
        const currentBal = userSnap.exists()
          ? Number((userSnap.data() as UserProfile).wallet_balance ?? 0)
          : Number(refundUser?.wallet_balance ?? 0);
        await setDoc(userRef, { id: wth.user_id, wallet_balance: currentBal + wth.amount }, { merge: true });
        await setDoc(
          doc(db, 'withdrawals', withdrawalId),
          {
            ...wth,
            status: 'REJECTED',
            processed_at: processedAt
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `withdrawals/${withdrawalId}`);
      }
    }
    await updateSupabaseProfile(wth.user_id, { wallet_balance: refundLocalBal });
    await updateSupabaseWithdrawal(withdrawalId, { status: 'REJECTED', processed_at: processedAt });

    showToast(`Withdrawal rejected. RS ${wth.amount} automatically REFUNDED to ${wth.user_name}'s wallet!`);
  };

  // Admin Tournament Management
  const createTournament = async (data: {
    title: string;
    game: GameTitle;
    mode: MatchMode;
    map: string;
    entry_fee: number;
    prize_pool: number;
    per_kill_reward: number;
    max_slots: number;
    match_time: string;
    banner_url?: string;
  }) => {
    const defaultBanner = data.game === 'Free Fire' ? FREEFIRE_BANNER : PUBG_BANNER;

    const newMatch: Tournament = {
      id: `trn-${Date.now()}`,
      title: data.title.trim().toUpperCase(),
      game: data.game,
      mode: data.mode,
      map: data.map,
      entry_fee: Number(data.entry_fee),
      prize_pool: Number(data.prize_pool),
      per_kill_reward: Number(data.per_kill_reward),
      max_slots: Number(data.max_slots),
      match_time: data.match_time,
      status: 'UPCOMING',
      room_id: null,
      room_password: null,
      registered_players: [],
      banner_url: data.banner_url || defaultBanner,
      rules: [
        'Mobile players only; no third-party modifiers.',
        'Scoreboard screenshot required at match end.',
        'Room ID & Password will unlock before match starts.'
      ]
    };

    setTournaments(prev => [newMatch, ...prev]);

    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'tournaments', newMatch.id), newMatch);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `tournaments/${newMatch.id}`);
      }
    }
    await upsertSupabaseTournament(newMatch);

    showToast(`Tournament "${newMatch.title}" created successfully!`);
  };

  const updateTournamentRoom = async (tournamentId: string, roomId: string, roomPassword: string) => {
    setTournaments(prev =>
      prev.map(t =>
        t.id === tournamentId
          ? {
              ...t,
              room_id: roomId.trim() || null,
              room_password: roomPassword.trim() || null
            }
          : t
      )
    );

    const roomPatch = {
      room_id: roomId.trim() || null,
      room_password: roomPassword.trim() || null
    };
    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'tournaments', tournamentId), { id: tournamentId, ...roomPatch }, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `tournaments/${tournamentId}`);
      }
    }
    await updateSupabaseTournament(tournamentId, roomPatch);

    showToast('Room ID & Password updated! Joined players can now reveal credentials.');
  };

  const deleteTournament = async (tournamentId: string) => {
    const target = tournaments.find(t => t.id === tournamentId);
    if (!target) return;

    // Automatically refund entry fee to all registered players
    if (target.registered_players.length > 0 && target.entry_fee > 0) {
      setAllUsers(prev =>
        prev.map(u =>
          target.registered_players.includes(u.id)
            ? { ...u, wallet_balance: Number(u.wallet_balance ?? 0) + Number(target.entry_fee ?? 0) }
            : u
        )
      );

      if (isFirebaseConfigured) {
        for (const playerId of target.registered_players) {
          try {
            const userRef = doc(db, 'users', playerId);
            const snap = await getDoc(userRef);
            if (snap.exists()) {
              const bal = Number((snap.data() as UserProfile).wallet_balance ?? 0);
              await setDoc(userRef, { id: playerId, wallet_balance: bal + target.entry_fee }, { merge: true });
            }
          } catch {
            // Ignore
          }
        }
      }

      showToast(`Tournament cancelled. RS ${target.entry_fee} refunded to ${target.registered_players.length} players.`);
    }

    setTournaments(prev => prev.filter(t => t.id !== tournamentId));
    setRegistrations(prev => prev.filter(r => r.tournament_id !== tournamentId));

    if (isFirebaseConfigured) {
      try {
        await deleteDoc(doc(db, 'tournaments', tournamentId));
      } catch {
        // Ignore if not permitted
      }
    }
    await deleteSupabaseTournament(tournamentId);
  };

  const updateTopUpStatus = async (orderId: string, status: 'COMPLETED' | 'REJECTED') => {
    const order = topupOrders.find(o => o.id === orderId);
    if (!order) return;

    // If rejected, refund the diamonds/uc cost back to the user
    if (status === 'REJECTED' && order.status === 'PENDING') {
      setAllUsers(prev =>
        prev.map(u =>
          u.id === order.user_id
            ? { ...u, wallet_balance: Number(u.wallet_balance ?? 0) + Number(order.amount_cost ?? 0) }
            : u
        )
      );

      if (isFirebaseConfigured) {
        try {
          const userRef = doc(db, 'users', order.user_id);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const bal = Number((snap.data() as UserProfile).wallet_balance ?? 0);
            await setDoc(userRef, { id: order.user_id, wallet_balance: bal + order.amount_cost }, { merge: true });
          }
        } catch {
          // Ignore
        }
      }

      showToast(`Top-up rejected. RS ${order.amount_cost} refunded to user.`);
    }

    setTopupOrders(prev =>
      prev.map(o => (o.id === orderId ? { ...o, status } : o))
    );

    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'topups', orderId), { status }, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `topups/${orderId}`);
      }
    }
    await updateSupabaseTopUp(orderId, { status });
  };

  const adjustUserBalance = async (userId: string, deltaAmount: number, reason?: string) => {
    if (!Number.isFinite(deltaAmount) || deltaAmount === 0) {
      showToast('Please enter a valid amount greater than 0.');
      return;
    }

    const targetUser = allUsers.find(u => u.id === userId);
    const currentLocalBal = Number(targetUser?.wallet_balance ?? 0);
    const nextLocalBal = Math.max(0, currentLocalBal + deltaAmount);

    setAllUsers(prev =>
      prev.map(u =>
        u.id === userId ? { ...u, wallet_balance: Math.max(0, Number(u.wallet_balance ?? 0) + deltaAmount) } : u
      )
    );

    if (isFirebaseConfigured) {
      try {
        const userRef = doc(db, 'users', userId);
        const snap = await getDoc(userRef);
        const remoteBal = snap.exists() ? Number((snap.data() as UserProfile).wallet_balance ?? 0) : currentLocalBal;
        await setDoc(
          userRef,
          { id: userId, wallet_balance: Math.max(0, remoteBal + deltaAmount) },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
      }
    }
    await updateSupabaseProfile(userId, { wallet_balance: nextLocalBal });

    const label = targetUser?.full_name || targetUser?.email || userId;
    const actionLabel = deltaAmount > 0 ? `Added RS ${deltaAmount}` : `Deducted RS ${Math.abs(deltaAmount)}`;
    showToast(`${actionLabel} (${label}) · New Balance: RS ${nextLocalBal.toLocaleString()}${reason ? ` · ${reason}` : ''}`);
  };

  const toggleBanUser = async (userId: string) => {
    const targetUser = allUsers.find(u => u.id === userId);
    const newStatus = !(targetUser?.is_banned ?? false);

    setAllUsers(prev =>
      prev.map(u => (u.id === userId ? { ...u, is_banned: newStatus } : u))
    );

    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'users', userId), { id: userId, is_banned: newStatus }, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
      }
    }
    await updateSupabaseProfile(userId, { is_banned: newStatus });

    const label = targetUser?.full_name || targetUser?.email || userId;
    showToast(newStatus ? `${label} has been BANNED.` : `${label} has been UNBANNED and restored.`);
  };

  const resetAllData = () => {
    localStorage.clear();
    setAllUsers([]);
    setCurrentUserId(null);
    setTournaments(INITIAL_TOURNAMENTS);
    setRegistrations([]);
    setDeposits([]);
    setWithdrawals([]);
    setTopupOrders([]);
    showToast('All local data cleared.');
  };

  return (
    <TournamentContext.Provider
      value={{
        currentUser,
        allUsers,
        tournaments,
        isGoogleLoading,
        authReady,
        myDeposits,
        myWithdrawals,
        myRegistrations,
        myTopUpOrders,
        adminDeposits: deposits,
        adminWithdrawals: withdrawals,
        adminTopUpOrders: topupOrders,
        isAdminModalOpen,
        isAdminUnlocked,
        adminError,
        openAdminModal,
        closeAdminModal,
        unlockAdmin,
        lockAdmin,
        toastMessage,
        showToast,
        supabaseConnected,
        refreshSupabaseSync,
        saveUserProgress,
        signInWithOAuth,
        loginWithRealGoogle,
        login,
        signup,
        loginWithGoogle,
        updateUserProfile,
        logout,
        checkSufficientBalance,
        submitDeposit,
        submitWithdrawal,
        joinTournament,
        buyTopUp,
        approveDeposit,
        rejectDeposit,
        approveWithdrawal,
        rejectAndRefundWithdrawal,
        createTournament,
        updateTournamentRoom,
        deleteTournament,
        updateTopUpStatus,
        adjustUserBalance,
        toggleBanUser,
        resetAllData
      }}
    >
      {children}
    </TournamentContext.Provider>
  );
};

export const useTournaments = () => {
  const context = useContext(TournamentContext);
  if (!context) {
    throw new Error('useTournaments must be used within a TournamentProvider');
  }
  return context;
};
