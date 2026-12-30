import { createClient, SupabaseClient, User as SupabaseUser, Session } from '@supabase/supabase-js';
import {
  SupabaseConfig,
  UserProfile,
  Tournament,
  TournamentRegistration,
  DepositRequest,
  WithdrawalRequest,
  TopUpOrder
} from '../types';

const STORAGE_KEY_SUPABASE = 'netflix_tournament_supabase_config';
const FALLBACK_URL = 'https://placeholder-project.supabase.co';
const FALLBACK_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.placeholder-anon-key';

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

/**
 * Validates whether a given string is a valid HTTP or HTTPS URL
 */
export function isValidHttpUrl(stringUrl: string | undefined | null): boolean {
  if (!stringUrl || typeof stringUrl !== 'string') return false;
  const trimmed = stringUrl.trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getSupabaseConfig(): SupabaseConfig {
  let envUrl = '';
  let envKey = '';

  try {
    envUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
    envKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';
  } catch {
    // env not available
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = localStorage.getItem(STORAGE_KEY_SUPABASE);
      if (saved) {
        const parsed = JSON.parse(saved);
        const candidateUrl = parsed?.supabaseUrl;
        const candidateKey = parsed?.supabaseAnonKey;

        if (isValidHttpUrl(candidateUrl)) {
          const isConnected = Boolean(
            candidateKey &&
            candidateKey.length > 10 &&
            !candidateUrl.includes('placeholder') &&
            !candidateUrl.includes('your-project')
          );
          return {
            supabaseUrl: candidateUrl,
            supabaseAnonKey: candidateKey || '',
            isConnected
          };
        } else {
          localStorage.removeItem(STORAGE_KEY_SUPABASE);
        }
      }
    }
  } catch (e) {
    console.warn('Failed to parse saved supabase config:', e);
  }

  const validEnv = isValidHttpUrl(envUrl);
  return {
    supabaseUrl: validEnv ? envUrl : '',
    supabaseAnonKey: envKey,
    isConnected: Boolean(validEnv && envKey && !envUrl.includes('placeholder') && !envUrl.includes('your-project'))
  };
}

export function saveSupabaseConfig(url: string, key: string): SupabaseConfig {
  let cleanUrl = url.trim().replace(/\/$/, '');
  const cleanKey = key.trim();

  if (cleanUrl && !cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    cleanUrl = `https://${cleanUrl}`;
  }

  const valid = isValidHttpUrl(cleanUrl);
  const isConnected = Boolean(
    valid &&
    cleanKey.length > 10 &&
    !cleanUrl.includes('your-project') &&
    !cleanUrl.includes('placeholder')
  );

  const config: SupabaseConfig = {
    supabaseUrl: valid ? cleanUrl : '',
    supabaseAnonKey: cleanKey,
    isConnected
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    if (valid) {
      localStorage.setItem(STORAGE_KEY_SUPABASE, JSON.stringify(config));
    } else {
      localStorage.removeItem(STORAGE_KEY_SUPABASE);
    }
  }

  // Invalidate cached client so subsequent calls use the updated credentials
  cachedClient = null;
  cachedSignature = '';

  return config;
}

/**
 * Returns an active, configured SupabaseClient (or null if Supabase is not configured).
 * Always reflects the latest credentials saved via env or Admin configuration.
 */
export function getActiveSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg.isConnected || !isValidHttpUrl(cfg.supabaseUrl) || !cfg.supabaseAnonKey) {
    return null;
  }

  const signature = `${cfg.supabaseUrl}::${cfg.supabaseAnonKey}`;
  if (cachedClient && cachedSignature === signature) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: {
        persistSession: Boolean(typeof window !== 'undefined' && window.localStorage),
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
    cachedSignature = signature;
    return cachedClient;
  } catch (err) {
    console.warn('Error creating active Supabase client:', err);
    return null;
  }
}

function createSafeSupabaseClient(): SupabaseClient {
  const active = getActiveSupabaseClient();
  if (active) return active;

  return createClient(FALLBACK_URL, FALLBACK_KEY, {
    auth: {
      persistSession: false
    }
  });
}

export const supabase: SupabaseClient = createSafeSupabaseClient();

/**
 * Initiates Google OAuth Sign-In via Supabase Auth
 */
