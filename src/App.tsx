import React, { useState } from 'react';
import { TournamentProvider, useTournaments } from './context/TournamentContext';
import { Navbar } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { TournamentCard } from './components/TournamentCard';
import { TopUpStore } from './components/TopUpStore';
import { CashierModal } from './components/CashierModal';
import { AuthDrawer } from './components/AuthDrawer';
import { SecretAdminPanel } from './components/SecretAdminPanel';
import { Toast } from './components/Toast';
import { ProtectedRoute } from './components/ProtectedRoute';
import { VideoStudio } from './components/VideoStudio';
import { GameTitle, AppTab } from './types';
import { Trophy, ShieldCheck, Flame, Crosshair, HelpCircle, CheckCircle2 } from 'lucide-react';

const VALID_TABS: AppTab[] = ['tournaments', 'topup', 'cashier', 'mymatches', 'rules', 'videostudio'];
const UI_TAB_KEY = 'netflix_tournament_ui_tab';
const UI_FILTER_KEY = 'netflix_tournament_ui_filter';
const UI_SCROLL_KEY = 'netflix_tournament_ui_scroll';

function TournamentPlatform() {
  const { tournaments, currentUser, saveUserProgress, showToast } = useTournaments();
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    try {
      const saved = localStorage.getItem(UI_TAB_KEY) as AppTab | null;
      return saved && VALID_TABS.includes(saved) ? saved : 'tournaments';
    } catch {
      return 'tournaments';
    }
  });
  const [videoStudioPrompt] = useState<string>('');
  const [gameFilter, setGameFilter] = useState<'ALL' | GameTitle>(() => {
    try {
      const saved = localStorage.getItem(UI_FILTER_KEY);
      if (saved === 'Free Fire' || saved === 'PUBG Mobile' || saved === 'ALL') return saved;
      return 'ALL';
    } catch {
      return 'ALL';
    }
  });

  const restoredUserIdRef = React.useRef<string | null>(null);
  const initialLocalScrollRestoredRef = React.useRef(false);

  // Restore scroll position on initial page load (guests & returning users)
  React.useEffect(() => {
    if (initialLocalScrollRestoredRef.current) return;
    initialLocalScrollRestoredRef.current = true;
    try {
      const savedY = Number(localStorage.getItem(UI_SCROLL_KEY) || 0);
      if (Number.isFinite(savedY) && savedY > 100) {
        requestAnimationFrame(() => {
          setTimeout(() => {
            window.scrollTo({ top: savedY, behavior: 'auto' });
          }, 120);
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Restore saved cloud progress (tab, game filter, scrollY) when user logs in / resumes on any device
  React.useEffect(() => {
    if (!currentUser) {
      restoredUserIdRef.current = null;
      return;
    }
    if (restoredUserIdRef.current === currentUser.id) return;
    const saved = currentUser.last_state;
    if (!saved) {
      restoredUserIdRef.current = currentUser.id;
      return;
    }
    restoredUserIdRef.current = currentUser.id;

    if (saved.last_tab && VALID_TABS.includes(saved.last_tab)) {
      setActiveTab(saved.last_tab);
    }
    if (
      saved.last_game_filter === 'ALL' ||
      saved.last_game_filter === 'Free Fire' ||
      saved.last_game_filter === 'PUBG Mobile'
    ) {
      setGameFilter(saved.last_game_filter);
    }
    if (typeof saved.last_scroll_y === 'number' && saved.last_scroll_y > 80) {
      setTimeout(() => {
        window.scrollTo({ top: saved.last_scroll_y, behavior: 'auto' });
      }, 180);
    }
    if (saved.last_tab && saved.last_tab !== 'tournaments') {
      showToast('Resumed right where you left off!');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.last_state]);

  // Save activeTab & gameFilter immediately to local cache and debounced to Firestore
  React.useEffect(() => {
    saveUserProgress({ last_tab: activeTab, last_game_filter: gameFilter });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, gameFilter]);

  // Save scroll position (debounced >= 1.5s) and flush immediately on page leave
  React.useEffect(() => {
    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        saveUserProgress({ last_scroll_y: window.scrollY });
        scrollTimer = null;
      }, 1500);
    };
    const onLeave = () => {
      if (scrollTimer) {
        clearTimeout(scrollTimer);
        scrollTimer = null;
      }
      saveUserProgress({ last_scroll_y: window.scrollY }, { immediate: true });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', onLeave);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onLeave);
      if (scrollTimer) clearTimeout(scrollTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Modals State
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isCashierOpen, setIsCashierOpen] = useState(false);
  const [cashierDefaultTab, setCashierDefaultTab] = useState<'deposit' | 'withdraw'>('deposit');

  const openCashier = (tab: 'deposit' | 'withdraw' = 'deposit') => {
    setCashierDefaultTab(tab);
    setIsCashierOpen(true);
  };

  // Filter tournaments
  const filteredTournaments = tournaments.filter(t => {
    if (activeTab === 'mymatches') {
      if (!currentUser) return false;
      return t.registered_players.includes(currentUser.id);
    }
    if (gameFilter === 'ALL') return true;
    return t.game === gameFilter;
  });

  return (
    <div className="min-h-screen bg-[#141414] text-[#E5E5E5] flex flex-col font-['Plus_Jakarta_Sans']">
      {/* 1. Global Navbar with 3 Secret Admin Triggers */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        openAuthModal={() => setIsAuthOpen(true)}
        openCashierModal={openCashier}
      />

      {/* 2. Main Content Views */}
      <main className="flex-1">
        {activeTab === 'tournaments' && (
          <div>
            {/* Cinematic Hero */}
            <HeroBanner
              onExploreMatches={() => {
                const el = document.getElementById('tournaments-section');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              onOpenCashier={() => openCashier('deposit')}
              onOpenVideoStudio={() => setActiveTab('videostudio')}
            />

            {/* Tournaments Discovery Section */}
            <section id="tournaments-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E50914] mb-1">
                    <Flame className="w-4 h-4" />
                    <span>Live Match Roster</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight font-['Outfit']">
                    ACTIVE TOURNAMENTS
                  </h2>
                  <p className="text-xs text-[#888888] mt-1">
                    Select a match to join. Registered players unlock instant private Room ID & Password.
                  </p>
                </div>

                {/* Filter Controls (Segmented Buttons) */}
                <div className="flex items-center gap-1.5 p-1 bg-[#1F1F1F] rounded-lg border border-[#2B2B2B]">
                  <button
                    onClick={() => setGameFilter('ALL')}
                    className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-md transition-colors ${
                      gameFilter === 'ALL'
                        ? 'bg-[#E50914] text-white shadow-sm'
                        : 'text-[#888888] hover:text-white'
                    }`}
                  >
                    All Matches
                  </button>
                  <button
                    onClick={() => setGameFilter('Free Fire')}
                    className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-md transition-colors ${
                      gameFilter === 'Free Fire'
                        ? 'bg-[#E50914] text-white shadow-sm'
                        : 'text-[#888888] hover:text-white'
                    }`}
                  >
                    Free Fire
                  </button>
                  <button
                    onClick={() => setGameFilter('PUBG Mobile')}
                    className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-md transition-colors ${
                      gameFilter === 'PUBG Mobile'
                        ? 'bg-[#E50914] text-white shadow-sm'
                        : 'text-[#888888] hover:text-white'
                    }`}
                  >
                    PUBG Mobile
                  </button>
                </div>
              </div>

              {/* Tournament Grid */}
              {filteredTournaments.length === 0 ? (
                <div className="bg-[#181818] border border-[#262626] rounded-xl p-12 text-center max-w-lg mx-auto">
                  <Trophy className="w-10 h-10 text-[#555555] mx-auto mb-3" />
                  <h3 className="text-base font-bold text-white uppercase font-['Outfit'] mb-1">
                    No Tournaments Found
                  </h3>
                  <p className="text-xs text-[#888888] mb-4">
                    There are currently no active matches for the selected game filter.
                  </p>
                  <button
                    onClick={() => setGameFilter('ALL')}
                    className="px-4 py-2 bg-[#E50914] text-white text-xs font-bold uppercase rounded"
                  >
                    View All Matches
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredTournaments.map(match => (
                    <TournamentCard
                      key={match.id}
                      tournament={match}
                      onOpenDeposit={() => openCashier('deposit')}
                      onOpenAuth={() => setIsAuthOpen(true)}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Top-Up Store View */}
        {activeTab === 'topup' && (
          <TopUpStore
            onOpenCashier={() => openCashier('deposit')}
            onOpenAuth={() => setIsAuthOpen(true)}
          />
        )}

        {/* Cashier View */}
        {activeTab === 'cashier' && (
          <div className="max-w-4xl mx-auto px-4 py-12 text-center">
            <h2 className="text-3xl font-black text-white uppercase font-['Outfit'] mb-3">
              OFFICIAL CASHIER
            </h2>
            <p className="text-sm text-[#888888] max-w-xl mx-auto mb-8">
              Send payments to our official Easypaisa (<strong className="text-white">03422474062</strong>) and JazzCash (<strong className="text-white">03123574532</strong>) numbers or request immediate locked withdrawals.
            </p>
            <button
              onClick={() => openCashier('deposit')}
              className="px-8 py-3.5 bg-[#E50914] hover:bg-[#B81D24] text-white text-sm font-bold uppercase tracking-wider rounded-lg shadow-xl shadow-[#E50914]/20 transition-all active:scale-95"
            >
              Open Interactive Cashier
            </button>
          </div>
        )}

        {/* My Matches View */}
        {activeTab === 'mymatches' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="mb-8">
              <h2 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight font-['Outfit'] mb-1">
                MY REGISTERED MATCHES
              </h2>
              <p className="text-xs text-[#888888]">
                All tournaments you have enrolled in with your active credentials and room status.
              </p>
            </div>

            <ProtectedRoute onOpenAuth={() => setIsAuthOpen(true)}>
              {filteredTournaments.length === 0 ? (
                <div className="bg-[#181818] border border-[#262626] rounded-xl p-12 text-center max-w-md mx-auto">
                  <Trophy className="w-10 h-10 text-[#555555] mx-auto mb-3" />
                  <h3 className="text-base font-bold text-white uppercase font-['Outfit'] mb-1">
                    No Joined Matches
                  </h3>
                  <p className="text-xs text-[#888888] mb-4">
                    You haven't registered for any upcoming tournaments yet.
                  </p>
                  <button
                    onClick={() => setActiveTab('tournaments')}
                    className="px-6 py-2.5 bg-[#E50914] text-white text-xs font-bold uppercase rounded"
                  >
                    Browse Available Matches
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredTournaments.map(match => (
                    <TournamentCard
                      key={match.id}
                      tournament={match}
                      onOpenDeposit={() => openCashier('deposit')}
                      onOpenAuth={() => setIsAuthOpen(true)}
                    />
                  ))}
                </div>
              )}
            </ProtectedRoute>
          </section>
        )}

        {/* Rules & Information View */}
        {activeTab === 'rules' && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <h2 className="text-2xl sm:text-3xl font-black text-white uppercase font-['Outfit'] mb-2">
              OFFICIAL TOURNAMENT RULES & CODE OF CONDUCT
            </h2>
            <p className="text-xs text-[#888888] mb-8">
              Enforced by Netflix Tournament eSports Administration across Pakistan.
            </p>

            <div className="space-y-6">
              <div className="bg-[#181818] border border-[#262626] rounded-xl p-6">
                <h3 className="text-sm font-bold text-white uppercase flex items-center gap-2 mb-3">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  <span>01. Wallet Balance & Entry Requirements</span>
                </h3>
                <p className="text-xs text-[#A3A3A3] leading-relaxed">
                  Every player starts strictly with an initial wallet balance of RS 0. Players must maintain a wallet balance greater than or equal to the tournament entry fee. If your balance is lower, registration is strictly guarded and locked.
                </p>
              </div>

              <div className="bg-[#181818] border border-[#262626] rounded-xl p-6">
                <h3 className="text-sm font-bold text-white uppercase flex items-center gap-2 mb-3">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  <span>02. Room Credentials & Broadcast Security</span>
                </h3>
                <p className="text-xs text-[#A3A3A3] leading-relaxed">
                  Room IDs and Passwords stay completely hidden until broadcasted by Tournament Admins 15 minutes prior to match launch. Sharing Room Credentials with non-registered third parties results in permanent account suspension and wallet freeze.
                </p>
              </div>

              <div className="bg-[#181818] border border-[#262626] rounded-xl p-6">
                <h3 className="text-sm font-bold text-white uppercase flex items-center gap-2 mb-3">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  <span>03. Automatic Refund & Withdrawal Protection</span>
                </h3>
                <p className="text-xs text-[#A3A3A3] leading-relaxed">
                  When requesting a withdrawal, the funds are immediately locked to prevent double-spending. If the administration declines or rejects a payout due to incorrect account credentials, the locked funds are automatically credited back to your active wallet balance in real time.
                </p>
              </div>

              <div className="bg-[#181818] border border-[#262626] rounded-xl p-6">
                <h3 className="text-sm font-bold text-white uppercase flex items-center gap-2 mb-3">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  <span>04. Fair Play & Emulators</span>
                </h3>
                <p className="text-xs text-[#A3A3A3] leading-relaxed">
                  PC emulators, modified APKs, scripts, and iPad field-of-view hacks are strictly prohibited. Mobile handsets only. Squad captains must capture screenshot proofs of their final scoreboard kills for prize payout verification.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* AI Video Studio View */}
        {activeTab === 'videostudio' && (
          <VideoStudio
            initialPrompt={videoStudioPrompt}
            onOpenCashier={() => openCashier('deposit')}
          />
        )}
      </main>

      {/* 3. Footer (Strictly Anti-Slop, Clean Typography, Zero Footprints) */}
      <footer className="border-t border-[#222222] bg-[#0E0E0E] py-8 text-xs text-[#777777]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white font-['Outfit'] tracking-tight">
              NETFLIX TOURNAMENT
            </span>
            <span>·</span>
            <span>Official Pakistani Mobile eSports Gaming Platform</span>
          </div>

          <div className="flex items-center gap-4 text-[#888888]">
            <span>Easypaisa: 03422474062</span>
            <span>·</span>
            <span>JazzCash: 03123574532</span>
          </div>
        </div>
      </footer>

      {/* 4. Cashier Modal */}
      <CashierModal
        isOpen={isCashierOpen}
        onClose={() => setIsCashierOpen(false)}
        defaultTab={cashierDefaultTab}
        onOpenAuth={() => setIsAuthOpen(true)}
      />

      {/* 5. Auth & Profile Drawer */}
      <AuthDrawer
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onOpenCashier={() => openCashier('deposit')}
      />

      {/* 6. Secret & Isolated Admin Cockpit */}
      <SecretAdminPanel />

      {/* 7. Floating Toast Notifications */}
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <TournamentProvider>
      <TournamentPlatform />
    </TournamentProvider>
  );
}
