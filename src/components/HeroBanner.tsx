import React from 'react';
import { Trophy, ShieldCheck, Zap, ArrowRight, Sparkles } from 'lucide-react';
import { HERO_ARENA_BANNER } from '../lib/initialData';

interface HeroBannerProps {
  onExploreMatches: () => void;
  onOpenCashier: () => void;
  onOpenVideoStudio?: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ onExploreMatches, onOpenCashier, onOpenVideoStudio }) => {
  return (
    <div className="relative w-full overflow-hidden bg-[#0A0A0A] border-b border-[#262626]">
      {/* Background Hero Image with Measured Contrast Scrim */}
      <div className="absolute inset-0 z-0">
        <img
          src={HERO_ARENA_BANNER}
          alt="Netflix Tournament Championship Arena"
          className="w-full h-full object-cover object-center opacity-35"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/80 to-transparent" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="max-w-3xl">
          {/* Subtle text kicker */}
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E50914] mb-3">
            <span className="w-2 h-0.5 bg-[#E50914]" />
            <span>Official Mobile eSports Championship 2026</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white uppercase tracking-tight font-['Outfit'] leading-none mb-4">
            PLAY. COMPETE. <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#E50914] via-[#FF4655] to-white">
              WIN REAL CASH.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-[#B3B3B3] leading-relaxed max-w-2xl mb-8 font-normal">
            Join daily verified custom matches in <strong className="text-white">Free Fire</strong> and{' '}
            <strong className="text-white">PUBG Mobile</strong>. Instant deposit approval via Easypaisa & JazzCash, automated room credential delivery, and guaranteed refunds.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={onExploreMatches}
              className="flex items-center gap-2 bg-[#E50914] hover:bg-[#B81D24] text-white px-6 py-3 rounded-md text-sm font-bold uppercase tracking-wide transition-all shadow-lg shadow-[#E50914]/25 active:scale-95"
            >
              <span>Explore Tournaments</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={onOpenCashier}
              className="flex items-center gap-2 bg-[#1F1F1F] hover:bg-[#2A2A2A] text-white border border-[#3A3A3A] px-5 py-3 rounded-md text-sm font-semibold transition-colors"
            >
              <Zap className="w-4 h-4 text-[#F59E0B]" />
              <span>Instant Cashier</span>
            </button>

            {onOpenVideoStudio && (
              <button
                onClick={onOpenVideoStudio}
                className="flex items-center gap-2 bg-[#1A1A1A] hover:bg-[#262626] text-white border border-[#3A3A3A] hover:border-[#E50914]/50 px-5 py-3 rounded-md text-sm font-semibold transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#E50914]" />
                <span>AI Video Studio</span>
              </button>
            )}
          </div>
        </div>

        {/* Quiet Trust & Payment Markers Strip */}
        <div className="mt-14 pt-8 border-t border-[#262626]/80 grid grid-cols-2 sm:grid-cols-4 gap-6 text-xs text-[#8E8E8E]">
          <div>
            <span className="block text-lg font-bold text-white font-mono tabular-nums">RS 25,000+</span>
            <span className="text-[#A3A3A3]">Daily Active Prize Pools</span>
          </div>
          <div>
            <span className="block text-lg font-bold text-white font-mono tabular-nums">03422474062</span>
            <span className="text-[#A3A3A3]">Easypaisa Deposit Gateway</span>
          </div>
          <div>
            <span className="block text-lg font-bold text-white font-mono tabular-nums">03123574532</span>
            <span className="text-[#A3A3A3]">JazzCash Deposit Gateway</span>
          </div>
          <div>
            <span className="block text-lg font-bold text-emerald-400 font-mono tabular-nums">100% Locked</span>
            <span className="text-[#A3A3A3]">Auto-Refund on Reject</span>
          </div>
        </div>
      </div>
    </div>
  );
};
