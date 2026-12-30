import React, { useState } from 'react';
import { Tournament } from '../types';
import { useTournaments } from '../context/TournamentContext';
import { FREEFIRE_BANNER, PUBG_BANNER } from '../lib/initialData';
import { Trophy, Users, Clock, Key, Copy, Check, AlertTriangle, ShieldAlert } from 'lucide-react';

interface TournamentCardProps {
  tournament: Tournament;
  onOpenDeposit: () => void;
  onOpenAuth: () => void;
}

export const TournamentCard: React.FC<TournamentCardProps> = ({
  tournament,
  onOpenDeposit,
  onOpenAuth
}) => {
  const { currentUser, joinTournament, checkSufficientBalance, showToast } = useTournaments();
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const players = Array.isArray(tournament.registered_players) ? tournament.registered_players : [];
  const isJoined = currentUser ? players.includes(currentUser.id) : false;
  const maxSlots = Number(tournament.max_slots) > 0 ? Number(tournament.max_slots) : 0;
  const isFull = maxSlots > 0 && players.length >= maxSlots;
  const slotsPercentage = maxSlots > 0 ? Math.min(100, (players.length / maxSlots) * 100) : 0;

  const { sufficient, missing } = checkSufficientBalance(tournament.entry_fee);

  const handleCopy = (text: string, fieldName: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedField(fieldName);
    showToast(`Copied ${fieldName}: ${text}`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleJoinClick = async () => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    if (!sufficient) {
      onOpenDeposit();
      return;
    }

    await joinTournament(tournament.id);
  };

  const defaultBanner = tournament.game === 'Free Fire' ? FREEFIRE_BANNER : PUBG_BANNER;
  const bannerImage =
    !tournament.banner_url || tournament.banner_url.startsWith('/src/assets/')
      ? defaultBanner
      : tournament.banner_url;

  return (
    <div className="group relative bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg overflow-hidden flex flex-col transition-all duration-200 hover:border-[#E50914]/50 hover:shadow-xl hover:shadow-black/60">
      {/* Card Header & Media Banner */}
      <div className="relative h-44 w-full overflow-hidden bg-black">
        <img
          src={bannerImage}
          alt={tournament.title}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 opacity-80"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1A1A1A] via-[#1A1A1A]/40 to-transparent" />

        {/* Top game and mode metadata unboxed with separators */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-xs font-semibold text-white drop-shadow">
          <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-2.5 py-1 rounded">
            <span className={tournament.game === 'Free Fire' ? 'text-amber-400' : 'text-emerald-400'}>
              {tournament.game}
            </span>
            <span className="text-[#888888]">·</span>
            <span>{tournament.mode}</span>
            <span className="text-[#888888]">·</span>
            <span className="text-[#CCCCCC]">{tournament.map}</span>
          </div>

          {tournament.status === 'LIVE' ? (
            <span className="bg-[#E50914] text-white px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider animate-pulse">
              LIVE NOW
            </span>
          ) : (
            <span className="bg-black/70 backdrop-blur-md text-[#B3B3B3] px-2 py-0.5 rounded text-[11px] font-medium">
              {tournament.status}
            </span>
          )}
        </div>

        {/* Match Time Floating Ribbon */}
        <div className="absolute bottom-2 left-3 flex items-center gap-1.5 text-xs text-[#E5E5E5] font-medium bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded">
          <Clock className="w-3.5 h-3.5 text-[#E50914]" />
          <span>{tournament.match_time}</span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="text-base font-bold text-white uppercase tracking-tight font-['Outfit'] line-clamp-1 mb-3">
            {tournament.title}
          </h3>

          {/* Key Match Metrics Grid */}
          <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-[#141414] rounded border border-[#262626] text-center mb-4">
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-[#888888]">Entry Fee</span>
              <span className="text-sm font-bold font-mono tabular-nums text-white">
                RS {tournament.entry_fee}
              </span>
            </div>
            <div className="border-x border-[#262626]">
              <span className="block text-[11px] uppercase tracking-wider text-[#888888]">Prize Pool</span>
              <span className="text-sm font-bold font-mono tabular-nums text-emerald-400">
                RS {tournament.prize_pool}
              </span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-[#888888]">Per Kill</span>
              <span className="text-sm font-bold font-mono tabular-nums text-amber-400">
                RS {tournament.per_kill_reward}
              </span>
            </div>
          </div>

          {/* Slot Progress */}
          <div className="mb-4">
            <div className="flex items-center justify-between text-xs text-[#A3A3A3] mb-1.5">
              <span className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#888888]" />
                <span>Slots Registered</span>
              </span>
              <span className="font-mono tabular-nums text-white font-medium">
                {players.length} / {maxSlots}
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#262626] rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  slotsPercentage >= 90 ? 'bg-[#E50914]' : 'bg-gradient-to-r from-[#E50914] to-red-400'
                }`}
                style={{ width: `${slotsPercentage}%` }}
              />
            </div>
          </div>
        </div>

        {/* Room ID Revealer for Joined Players */}
        {isJoined ? (
          <div className="bg-[#111c14] border border-[#10B981]/40 rounded-lg p-3 mb-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-[#10B981] flex items-center gap-1.5 uppercase tracking-wide">
                <Key className="w-3.5 h-3.5" />
                <span>Match Credentials (Private)</span>
              </span>
              <span className="text-[10px] bg-[#10B981]/20 text-[#10B981] font-semibold px-2 py-0.5 rounded">
                YOU ARE JOINED
              </span>
            </div>

            {tournament.room_id ? (
              <div className="space-y-2 mt-2 pt-2 border-t border-[#10B981]/20">
                <div className="flex items-center justify-between bg-black/60 px-2.5 py-1.5 rounded text-xs">
                  <span className="text-[#888888]">Room ID:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-white text-sm tracking-wider">
                      {tournament.room_id}
                    </span>
                    <button
                      onClick={() => handleCopy(tournament.room_id || '', 'Room ID')}
                      className="text-[#10B981] hover:text-white transition-colors"
                      title="Copy Room ID"
                    >
                      {copiedField === 'Room ID' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between bg-black/60 px-2.5 py-1.5 rounded text-xs">
                  <span className="text-[#888888]">Password:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-white text-sm tracking-wider">
                      {tournament.room_password || 'None'}
                    </span>
                    {tournament.room_password && (
                      <button
                        onClick={() => handleCopy(tournament.room_password || '', 'Password')}
                        className="text-[#10B981] hover:text-white transition-colors"
                        title="Copy Password"
                      >
                        {copiedField === 'Password' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#A3A3A3] mt-1 italic">
                Room ID & Password will be revealed here 15 mins before match time. Stay alert!
              </p>
            )}
          </div>
        ) : null}

        {/* Action Button Area */}
        <div className="mt-1">
          {isJoined ? (
            <div className="w-full py-2.5 px-4 rounded bg-[#10B981]/10 border border-[#10B981]/30 text-center text-xs font-bold text-[#10B981] uppercase tracking-wide">
              ✓ Registered (Slot Reserved)
            </div>
          ) : isFull ? (
            <button
              disabled
              className="w-full py-2.5 px-4 rounded bg-[#262626] text-[#777777] text-xs font-bold uppercase tracking-wide cursor-not-allowed"
            >
              Slots Full
            </button>
          ) : !currentUser ? (
            <button
              onClick={onOpenAuth}
              className="w-full py-2.5 px-4 rounded bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase tracking-wide transition-colors"
            >
              Sign In to Join (RS {tournament.entry_fee})
            </button>
          ) : !sufficient ? (
            /* Strict Balance Guard: No Funds = No Access */
            <button
              onClick={onOpenDeposit}
              title={`Click to deposit missing RS ${missing} via Easypaisa or JazzCash`}
              className="w-full py-2.5 px-4 rounded bg-[#E50914]/15 hover:bg-[#E50914]/25 border border-[#E50914]/50 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-[#E50914] shrink-0" />
              <span className="text-[#E50914] font-black tracking-tight">INSUFFICIENT FUNDS ⚠️</span>
              <span className="text-[#CCCCCC] font-normal text-[11px]">(Need RS {missing})</span>
            </button>
          ) : (
            <button
              onClick={handleJoinClick}
              className="w-full py-2.5 px-4 rounded bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-lg shadow-[#E50914]/20 active:scale-[0.98]"
            >
              Join Match · RS {tournament.entry_fee}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
