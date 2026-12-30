import React, { useState } from 'react';
import { useTournaments } from '../context/TournamentContext';
import { User, ShieldCheck, X, Smartphone, Gamepad2, Loader2, Copy, Check, AlertTriangle } from 'lucide-react';

interface AuthDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCashier: () => void;
}

export const AuthDrawer: React.FC<AuthDrawerProps> = ({ isOpen, onClose, onOpenCashier }) => {
  const {
    currentUser,
    login,
    signup,
    signInWithOAuth,
    isGoogleLoading,
    updateUserProfile,
    logout,
    tournaments,
    showToast
  } = useTournaments();

  const [mode, setMode] = useState<'profile' | 'login' | 'signup'>(currentUser ? 'profile' : 'login');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);
  const [copiedHost, setCopiedHost] = useState(false);

  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [gameUid, setGameUid] = useState('');

  // Profile Edit State
  const [editPhone, setEditPhone] = useState(currentUser?.phone || '');
  const [editGameUid, setEditGameUid] = useState(currentUser?.game_uid || '');
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  React.useEffect(() => {
    if (currentUser) {
      setMode('profile');
      setEditPhone(currentUser.phone || '');
      setEditGameUid(currentUser.game_uid || '');
      setAuthError(null);
      setUnauthorizedHost(null);
    } else {
      setMode('login');
    }
  }, [currentUser]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setUnauthorizedHost(null);
    setIsSubmitting(true);
    try {
      const res = await login(email);
      if (res.success) {
        onClose();
      } else {
        setAuthError(res.message);
        showToast(res.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setUnauthorizedHost(null);
    if (!email || !fullName || !phone || !gameUid) {
      const msg = 'All fields are required for verified tournament profiles.';
      setAuthError(msg);
      showToast(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      // STRICT REQUIREMENT: Initial balance rule = strictly 0 RS & 1 account per Gmail
      const res = await signup({
        email,
        full_name: fullName,
        phone,
        game_uid: gameUid
      });

      if (res.success) {
        onClose();
      } else {
        setAuthError(res.message);
        showToast(res.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInitiateGoogleAuth = async () => {
    setAuthError(null);
    setUnauthorizedHost(null);
    const res = await signInWithOAuth({ provider: 'google' });
    if (res.success) {
      onClose();
    } else if (res.redirecting) {
      // Browser is navigating to Google OAuth
      return;
    } else if (res.unauthorizedDomain) {
      setUnauthorizedHost(res.currentDomain || (typeof window !== 'undefined' ? window.location.hostname : ''));
      setAuthError(res.message);
    } else if (res.message) {
      setAuthError(res.message);
    }
  };

  const handleCopyHost = () => {
    if (!unauthorizedHost) return;
    navigator.clipboard.writeText(unauthorizedHost).catch(() => {});
    setCopiedHost(true);
    showToast(`Copied domain: ${unauthorizedHost}`);
    setTimeout(() => setCopiedHost(false), 2000);
  };

  const handleSaveProfileEdits = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile({
      phone: editPhone.trim(),
      game_uid: editGameUid.trim()
    });
    setIsEditingProfile(false);
  };

  const registeredMatches = currentUser
    ? tournaments.filter(t => t.registered_players.includes(currentUser.id))
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="relative bg-[#1A1A1A] border border-[#333333] rounded-xl max-w-md w-full p-6 text-left shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#262626] mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-[#E50914] flex items-center justify-center text-white font-bold text-sm">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white uppercase font-['Outfit']">
                {currentUser && mode === 'profile'
                  ? 'Gamer Profile & Privacy'
                  : mode === 'signup'
                  ? 'Create Tournament Account'
                  : 'Player Authentication'}
              </h3>
              <p className="text-[11px] text-[#888888]">
                {currentUser && mode === 'profile'
                  ? `1 Account per Gmail · Auto-Saved · ID: ${currentUser.id.slice(0, 14)}...`
                  : '1 Account per Gmail · Auto-Saves Progress · RS 0 default'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-[#888888] hover:text-white p-1 rounded transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Inline Error / GitHub Pages Authorized Domain Guide */}
        {unauthorizedHost && (
          <div className="mb-4 p-3 rounded-lg bg-amber-950/50 border border-amber-600/50 text-[11px] text-amber-100 space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-amber-300">Authorize this domain for Google Login</p>
                <p className="text-amber-100/90 mt-0.5 leading-relaxed">
                  Add this host in <strong>Firebase Console → Authentication → Settings → Authorized domains</strong>:
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 bg-black/50 border border-amber-700/50 rounded px-2.5 py-1.5 font-mono text-white">
              <span className="truncate">{unauthorizedHost}</span>
              <button
                type="button"
                onClick={handleCopyHost}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[10px] font-sans font-semibold shrink-0"
              >
                {copiedHost ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedHost ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        {authError && !unauthorizedHost && (
          <div className="mb-4 p-3 rounded-lg bg-red-950/50 border border-red-700/50 text-[11px] text-red-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        {/* Profile Mode */}
        {currentUser && mode === 'profile' ? (
          <div className="space-y-4">
            {/* Identity Card */}
            <div className="bg-[#141414] border border-[#262626] rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-[#E50914] flex items-center justify-center text-white font-black text-xs">
                    {(currentUser.full_name || 'G').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <span className="text-sm font-bold text-white block leading-tight">{currentUser.full_name}</span>
                    <span className="text-[11px] text-[#888888]">{currentUser.email}</span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-[#E50914]/20 text-[#E50914] px-2 py-0.5 rounded">
                    Role: {currentUser.role}
                  </span>
                  {currentUser.auth_provider === 'google' && (
                    <span className="text-[10px] font-semibold text-blue-400 bg-blue-950/40 border border-blue-800/40 px-1.5 py-0.5 rounded flex items-center gap-1">
                      <svg className="w-2.5 h-2.5" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                      </svg>
                      Google Verified
                    </span>
                  )}
                </div>
              </div>

              {/* RLS Zero-Leakage Privacy Badge */}
              <div className="bg-[#111827]/70 border border-blue-900/40 rounded p-2 text-[11px] text-blue-300 flex items-center gap-1.5 mb-3">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>Zero Data Leakage: Records isolated to UID <code className="font-mono text-white text-[10px]">{currentUser.id.slice(0, 10)}...</code></span>
              </div>

              {/* Editable Phone and Game UID */}
              {isEditingProfile ? (
                <form onSubmit={handleSaveProfileEdits} className="space-y-2 mt-2 pt-2 border-t border-[#262626]">
                  <div>
                    <label className="block text-[11px] text-[#888888] mb-1">In-Game UID (Free Fire / PUBG)</label>
                    <input
                      type="text"
                      value={editGameUid}
                      onChange={e => setEditGameUid(e.target.value)}
                      placeholder="e.g. 51239845"
                      className="w-full bg-[#181818] border border-[#333333] rounded px-2.5 py-1 text-xs text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#888888] mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={editPhone}
                      onChange={e => setEditPhone(e.target.value)}
                      placeholder="03XXXXXXXXX"
                      className="w-full bg-[#181818] border border-[#333333] rounded px-2.5 py-1 text-xs text-white font-mono"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="text-xs text-[#888888] hover:text-white px-2 py-1"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="text-xs bg-[#E50914] hover:bg-[#B81D24] text-white px-3 py-1 rounded font-bold uppercase"
                    >
                      Save Profile
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-1.5 text-xs text-[#A3A3A3]">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Gamepad2 className="w-3.5 h-3.5 text-[#888888]" />
                      <span>In-Game UID:</span>
                    </span>
                    <span className="font-mono text-white font-bold">
                      {currentUser.game_uid || <span className="text-[#666666] italic">Not set</span>}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-[#888888]" />
                      <span>Phone:</span>
                    </span>
                    <span className="font-mono text-white">
                      {currentUser.phone || <span className="text-[#666666] italic">Not set</span>}
                    </span>
                  </div>
                  <div className="text-right pt-1">
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(true)}
                      className="text-[11px] text-[#E50914] hover:underline font-semibold"
                    >
                      Edit In-Game UID & Phone
                    </button>
                  </div>
                </div>
              )}

              {/* Wallet Summary */}
              <div className="mt-4 pt-3 border-t border-[#262626] flex items-center justify-between">
                <div>
                  <span className="block text-[11px] text-[#888888]">Active Wallet Balance</span>
                  <span className="text-xl font-black font-mono text-white">
                    RS {(currentUser.wallet_balance ?? 0).toLocaleString()}
                  </span>
                </div>
                <button
                  onClick={() => {
                    onClose();
                    onOpenCashier();
                  }}
                  className="px-3 py-1.5 bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase rounded transition-colors"
                >
                  Deposit / Withdraw
                </button>
              </div>
            </div>

            {/* Registered Matches Summary */}
            <div className="bg-[#141414] border border-[#262626] rounded-lg p-3 text-xs">
              <div className="flex items-center justify-between text-[#888888] mb-1">
                <span>Joined Tournaments:</span>
                <span className="text-white font-bold font-mono">{registeredMatches.length} Matches</span>
              </div>
              <p className="text-[11px] text-[#666666]">
                Room credentials unlock in the match card 15 minutes before start.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-between">
              <span className="text-[11px] text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Progress & data auto-saved</span>
              </span>
              <button
                onClick={logout}
                className="text-xs text-[#E50914] hover:underline font-semibold"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : mode === 'login' ? (
          /* Login Form with Google One-Click Auth */
          <div className="space-y-4">
            {/* GOOGLE SIGN IN BUTTON */}
            <div>
              <button
                type="button"
                disabled={isGoogleLoading}
                onClick={handleInitiateGoogleAuth}
                className="w-full py-2.5 px-4 bg-white hover:bg-neutral-100 disabled:bg-neutral-200 text-neutral-900 text-xs font-bold rounded flex items-center justify-center gap-3 transition-colors shadow-md disabled:cursor-not-allowed"
              >
                {isGoogleLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-neutral-700" />
                    <span>Connecting to Google...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                    </svg>
                    <span>Continue with Google (Gmail)</span>
                  </>
                )}
              </button>
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#888888] px-1">
                <span className="flex items-center gap-1 text-emerald-400">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Session Persisted</span>
                </span>
                <span>Default: RS 0 Wallet</span>
              </div>
            </div>

            <div className="flex items-center gap-3 my-2">
              <div className="flex-1 h-px bg-[#262626]" />
              <span className="text-[11px] text-[#777777] uppercase font-semibold">Or with Email</span>
              <div className="flex-1 h-px bg-[#262626]" />
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <div>
                <label className="block text-xs text-[#888888] mb-1">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E50914]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs text-[#888888] mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E50914]"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 bg-[#E50914] hover:bg-[#B81D24] disabled:bg-[#7A1217] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Checking Account...</span>
                  </>
                ) : (
                  'Sign In with Email'
                )}
              </button>

              <div className="pt-2 text-center text-xs text-[#888888]">
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setMode('signup');
                  }}
                  className="text-[#E50914] font-semibold hover:underline"
                >
                  Create Account (0 RS)
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Signup Form */
          <div className="space-y-3">
            <div>
              <button
                type="button"
                disabled={isGoogleLoading}
                onClick={handleInitiateGoogleAuth}
                className="w-full py-2.5 px-4 bg-white hover:bg-neutral-100 disabled:bg-neutral-200 text-neutral-900 text-xs font-bold rounded flex items-center justify-center gap-3 transition-colors shadow-md disabled:cursor-not-allowed"
              >
                {isGoogleLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-neutral-700" />
                    <span>Connecting to Google...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                    </svg>
                    <span>Instant Sign-Up with Google</span>
                  </>
                )}
              </button>
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#888888] px-1">
                <span className="flex items-center gap-1 text-emerald-400">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Session Persisted</span>
                </span>
                <span>Default: RS 0 Wallet</span>
              </div>
            </div>

            <div className="flex items-center gap-3 my-1">
              <div className="flex-1 h-px bg-[#262626]" />
              <span className="text-[11px] text-[#777777] uppercase font-semibold">Or Custom Email</span>
              <div className="flex-1 h-px bg-[#262626]" />
            </div>

            <form onSubmit={handleSignupSubmit} className="space-y-2.5">
              <div>
                <label className="block text-xs text-[#888888] mb-1">Full Legal Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="e.g. Asad Ullah"
                  className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#E50914]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs text-[#888888] mb-1">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="player@gmail.com"
                  className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#E50914]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-[#888888] mb-1">Mobile Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="03421234567"
                    className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#888888] mb-1">In-Game UID</label>
                  <input
                    type="text"
                    value={gameUid}
                    onChange={e => setGameUid(e.target.value)}
                    placeholder="e.g. 51239845"
                    className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#888888] mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#E50914]"
                  required
                />
              </div>

              {/* One Gmail Rule & Initial Balance Notice */}
              <div className="p-2 rounded bg-[#141414] border border-[#262626] text-[11px] text-[#A3A3A3]">
                <strong className="text-white">Strict Account Guard:</strong> Only <strong className="text-white">1 account per Gmail</strong> is allowed, starting at <strong className="text-emerald-400 font-mono">RS 0</strong>.
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 bg-[#E50914] hover:bg-[#B81D24] disabled:bg-[#7A1217] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Verifying Gmail...</span>
                  </>
                ) : (
                  'Register Account (0 RS Balance)'
                )}
              </button>

              <div className="pt-2 text-center text-xs text-[#888888]">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setMode('login');
                  }}
                  className="text-[#E50914] font-semibold hover:underline"
                >
                  Sign In
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
