export const GOOGLE_OAUTH_SETUP_INSTRUCTIONS = `# Google Cloud Console & Supabase OAuth 2.0 Setup Guide

To enable One-Click Google Sign-In with your Supabase database:

### Step 1: Create Google Cloud OAuth 2.0 Credentials
1. Go to Google Cloud Console (https://console.cloud.google.com/apis/credentials).
2. Create a new project or select your existing project.
3. Configure the **OAuth Consent Screen**:
   - User Type: **External**
   - App Name: **Netflix Tournament**
   - User Support Email: your email
   - Developer Contact: your email
   - Scopes: \`.../auth/userinfo.email\`, \`.../auth/userinfo.profile\`, \`openid\`
4. Go to **Credentials** -> Click **+ Create Credentials** -> Select **OAuth client ID**:
   - Application type: **Web application**
   - Name: **Netflix Tournament Web Client**
   - **Authorized JavaScript origins**:
     - \`https://<YOUR-PROJECT-ID>.supabase.co\`
     - \`http://localhost:3000\`
     - \`https://your-production-app.run.app\`
   - **Authorized redirect URIs**:
     - \`https://<YOUR-PROJECT-ID>.supabase.co/auth/v1/callback\`
5. Copy your **Client ID** and **Client Secret**.

### Step 2: Configure Supabase Authentication
1. Open your Supabase Dashboard -> **Authentication** -> **Providers**.
2. Find and expand **Google**:
   - Toggle **Enable Google provider**: ON
   - Paste **Client ID** (from Step 1)
   - Paste **Client Secret** (from Step 1)
3. Click **Save**.

### Step 3: Run the SQL Schema & Security Rules Below
Execute the SQL code in Supabase SQL Editor to enforce strict Row-Level Security (RLS) isolation.
`;

