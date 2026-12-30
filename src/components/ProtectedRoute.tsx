import React from 'react';
import { useTournaments } from '../context/TournamentContext';
import { Lock, ShieldAlert, LogIn } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  fallbackDescription?: string;
  onOpenAuth: () => void;
}

/**
 * ProtectedRoute Wrapper
 * Ensures that only authenticated users with valid auth.uid() can view protected content.
 * Prevents unauthorized or cross-user data leakage.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  fallbackTitle = 'Authentication Required',
  fallbackDescription = 'Please sign in with your Google Account or Email to access your private matches, wallet, and room credentials.',
  onOpenAuth
}) => {
  const { currentUser } = useTournaments();

  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 bg-[#181818] border border-[#2B2B2B] rounded-xl text-center shadow-xl">
        <div className="w-12 h-12 rounded-full bg-[#E50914]/20 border border-[#E50914]/40 flex items-center justify-center text-[#E50914] mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-white uppercase font-['Outfit'] mb-2">
          {fallbackTitle}
        </h3>
        <p className="text-xs text-[#888888] mb-6 leading-relaxed">
          {fallbackDescription}
        </p>
        <button
          onClick={onOpenAuth}
          className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors shadow-lg shadow-[#E50914]/20"
        >
          <LogIn className="w-4 h-4" />
          <span>Sign In to Continue</span>
        </button>
      </div>
    );
  }

  if (currentUser.is_banned) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 bg-red-950/40 border border-red-800 rounded-xl text-center">
        <ShieldAlert className="w-10 h-10 text-red-400 mx-auto mb-3" />
        <h3 className="text-base font-bold text-white uppercase mb-1">
          Account Suspended
        </h3>
        <p className="text-xs text-red-200">
          This account has been flagged by tournament security. Access to matches and wallet transactions is locked.
        </p>
      </div>
    );
  }

  return <>{children}</>;
};