export async function signInWithGoogleOAuth(): Promise<{ error: Error | null; data: any }> {
  const activeClient = getActiveSupabaseClient();

  if (!activeClient) {
    return {
      error: new Error('SUPABASE_NOT_CONFIGURED'),
      data: null
    };
  }

  try {
    const { data, error } = await activeClient.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: typeof window !== 'undefined' ? window.location.origin : '',
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        }
      }
    });

    return { data, error };
  } catch (err: any) {
    return { error: err, data: null };
  }
}

/**
 * Auth state change listener using active Supabase client
 */
export function subscribeToAuthChanges(
  onSessionChange: (session: Session | null, user: SupabaseUser | null) => void
) {
  const activeClient = getActiveSupabaseClient();
  if (!activeClient) return () => {};

  try {
    const { data: { subscription } } = activeClient.auth.onAuthStateChange((_event, session) => {
      onSessionChange(session, session?.user || null);
    });

    return () => {
      subscription.unsubscribe();
    };
  } catch (err) {
    console.warn('Auth state change subscription error:', err);
    return () => {};
  }
}

/**
 * Validates connection against real Supabase instance
 */
export async function testSupabaseConnection(url: string, anonKey: string): Promise<{ success: boolean; message: string }> {
  if (!url || !anonKey) {
    return { success: false, message: 'Please provide both Supabase Project URL and Anon API Key.' };
  }

  let formattedUrl = url.trim().replace(/\/$/, '');
  if (!formattedUrl.startsWith('http://') && !formattedUrl.startsWith('https://')) {
    formattedUrl = `https://${formattedUrl}`;
  }

  if (!isValidHttpUrl(formattedUrl)) {
    return { success: false, message: 'Invalid URL format. Must be a valid URL like https://xyz.supabase.co' };
  }

  try {
    const client = createClient(formattedUrl, anonKey);
    const { error } = await client.from('tournaments').select('id').limit(1);

    if (!error) {
      return { success: true, message: 'Successfully connected to live Supabase database with RLS!' };
    } else if (
      error.code === 'PGRST116' ||
      error.message?.includes('relation "public.tournaments" does not exist') ||
      error.code === '42P01'
    ) {
      return { success: true, message: 'Connected to Supabase! (Tables pending: please execute SQL schema in SQL Editor).' };
    } else {
      return { success: false, message: `Supabase Error: ${error.message}` };
    }
  } catch (err: any) {
    return { success: false, message: err.message || 'Network error attempting to reach Supabase project.' };
  }
}

// ==============================================================================
// SUPABASE PERSISTENCE & SYNC HELPERS
// Saves and restores users, tournaments, registrations, deposits, withdrawals & top-ups
// so players resume right where they left off.
// ==============================================================================

export interface SupabaseSnapshot {
  profiles: UserProfile[];
  tournaments: Tournament[];
  registrations: TournamentRegistration[];
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  topups: TopUpOrder[];
}

export async function fetchSupabaseData(): Promise<Partial<SupabaseSnapshot> | null> {
  const client = getActiveSupabaseClient();
  if (!client) return null;

  const result: Partial<SupabaseSnapshot> = {};

  try {
    const [profilesRes, tournamentsRes, regsRes, depsRes, wthsRes, topsRes] = await Promise.allSettled([
      client.from('profiles').select('*'),
      client.from('tournaments').select('*'),
      client.from('tournament_registrations').select('*'),
      client.from('deposits').select('*').order('created_at', { ascending: false }),
      client.from('withdrawals').select('*').order('created_at', { ascending: false }),
      client.from('topups').select('*').order('created_at', { ascending: false })
    ]);

    if (profilesRes.status === 'fulfilled' && !profilesRes.value.error && profilesRes.value.data) {
      result.profiles = profilesRes.value.data.map((p: any) => ({
        ...p,
        wallet_balance: Number(p.wallet_balance ?? 0)
      })) as UserProfile[];
    }
    if (tournamentsRes.status === 'fulfilled' && !tournamentsRes.value.error && tournamentsRes.value.data) {
      result.tournaments = tournamentsRes.value.data.map((t: any) => ({
        ...t,
        entry_fee: Number(t.entry_fee ?? 0),
        prize_pool: Number(t.prize_pool ?? 0),
        per_kill_reward: Number(t.per_kill_reward ?? 0),
        max_slots: Number(t.max_slots ?? 48),
        registered_players: Array.isArray(t.registered_players) ? t.registered_players : [],
        rules: Array.isArray(t.rules) ? t.rules : []
      })) as Tournament[];
    }
    if (regsRes.status === 'fulfilled' && !regsRes.value.error && regsRes.value.data) {
      result.registrations = regsRes.value.data.map((r: any) => ({
        ...r,
        paid_fee: Number(r.paid_fee ?? 0)
      })) as TournamentRegistration[];
    }
    if (depsRes.status === 'fulfilled' && !depsRes.value.error && depsRes.value.data) {
      result.deposits = depsRes.value.data.map((d: any) => ({
        ...d,
        amount: Number(d.amount ?? 0)
      })) as DepositRequest[];
    }
    if (wthsRes.status === 'fulfilled' && !wthsRes.value.error && wthsRes.value.data) {
      result.withdrawals = wthsRes.value.data.map((w: any) => ({
        ...w,
        amount: Number(w.amount ?? 0)
      })) as WithdrawalRequest[];
    }
    if (topsRes.status === 'fulfilled' && !topsRes.value.error && topsRes.value.data) {
      result.topups = topsRes.value.data.map((o: any) => ({
        ...o,
        amount_cost: Number(o.amount_cost ?? 0)
      })) as TopUpOrder[];
    }
  } catch (err) {
    console.warn('[Supabase Sync] Fetch notice:', err);
  }

  return result;
}

