import React, { useState, useEffect, useRef } from 'react';
import { useTournaments } from '../context/TournamentContext';
import { Wallet, User as UserIcon, PlusCircle, ShieldCheck, Sparkles } from 'lucide-react';

interface NavbarProps {
  activeTab: 'tournaments' | 'topup' | 'cashier' | 'mymatches' | 'rules' | 'videostudio';
  setActiveTab: (tab: 'tournaments' | 'topup' | 'cashier' | 'mymatches' | 'rules' | 'videostudio') => void;
  openAuthModal: () => void;
  openCashierModal: (defaultTab?: 'deposit' | 'withdraw') => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  openAuthModal,
  openCashierModal
}) => {
  const { currentUser, openAdminModal } = useTournaments();
  const [clickCount, setClickCount] = useState(0);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Secret Trigger 1: Global keyboard shortcut (Ctrl + Shift + A)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        openAdminModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openAdminModal]);

  // Secret Trigger 2: Check URL route / hash (/admin-secret-gate or #admin-secret-gate)
  useEffect(() => {
    const checkSecretUrl = () => {
      const path = window.location.pathname;
      const hash = window.location.hash;
      if (path.includes('admin-secret-gate') || hash.includes('admin-secret-gate')) {
        openAdminModal();
      }
    };
    checkSecretUrl();
    window.addEventListener('hashchange', checkSecretUrl);
    window.addEventListener('popstate', checkSecretUrl);
    return () => {
      window.removeEventListener('hashchange', checkSecretUrl);
      window.removeEventListener('popstate', checkSecretUrl);
    };
  }, [openAdminModal]);

  // Secret Trigger 3: Rapid Triple Click on the top-left Logo
  const handleLogoClick = () => {
    setClickCount(prev => {
      const next = prev + 1;
      if (next >= 3) {
        openAdminModal();
        return 0;
      }
      return next;
    });

    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
    }
    clickTimerRef.current = setTimeout(() => {
      setClickCount(0);
    }, 750);
  };

  useEffect(() => {
    return () => {
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
      }
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#141414]/95 backdrop-blur-md border-b border-[#262626]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 lg:gap-6 h-16">
          {/* Zone 1: Single Brand Wordmark (with triple-click secret trigger) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleLogoClick}
              title="Netflix Tournament"
              className="text-left focus:outline-none transition-transform active:scale-95 select-none"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-lg sm:text-2xl font-black tracking-tighter text-[#E50914] uppercase font-['Outfit']">
                  NETFLIX
                </span>
                <span className="text-lg sm:text-2xl font-bold tracking-tight text-white uppercase font-['Outfit']">
                  TOURNAMENT
                </span>
              </div>
            </button>
          </div>

          {/* Zone 2: Navigation Links (Clean, Single-line, No Pills) */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-6 text-xs lg:text-sm font-medium text-[#A3A3A3] overflow-x-auto">
            <button
              onClick={() => setActiveTab('tournaments')}
              className={`whitespace-nowrap transition-colors hover:text-white ${
                activeTab === 'tournaments' ? 'text-white border-b-2 border-[#E50914] py-5 font-semibold' : ''
              }`}
            >
              Tournaments
            </button>
            <button
              onClick={() => setActiveTab('topup')}
              className={`whitespace-nowrap transition-colors hover:text-white ${
                activeTab === 'topup' ? 'text-white border-b-2 border-[#E50914] py-5 font-semibold' : ''
              }`}
            >
              Top-Up Store
            </button>
            <button
              onClick={() => setActiveTab('cashier')}
              className={`whitespace-nowrap transition-colors hover:text-white ${
                activeTab === 'cashier' ? 'text-white border-b-2 border-[#E50914] py-5 font-semibold' : ''
              }`}
            >
              Deposit & Withdraw
            </button>
            <button
              onClick={() => setActiveTab('mymatches')}
              className={`whitespace-nowrap transition-colors hover:text-white ${
                activeTab === 'mymatches' ? 'text-white border-b-2 border-[#E50914] py-5 font-semibold' : ''
              }`}
            >
              My Matches
            </button>
            <button
              onClick={() => setActiveTab('videostudio')}
              className={`whitespace-nowrap transition-colors hover:text-white flex items-center gap-1.5 ${
                activeTab === 'videostudio' ? 'text-white border-b-2 border-[#E50914] py-5 font-semibold' : ''
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E50914]" />
              <span>AI Video Studio</span>
              <span className="text-[9px] bg-[#E50914] text-white px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">NEW</span>
            </button>
            <button
              onClick={() => setActiveTab('rules')}
              className={`whitespace-nowrap transition-colors hover:text-white ${
                activeTab === 'rules' ? 'text-white border-b-2 border-[#E50914] py-5 font-semibold' : ''
              }`}
            >
              Official Rules
            </button>
          </nav>

          {/* Zone 3: Primary Action & Profile Info */}
          <div className="flex items-center gap-3 shrink-0">
            {currentUser ? (
              <div className="flex items-center gap-2.5">
                {/* Active Wallet Balance */}
                <div className="flex items-center bg-[#1F1F1F] border border-[#333333] rounded-md px-3 py-1.5 text-xs">
                  <Wallet className="w-3.5 h-3.5 text-[#E50914] mr-2 shrink-0" />
                  <span className="text-[#888888] mr-1.5 hidden sm:inline">Balance:</span>
                  <span className="font-mono tabular-nums font-bold text-white text-sm">
                    RS {(currentUser.wallet_balance ?? 0).toLocaleString()}
                  </span>
                  <button
                    onClick={() => openCashierModal('deposit')}
                    title="Add Funds via Easypaisa or JazzCash"
                    className="ml-2.5 text-[#E50914] hover:text-[#ff3844] transition-colors"
                  >
                    <PlusCircle className="w-4 h-4" />
                  </button>
                </div>

                {/* Account Drawer Trigger */}
                <button
                  onClick={openAuthModal}
                  className="flex items-center gap-2 bg-[#222222] hover:bg-[#2c2c2c] text-white px-3 py-1.5 rounded-md border border-[#333333] transition-colors text-xs font-medium"
                >
                  <div className="w-5 h-5 rounded bg-[#E50914] flex items-center justify-center text-white font-bold text-[10px]">
                    {(currentUser.full_name || 'G').charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden sm:inline max-w-[100px] truncate">{currentUser.full_name || 'Player'}</span>
                </button>
              </div>
            ) : (
              <button
                onClick={openAuthModal}
                className="flex items-center gap-1.5 bg-[#E50914] hover:bg-[#B81D24] text-white px-4 py-2 rounded-md text-xs font-semibold tracking-wide uppercase transition-colors shadow-lg shadow-[#E50914]/20"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Navigation Row */}
        <div className="flex md:hidden items-center justify-between gap-3 py-2 border-t border-[#262626] text-xs font-medium text-[#888888] overflow-x-auto">
          <button
            onClick={() => setActiveTab('tournaments')}
            className={`py-1 whitespace-nowrap ${activeTab === 'tournaments' ? 'text-white font-bold border-b border-[#E50914]' : ''}`}
          >
            Matches
          </button>
          <button
            onClick={() => setActiveTab('topup')}
            className={`py-1 whitespace-nowrap ${activeTab === 'topup' ? 'text-white font-bold border-b border-[#E50914]' : ''}`}
          >
            Top-Up
          </button>
          <button
            onClick={() => setActiveTab('cashier')}
            className={`py-1 whitespace-nowrap ${activeTab === 'cashier' ? 'text-white font-bold border-b border-[#E50914]' : ''}`}
          >
            Cashier
          </button>
          <button
            onClick={() => setActiveTab('mymatches')}
            className={`py-1 whitespace-nowrap ${activeTab === 'mymatches' ? 'text-white font-bold border-b border-[#E50914]' : ''}`}
          >
            My Rooms
          </button>
          <button
            onClick={() => setActiveTab('videostudio')}
            className={`py-1 whitespace-nowrap ${activeTab === 'videostudio' ? 'text-white font-bold border-b border-[#E50914]' : ''}`}
          >
            Studio
          </button>
          <button
            onClick={() => setActiveTab('rules')}
            className={`py-1 whitespace-nowrap ${activeTab === 'rules' ? 'text-white font-bold border-b border-[#E50914]' : ''}`}
          >
            Rules
          </button>
        </div>
      </div>
    </header>
  );
};
