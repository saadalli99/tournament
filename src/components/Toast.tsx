import React from 'react';
import { useTournaments } from '../context/TournamentContext';
import { CheckCircle2, AlertTriangle, Info } from 'lucide-react';

export const Toast: React.FC = () => {
  const { toastMessage } = useTournaments();

  if (!toastMessage) return null;

  const isWarning = toastMessage.includes('⚠️') || toastMessage.includes('INSUFFICIENT') || toastMessage.includes('rejected');
  const isSuccess = toastMessage.includes('success') || toastMessage.includes('Approved') || toastMessage.includes('Registered') || toastMessage.includes('Welcome') || toastMessage.includes('unlocked');

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-md animate-in fade-in slide-in-from-bottom-5 duration-200">
      <div className={`flex items-center gap-3 px-4 py-3 rounded-lg border shadow-2xl backdrop-blur-md ${
        isWarning
          ? 'bg-[#1F1F1F]/95 border-[#E50914]/60 text-white shadow-[#E50914]/10'
          : isSuccess
          ? 'bg-[#1A2E20]/95 border-[#10B981]/50 text-white shadow-[#10B981]/10'
          : 'bg-[#1E1E1E]/95 border-[#333333] text-white shadow-black/40'
      }`}>
        {isWarning ? (
          <AlertTriangle className="w-5 h-5 text-[#E50914] shrink-0" />
        ) : isSuccess ? (
          <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
        ) : (
          <Info className="w-5 h-5 text-[#3B82F6] shrink-0" />
        )}
        <p className="text-sm font-medium leading-snug">{toastMessage}</p>
      </div>
    </div>
  );
};