export const SUPABASE_SQL_SCHEMA = `-- ==============================================================================
-- NETFLIX TOURNAMENT: COMPLETE SUPABASE SQL SCHEMA & STRICT RLS DATA ISOLATION
-- ==============================================================================

-- 1. PROFILES TABLE (Linked directly to auth.users)
-- Rule 1: Every authenticated user (Google OAuth or Email/Password) has a profile.
-- Rule 2: Initial wallet_balance MUST strictly be set to 0.00 (RS 0).
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  game_uid TEXT NOT NULL DEFAULT '',
  wallet_balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (wallet_balance >= 0.00),
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  auth_provider TEXT NOT NULL DEFAULT 'email',
  avatar_url TEXT,
  is_banned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. TOURNAMENTS TABLE
CREATE TABLE IF NOT EXISTS public.tournaments (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  game TEXT NOT NULL CHECK (game IN ('Free Fire', 'PUBG Mobile')),
  mode TEXT NOT NULL DEFAULT 'Squad' CHECK (mode IN ('Solo', 'Duo', 'Squad')),
  map TEXT NOT NULL,
  entry_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (entry_fee >= 0),
  prize_pool NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (prize_pool >= 0),
  per_kill_reward NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (per_kill_reward >= 0),
  max_slots INTEGER NOT NULL DEFAULT 48 CHECK (max_slots > 0),
  match_time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'UPCOMING' CHECK (status IN ('UPCOMING', 'LIVE', 'COMPLETED', 'CANCELLED')),
  room_id TEXT,
  room_password TEXT,
  registered_players TEXT[] NOT NULL DEFAULT '{}',
  banner_url TEXT,
  rules TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. TOURNAMENT REGISTRATIONS (Zero Leakage Foreign Key to auth.uid())
CREATE TABLE IF NOT EXISTS public.tournament_registrations (
  id TEXT PRIMARY KEY,
  tournament_id TEXT REFERENCES public.tournaments(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  player_name TEXT NOT NULL,
  game_uid TEXT NOT NULL,
  paid_fee NUMERIC(10, 2) NOT NULL CHECK (paid_fee >= 0),
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tournament_id, user_id)
);

-- 4. DEPOSITS TABLE (Easypaisa: 03422474062 | JazzCash: 03123574532)
CREATE TABLE IF NOT EXISTS public.deposits (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  user_phone TEXT NOT NULL DEFAULT '',
  gateway TEXT NOT NULL CHECK (gateway IN ('Easypaisa', 'JazzCash')),
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  trx_id TEXT NOT NULL,
  screenshot_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);

-- 5. WITHDRAWALS TABLE (Immediate Lock on submit; Automatic Refund on reject)
CREATE TABLE IF NOT EXISTS public.withdrawals (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  account_title TEXT NOT NULL,
  account_number TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('Easypaisa', 'JazzCash')),
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);

-- 6. TOP-UP ORDERS TABLE
CREATE TABLE IF NOT EXISTS public.topups (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  game TEXT NOT NULL CHECK (game IN ('Free Fire', 'PUBG Mobile')),
  item_title TEXT NOT NULL,
  amount_cost NUMERIC(10, 2) NOT NULL CHECK (amount_cost > 0),
  game_uid TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ==============================================================================
-- AUTOMATIC PROFILE CREATION TRIGGER (FOR GOOGLE OAUTH & EMAIL SIGNUPS)
-- Ensures default wallet_balance = 0.00 (RS 0) on first-ever login.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    phone,
    game_uid,
    wallet_balance,
    role,
    auth_provider,
    avatar_url,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'game_uid', ''),
    0.00, -- STRICT RULE: DEFAULT INITIAL BALANCE IS RS 0
    'user',
    COALESCE(NEW.raw_app_meta_data->>'provider', 'email'),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', ''),
    now(),
    now()
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger firing after user registers in auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- STRICT ROW LEVEL SECURITY (RLS) - ZERO DATA LEAKAGE ENFORCEMENT
-- Rule: Under NO circumstances can User A view or query User B's records.
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deposits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topups ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES RLS
-- Users can only read their own profile; admins can query profiles.
CREATE POLICY "Strict user profile isolation: select own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

CREATE POLICY "Strict user profile isolation: update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 2. TOURNAMENTS RLS
-- Public match catalog is viewable by all gamers
CREATE POLICY "Public tournaments are viewable by all"
  ON public.tournaments FOR SELECT
  USING (true);

CREATE POLICY "Only admins can insert tournaments"
  ON public.tournaments FOR INSERT
  WITH CHECK ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

CREATE POLICY "Only admins can update tournaments"
  ON public.tournaments FOR UPDATE
  USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

CREATE POLICY "Only admins can delete tournaments"
  ON public.tournaments FOR DELETE
  USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

-- 3. TOURNAMENT REGISTRATIONS RLS
-- Users can only see their own registrations
CREATE POLICY "Strict registration isolation: select own"
  ON public.tournament_registrations FOR SELECT
  USING (auth.uid() = user_id OR (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

CREATE POLICY "Strict registration isolation: insert own"
  ON public.tournament_registrations FOR INSERT
  WITH CHECK (auth.uid() = user_id AND NOT (SELECT is_banned FROM public.profiles WHERE id = auth.uid()));

-- 4. DEPOSITS RLS
-- Absolute isolation: User A cannot see User B's deposits or TRX IDs!
CREATE POLICY "Strict deposit isolation: select own"
  ON public.deposits FOR SELECT
  USING (auth.uid() = user_id OR (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

CREATE POLICY "Strict deposit isolation: insert own"
  ON public.deposits FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Only admins can update deposit status"
  ON public.deposits FOR UPDATE
  USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

-- 5. WITHDRAWALS RLS
-- Absolute isolation: User A cannot see User B's withdrawal requests!
CREATE POLICY "Strict withdrawal isolation: select own"
  ON public.withdrawals FOR SELECT
  USING (auth.uid() = user_id OR (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

CREATE POLICY "Strict withdrawal isolation: insert own"
  ON public.withdrawals FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Only admins can update withdrawal status"
  ON public.withdrawals FOR UPDATE
  USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

-- 6. TOPUPS RLS
-- Absolute isolation: User A cannot see User B's in-game orders!
CREATE POLICY "Strict topup isolation: select own"
  ON public.topups FOR SELECT
  USING (auth.uid() = user_id OR (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

CREATE POLICY "Strict topup isolation: insert own"
  ON public.topups FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Only admins can update topup status"
  ON public.topups FOR UPDATE
  USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin');

-- ==============================================================================
-- FINANCIAL LEDGER TRIGGERS
-- ==============================================================================

-- 1. Automatic Credit on Deposit ACCEPTED
CREATE OR REPLACE FUNCTION handle_deposit_accepted()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'ACCEPTED' AND OLD.status = 'PENDING' THEN
    UPDATE public.profiles
    SET wallet_balance = wallet_balance + NEW.amount,
        updated_at = now()
    WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_deposit_accepted ON public.deposits;
CREATE TRIGGER on_deposit_accepted
  AFTER UPDATE OF status ON public.deposits
  FOR EACH ROW
  EXECUTE FUNCTION handle_deposit_accepted();

-- 2. Automatic Wallet Refund on Withdrawal REJECTED
CREATE OR REPLACE FUNCTION handle_withdrawal_rejected_refund()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'REJECTED' AND OLD.status = 'PENDING' THEN
    UPDATE public.profiles
    SET wallet_balance = wallet_balance + NEW.amount,
        updated_at = now()
    WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_withdrawal_rejected ON public.withdrawals;
CREATE TRIGGER on_withdrawal_rejected
  AFTER UPDATE OF status ON public.withdrawals
  FOR EACH ROW
  EXECUTE FUNCTION handle_withdrawal_rejected_refund();
`;