export async function upsertSupabaseProfile(profile: UserProfile): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client.from('profiles').upsert(
      {
        id: profile.id,
        email: profile.email,
        full_name: profile.full_name,
        phone: profile.phone || '',
        game_uid: profile.game_uid || '',
        wallet_balance: profile.wallet_balance ?? 0,
        role: profile.role || 'user',
        auth_provider: profile.auth_provider || 'email',
        avatar_url: profile.avatar_url || null,
        is_banned: Boolean(profile.is_banned),
        created_at: profile.created_at,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('[Supabase] Profile sync notice:', err);
  }
}

export async function updateSupabaseProfile(id: string, patch: Partial<UserProfile>): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client
      .from('profiles')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id);
  } catch (err) {
    console.warn('[Supabase] Profile update notice:', err);
  }
}

export async function upsertSupabaseTournament(tournament: Tournament): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client.from('tournaments').upsert(tournament, { onConflict: 'id' });
  } catch (err) {
    console.warn('[Supabase] Tournament sync notice:', err);
  }
}

export async function updateSupabaseTournament(id: string, patch: Partial<Tournament>): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client.from('tournaments').update(patch).eq('id', id);
  } catch (err) {
    console.warn('[Supabase] Tournament update notice:', err);
  }
}

export async function deleteSupabaseTournament(id: string): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client.from('tournaments').delete().eq('id', id);
  } catch (err) {
    console.warn('[Supabase] Tournament delete notice:', err);
  }
}

export async function insertSupabaseRegistration(reg: TournamentRegistration): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client.from('tournament_registrations').upsert(reg, { onConflict: 'id' });
  } catch (err) {
    console.warn('[Supabase] Registration sync notice:', err);
  }
}

export async function upsertSupabaseDeposit(deposit: DepositRequest): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client.from('deposits').upsert(deposit, { onConflict: 'id' });
  } catch (err) {
    console.warn('[Supabase] Deposit sync notice:', err);
  }
}

export async function updateSupabaseDeposit(id: string, patch: Partial<DepositRequest>): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client.from('deposits').update(patch).eq('id', id);
  } catch (err) {
    console.warn('[Supabase] Deposit update notice:', err);
  }
}

export async function upsertSupabaseWithdrawal(withdrawal: WithdrawalRequest): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client.from('withdrawals').upsert(withdrawal, { onConflict: 'id' });
  } catch (err) {
    console.warn('[Supabase] Withdrawal sync notice:', err);
  }
}

export async function updateSupabaseWithdrawal(id: string, patch: Partial<WithdrawalRequest>): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client.from('withdrawals').update(patch).eq('id', id);
  } catch (err) {
    console.warn('[Supabase] Withdrawal update notice:', err);
  }
}

export async function upsertSupabaseTopUp(order: TopUpOrder): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client.from('topups').upsert(order, { onConflict: 'id' });
  } catch (err) {
    console.warn('[Supabase] Top-up sync notice:', err);
  }
}

export async function updateSupabaseTopUp(id: string, patch: Partial<TopUpOrder>): Promise<void> {
  const client = getActiveSupabaseClient();
  if (!client) return;
  try {
    await client.from('topups').update(patch).eq('id', id);
  } catch (err) {
    console.warn('[Supabase] Top-up update notice:', err);
  }
}
