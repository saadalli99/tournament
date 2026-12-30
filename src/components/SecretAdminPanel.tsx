import React, { useState } from 'react';
import { useTournaments } from '../context/TournamentContext';
import { SUPABASE_SQL_SCHEMA, GOOGLE_OAUTH_SETUP_INSTRUCTIONS } from '../lib/supabaseSchema';
import { getSupabaseConfig, saveSupabaseConfig, testSupabaseConnection } from '../lib/supabaseClient';
import { GameTitle, MatchMode } from '../types';
import {
  Lock,
  Unlock,
  KeyRound,
  ShieldAlert,
  Users,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Trophy,
  ShoppingBag,
  Database,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  Eye,
  Copy,
  Check,
  RefreshCw,
  Ban,
  X,
  FileCode2,
  ShieldCheck
} from 'lucide-react';

export const SecretAdminPanel: React.FC = () => {
  const {
    isAdminModalOpen,
    isAdminUnlocked,
    adminError,
    closeAdminModal,
    unlockAdmin,
    lockAdmin,
    allUsers,
    tournaments,
    adminDeposits: deposits,
    adminWithdrawals: withdrawals,
    adminTopUpOrders: topupOrders,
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
    resetAllData,
    supabaseConnected,
    refreshSupabaseSync,
    showToast
  } = useTournaments();

  // Passcode Input State
  const [passcode, setPasscode] = useState('');
  const [activeTab, setActiveTab] = useState<
    'overview' | 'deposits' | 'withdrawals' | 'tournaments' | 'topups' | 'users' | 'supabase'
  >('overview');

  // Screenshot Preview Modal
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // New Tournament Form State
  const [newTitle, setNewTitle] = useState('');
  const [newGame, setNewGame] = useState<GameTitle>('Free Fire');
  const [newMode, setNewMode] = useState<MatchMode>('Squad');
  const [newMap, setNewMap] = useState('Bermuda');
  const [newEntryFee, setNewEntryFee] = useState('100');
  const [newPrizePool, setNewPrizePool] = useState('4000');
  const [newPerKill, setNewPerKill] = useState('25');
  const [newSlots, setNewSlots] = useState('48');
  const [newMatchTime, setNewMatchTime] = useState('Tonight @ 9:00 PM PKT');

  // Room Credentials Modal State
  const [roomModalTournamentId, setRoomModalTournamentId] = useState<string | null>(null);
  const [inputRoomId, setInputRoomId] = useState('');
  const [inputRoomPass, setInputRoomPass] = useState('');

  // User Balance Adjust & Ban Control State
  const [balanceAdjustUserId, setBalanceAdjustUserId] = useState<string | null>(null);
  const [adjustAmount, setAdjustAmount] = useState('500');
  const [adjustReason, setAdjustReason] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'banned'>('all');
  const [selectedControlUserId, setSelectedControlUserId] = useState<string>('');
  const [controlAmount, setControlAmount] = useState('');
  const [controlReason, setControlReason] = useState('');

  // Supabase Config State
  const [supabaseUrl, setSupabaseUrl] = useState(getSupabaseConfig().supabaseUrl);
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(getSupabaseConfig().supabaseAnonKey);
  const [testingSupabase, setTestingSupabase] = useState(false);
  const [supabaseTestResult, setSupabaseTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedGoogleGuide, setCopiedGoogleGuide] = useState(false);

  const handleCopyGoogleGuide = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(GOOGLE_OAUTH_SETUP_INSTRUCTIONS).catch(() => {});
    }
    setCopiedGoogleGuide(true);
    showToast('Google OAuth 2.0 Setup Guide copied to clipboard!');
    setTimeout(() => setCopiedGoogleGuide(false), 2500);
  };

  if (!isAdminModalOpen) return null;

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const success = unlockAdmin(passcode);
    if (success) {
      setPasscode('');
    }
  };

  const handleCreateTournament = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      showToast('Tournament title is required.');
      return;
    }
    createTournament({
      title: newTitle,
      game: newGame,
      mode: newMode,
      map: newMap,
      entry_fee: parseFloat(newEntryFee) || 0,
      prize_pool: parseFloat(newPrizePool) || 0,
      per_kill_reward: parseFloat(newPerKill) || 0,
      max_slots: parseInt(newSlots) || 48,
      match_time: newMatchTime
    });
    setNewTitle('');
    showToast('Match created!');
  };

  const handleSaveRoomCredentials = () => {
    if (!roomModalTournamentId) return;
    updateTournamentRoom(roomModalTournamentId, inputRoomId, inputRoomPass);
    setRoomModalTournamentId(null);
    setInputRoomId('');
    setInputRoomPass('');
  };

  const handleApplyBalanceAdjust = (userId: string, isAdd: boolean) => {
    const amt = parseFloat(adjustAmount);
    if (isNaN(amt) || amt <= 0) {
      showToast('Enter a valid amount greater than 0.');
      return;
    }
    adjustUserBalance(
      userId,
      isAdd ? amt : -amt,
      adjustReason.trim() || (isAdd ? 'Admin Deposit' : 'Admin Deduction')
    );
    setAdjustReason('');
    setBalanceAdjustUserId(null);
  };

  const handleQuickControlAdjust = (isAdd: boolean) => {
    const targetId = selectedControlUserId || allUsers[0]?.id;
    if (!targetId) {
      showToast('Please select a player account first.');
      return;
    }
    const amt = parseFloat(controlAmount);
    if (isNaN(amt) || amt <= 0) {
      showToast('Enter a valid amount in RS.');
      return;
    }
    adjustUserBalance(
      targetId,
      isAdd ? amt : -amt,
      controlReason.trim() || (isAdd ? 'Admin Deposit' : 'Admin Deduction')
    );
    setControlAmount('');
    setControlReason('');
  };

  const handleTestSupabase = async () => {
    setTestingSupabase(true);
    setSupabaseTestResult(null);
    saveSupabaseConfig(supabaseUrl, supabaseAnonKey);
    const res = await testSupabaseConnection(supabaseUrl, supabaseAnonKey);
    if (res.success) {
      await refreshSupabaseSync();
    }
    setSupabaseTestResult(res);
    setTestingSupabase(false);
  };

  const handleCopySql = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA).catch(() => {});
    }
    setCopiedSql(true);
    showToast('Supabase SQL Schema & RLS policies copied to clipboard!');
    setTimeout(() => setCopiedSql(false), 2500);
  };

  // Platform Analytics Calculations
  const totalUsers = allUsers.length;
  const pendingDeposits = deposits.filter(d => d.status === 'PENDING');
  const pendingWithdrawals = withdrawals.filter(w => w.status === 'PENDING');
  const pendingTopups = topupOrders.filter(t => t.status === 'PENDING');
  const totalAcceptedDeposits = deposits
    .filter(d => d.status === 'ACCEPTED')
    .reduce((acc, curr) => acc + curr.amount, 0);
  const totalCompletedWithdrawals = withdrawals
    .filter(w => w.status === 'COMPLETED')
    .reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-lg p-2 sm:p-4 overflow-y-auto">
      <div className="relative bg-[#111111] border border-[#2D2D2D] rounded-xl max-w-6xl w-full my-4 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Secret Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0A0A0A] border-b border-[#222222]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-[#E50914] flex items-center justify-center text-white">
              {isAdminUnlocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono uppercase tracking-widest text-[#E50914] font-bold">
                  SECRET ACCESS GATE
                </span>
                <span className="text-xs text-[#666666]">·</span>
                <span className="text-xs text-[#888888]">Netflix Tournament HQ</span>
              </div>
              <h2 className="text-lg font-black text-white uppercase tracking-tight font-['Outfit']">
                ADMINISTRATION & OPERATIONS SUITE
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isAdminUnlocked && (
              <button
                onClick={lockAdmin}
                className="px-3 py-1.5 rounded bg-[#222222] hover:bg-[#333333] text-xs font-semibold text-[#CCCCCC] transition-colors"
              >
                Lock Session
              </button>
            )}
            <button
              onClick={closeAdminModal}
              className="p-1.5 rounded bg-[#1A1A1A] hover:bg-[#2A2A2A] text-[#888888] hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Passcode Gate Screen */}
        {!isAdminUnlocked ? (
          <div className="p-8 sm:p-16 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 rounded-full bg-[#1F1111] border border-[#E50914]/40 flex items-center justify-center text-[#E50914] mb-4">
              <KeyRound className="w-8 h-8" />
            </div>

            <h3 className="text-2xl font-black text-white uppercase font-['Outfit'] mb-2">
              Passcode Protected
            </h3>
            <p className="text-xs text-[#888888] max-w-sm mb-6">
              Enter the 6-digit administrative security PIN to unlock the isolated management dashboard.
            </p>

            <form onSubmit={handleUnlock} className="w-full max-w-xs space-y-4">
              <div>
                <input
                  type="password"
                  value={passcode}
                  onChange={e => setPasscode(e.target.value)}
                  placeholder="Enter 6-digit PIN"
                  maxLength={6}
                  autoFocus
                  className="w-full bg-[#181818] border border-[#333333] rounded-lg px-4 py-3 text-center text-xl font-mono tracking-widest text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>

              {adminError && (
                <div className="p-2 rounded bg-red-950/60 border border-red-800 text-xs text-red-300">
                  {adminError}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors shadow-lg shadow-[#E50914]/30"
              >
                Authenticate & Unlock
              </button>
            </form>
          </div>
        ) : (
          /* Unlocked Admin Operations Suite */
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Admin Nav Tabs */}
            <div className="flex border-b border-[#222222] bg-[#0E0E0E] px-4 overflow-x-auto text-xs font-bold uppercase tracking-wider">
              <button
                onClick={() => setActiveTab('overview')}
                className={`py-3.5 px-4 whitespace-nowrap transition-colors ${
                  activeTab === 'overview'
                    ? 'text-white border-b-2 border-[#E50914] bg-[#161616]'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                Overview Stats
              </button>
              <button
                onClick={() => setActiveTab('deposits')}
                className={`py-3.5 px-4 whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  activeTab === 'deposits'
                    ? 'text-white border-b-2 border-[#E50914] bg-[#161616]'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                <span>Deposits</span>
                {pendingDeposits.length > 0 && (
                  <span className="bg-[#E50914] text-white text-[10px] px-1.5 py-0.5 rounded font-mono">
                    {pendingDeposits.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('withdrawals')}
                className={`py-3.5 px-4 whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  activeTab === 'withdrawals'
                    ? 'text-white border-b-2 border-[#E50914] bg-[#161616]'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                <span>Withdrawals</span>
                {pendingWithdrawals.length > 0 && (
                  <span className="bg-[#E50914] text-white text-[10px] px-1.5 py-0.5 rounded font-mono">
                    {pendingWithdrawals.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('tournaments')}
                className={`py-3.5 px-4 whitespace-nowrap transition-colors ${
                  activeTab === 'tournaments'
                    ? 'text-white border-b-2 border-[#E50914] bg-[#161616]'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                Tournaments & Rooms
              </button>
              <button
                onClick={() => setActiveTab('topups')}
                className={`py-3.5 px-4 whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  activeTab === 'topups'
                    ? 'text-white border-b-2 border-[#E50914] bg-[#161616]'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                <span>Top-Up Orders</span>
                {pendingTopups.length > 0 && (
                  <span className="bg-[#F59E0B] text-black text-[10px] px-1.5 py-0.5 rounded font-mono font-bold">
                    {pendingTopups.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('users')}
                className={`py-3.5 px-4 whitespace-nowrap transition-colors ${
                  activeTab === 'users'
                    ? 'text-white border-b-2 border-[#E50914] bg-[#161616]'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                Users, Wallet & Ban
              </button>
              <button
                onClick={() => setActiveTab('supabase')}
                className={`py-3.5 px-4 whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  activeTab === 'supabase'
                    ? 'text-white border-b-2 border-[#E50914] bg-[#161616]'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                <Database className="w-3.5 h-3.5 text-emerald-400" />
                <span>Supabase Schema & SQL</span>
              </button>
            </div>

            {/* Tab Panels */}
            <div className="flex-1 p-6 overflow-y-auto">
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Top Stats Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-[#181818] border border-[#262626] rounded-lg p-4">
                      <span className="text-xs uppercase tracking-wider text-[#888888] block mb-1">
                        Total Users
                      </span>
                      <span className="text-2xl font-black font-mono tabular-nums text-white">
                        {totalUsers} Players
                      </span>
                    </div>

                    <div className="bg-[#181818] border border-[#262626] rounded-lg p-4">
                      <span className="text-xs uppercase tracking-wider text-[#888888] block mb-1">
                        Deposits Volume
                      </span>
                      <span className="text-2xl font-black font-mono tabular-nums text-emerald-400">
                        RS {totalAcceptedDeposits.toLocaleString()}
                      </span>
                    </div>

                    <div className="bg-[#181818] border border-[#262626] rounded-lg p-4">
                      <span className="text-xs uppercase tracking-wider text-[#888888] block mb-1">
                        Pending Deposits
                      </span>
                      <span className="text-2xl font-black font-mono tabular-nums text-amber-400">
                        {pendingDeposits.length} Requests
                      </span>
                    </div>

                    <div className="bg-[#181818] border border-[#262626] rounded-lg p-4">
                      <span className="text-xs uppercase tracking-wider text-[#888888] block mb-1">
                        Pending Payouts
                      </span>
                      <span className="text-2xl font-black font-mono tabular-nums text-[#E50914]">
                        {pendingWithdrawals.length} Requests
                      </span>
                    </div>
                  </div>

                  {/* Summary Guidance & Quick Actions */}
                  <div className="bg-[#161616] border border-[#262626] rounded-lg p-5">
                    <h4 className="text-sm font-bold uppercase text-white mb-2">
                      Admin Security Rules & Compliance Check
                    </h4>
                    <ul className="text-xs text-[#A3A3A3] space-y-1.5 list-disc list-inside">
                      <li>
                        <strong>Strict Balance Guard:</strong> Users cannot enter tournaments or buy Top-Up packages if their wallet balance is below the required fee.
                      </li>
                      <li>
                        <strong>Immediate Lock on Withdrawal:</strong> Submissions lock funds immediately; rejecting a withdrawal automatically triggers a full refund back to the user's wallet.
                      </li>
                      <li>
                        <strong>Zero Public Footprint:</strong> Regular users see zero admin buttons or links anywhere on the platform.
                      </li>
                    </ul>

                    <div className="mt-4 pt-4 border-t border-[#262626] flex items-center justify-between">
                      <span className="text-xs text-[#777777]">Need to reset platform state?</span>
                      <button
                        onClick={resetAllData}
                        className="px-3 py-1.5 bg-red-950/60 hover:bg-red-900 border border-red-700 text-red-200 text-xs rounded font-semibold transition-colors"
                      >
                        Clear Local Data & Reset
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Deposits Queue */}
              {activeTab === 'deposits' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                      Deposit Verification Queue ({deposits.length} total)
                    </h3>
                  </div>

                  {deposits.length === 0 ? (
                    <p className="text-xs text-[#888888] py-8 text-center">No deposit requests yet.</p>
                  ) : (
                    <div className="bg-[#181818] border border-[#262626] rounded-lg overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#121212] text-[#888888] border-b border-[#262626]">
                          <tr>
                            <th className="py-3 px-4 font-semibold">User</th>
                            <th className="py-3 px-4 font-semibold">Gateway</th>
                            <th className="py-3 px-4 font-semibold">Amount</th>
                            <th className="py-3 px-4 font-semibold">TRX ID</th>
                            <th className="py-3 px-4 font-semibold">Proof</th>
                            <th className="py-3 px-4 font-semibold">Status</th>
                            <th className="py-3 px-4 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#262626]">
                          {deposits.map((dep, idx) => (
                            <tr key={`${dep.id || 'dep'}-${idx}`} className="hover:bg-[#1E1E1E]">
                              <td className="py-3 px-4">
                                <span className="block font-bold text-white">{dep.user_name}</span>
                                <span className="text-[11px] text-[#777777] font-mono">{dep.user_phone}</span>
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`font-semibold ${
                                    dep.gateway === 'Easypaisa' ? 'text-[#10B981]' : 'text-[#F59E0B]'
                                  }`}
                                >
                                  {dep.gateway}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-mono font-bold text-white text-sm">
                                RS {dep.amount}
                              </td>
                              <td className="py-3 px-4 font-mono text-white select-all bg-black/40 px-2 rounded">
                                {dep.trx_id}
                              </td>
                              <td className="py-3 px-4">
                                {dep.screenshot_url ? (
                                  <button
                                    onClick={() => setPreviewImage(dep.screenshot_url)}
                                    className="flex items-center gap-1 text-[#3B82F6] hover:underline text-xs"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>View Proof</span>
                                  </button>
                                ) : (
                                  <span className="text-[#666666] italic">None uploaded</span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    dep.status === 'ACCEPTED'
                                      ? 'bg-emerald-500/20 text-emerald-400'
                                      : dep.status === 'REJECTED'
                                      ? 'bg-red-500/20 text-red-400'
                                      : 'bg-amber-500/20 text-amber-400'
                                  }`}
                                >
                                  {dep.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                {dep.status === 'PENDING' ? (
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      onClick={() => approveDeposit(dep.id)}
                                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-bold uppercase transition-colors"
                                    >
                                      Accept (Credit RS {dep.amount})
                                    </button>
                                    <button
                                      onClick={() => rejectDeposit(dep.id)}
                                      className="px-2.5 py-1 bg-red-950 hover:bg-red-900 border border-red-700 text-red-300 rounded text-xs font-semibold transition-colors"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[#666666] text-[11px]">Processed</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Withdrawals Queue */}
              {activeTab === 'withdrawals' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                      Withdrawal & Refund Management ({withdrawals.length} total)
                    </h3>
                  </div>

                  {withdrawals.length === 0 ? (
                    <p className="text-xs text-[#888888] py-8 text-center">No withdrawal requests yet.</p>
                  ) : (
                    <div className="bg-[#181818] border border-[#262626] rounded-lg overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#121212] text-[#888888] border-b border-[#262626]">
                          <tr>
                            <th className="py-3 px-4 font-semibold">User</th>
                            <th className="py-3 px-4 font-semibold">Account Title</th>
                            <th className="py-3 px-4 font-semibold">Account Number</th>
                            <th className="py-3 px-4 font-semibold">Method</th>
                            <th className="py-3 px-4 font-semibold">Amount</th>
                            <th className="py-3 px-4 font-semibold">Status</th>
                            <th className="py-3 px-4 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#262626]">
                          {withdrawals.map((wth, idx) => (
                            <tr key={`${wth.id || 'wth'}-${idx}`} className="hover:bg-[#1E1E1E]">
                              <td className="py-3 px-4 font-bold text-white">{wth.user_name}</td>
                              <td className="py-3 px-4 text-[#CCCCCC]">{wth.account_title}</td>
                              <td className="py-3 px-4 font-mono font-bold text-white select-all">
                                {wth.account_number}
                              </td>
                              <td className="py-3 px-4 font-medium text-[#10B981]">{wth.payment_method}</td>
                              <td className="py-3 px-4 font-mono font-bold text-emerald-400 text-sm">
                                RS {wth.amount}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    wth.status === 'COMPLETED'
                                      ? 'bg-emerald-500/20 text-emerald-400'
                                      : wth.status === 'REJECTED'
                                      ? 'bg-red-500/20 text-red-400'
                                      : 'bg-amber-500/20 text-amber-400'
                                  }`}
                                >
                                  {wth.status === 'REJECTED' ? 'REJECTED & REFUNDED' : wth.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                {wth.status === 'PENDING' ? (
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      onClick={() => approveWithdrawal(wth.id)}
                                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-bold uppercase transition-colors"
                                    >
                                      Accept (Paid)
                                    </button>
                                    <button
                                      onClick={() => rejectAndRefundWithdrawal(wth.id)}
                                      title="Reject request and automatically return locked funds back to user's wallet"
                                      className="px-2.5 py-1 bg-red-950 hover:bg-red-900 border border-red-700 text-red-300 rounded text-xs font-bold transition-colors"
                                    >
                                      Reject & Refund RS {wth.amount}
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[#666666] text-[11px]">Processed</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Tournament Manager */}
              {activeTab === 'tournaments' && (
                <div className="space-y-6">
                  {/* Create Tournament Form */}
                  <div className="bg-[#181818] border border-[#262626] rounded-lg p-5">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-4 flex items-center gap-2">
                      <Plus className="w-4 h-4 text-[#E50914]" />
                      <span>Host New Tournament Match</span>
                    </h3>

                    <form onSubmit={handleCreateTournament} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs text-[#888888] mb-1">Match Title</label>
                          <input
                            type="text"
                            value={newTitle}
                            onChange={e => setNewTitle(e.target.value)}
                            placeholder="e.g. FREE FIRE ELITE SHOWDOWN #205"
                            className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white uppercase focus:outline-none focus:border-[#E50914]"
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-[#888888] mb-1">Game</label>
                          <select
                            value={newGame}
                            onChange={e => setNewGame(e.target.value as GameTitle)}
                            className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#E50914]"
                          >
                            <option value="Free Fire">Free Fire</option>
                            <option value="PUBG Mobile">PUBG Mobile</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-xs text-[#888888] mb-1">Mode</label>
                          <select
                            value={newMode}
                            onChange={e => setNewMode(e.target.value as MatchMode)}
                            className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#E50914]"
                          >
                            <option value="Squad">Squad</option>
                            <option value="Duo">Duo</option>
                            <option value="Solo">Solo</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs text-[#888888] mb-1">Map</label>
                          <input
                            type="text"
                            value={newMap}
                            onChange={e => setNewMap(e.target.value)}
                            placeholder="Bermuda / Erangel"
                            className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#E50914]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-[#888888] mb-1">Entry Fee (RS)</label>
                          <input
                            type="number"
                            value={newEntryFee}
                            onChange={e => setNewEntryFee(e.target.value)}
                            className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-[#888888] mb-1">Prize Pool (RS)</label>
                          <input
                            type="number"
                            value={newPrizePool}
                            onChange={e => setNewPrizePool(e.target.value)}
                            className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs text-[#888888] mb-1">Per Kill (RS)</label>
                          <input
                            type="number"
                            value={newPerKill}
                            onChange={e => setNewPerKill(e.target.value)}
                            className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-[#888888] mb-1">Max Slots</label>
                          <input
                            type="number"
                            value={newSlots}
                            onChange={e => setNewSlots(e.target.value)}
                            className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-[#888888] mb-1">Schedule Time</label>
                          <input
                            type="text"
                            value={newMatchTime}
                            onChange={e => setNewMatchTime(e.target.value)}
                            placeholder="Tonight @ 9:00 PM PKT"
                            className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#E50914]"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="py-2.5 px-6 bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors"
                      >
                        Publish Tournament Match
                      </button>
                    </form>
                  </div>

                  {/* Active Tournaments Table with Room ID Updater */}
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-3">
                      Active Tournaments & Live Room Management
                    </h3>

                    <div className="bg-[#181818] border border-[#262626] rounded-lg overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#121212] text-[#888888] border-b border-[#262626]">
                          <tr>
                            <th className="py-3 px-4 font-semibold">Match</th>
                            <th className="py-3 px-4 font-semibold">Game & Mode</th>
                            <th className="py-3 px-4 font-semibold">Fee / Prize</th>
                            <th className="py-3 px-4 font-semibold">Slots Joined</th>
                            <th className="py-3 px-4 font-semibold">Room ID & Password</th>
                            <th className="py-3 px-4 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#262626]">
                          {tournaments.map((trn, idx) => (
                            <tr key={`${trn.id || 'trn'}-${idx}`} className="hover:bg-[#1E1E1E]">
                              <td className="py-3 px-4 font-bold text-white max-w-xs truncate">
                                {trn.title}
                              </td>
                              <td className="py-3 px-4 text-[#A3A3A3]">
                                {trn.game} · {trn.mode}
                              </td>
                              <td className="py-3 px-4 font-mono text-white">
                                RS {trn.entry_fee} / RS {trn.prize_pool}
                              </td>
                              <td className="py-3 px-4 font-mono">
                                <span className="font-bold text-white">
                                  {trn.registered_players.length}
                                </span>{' '}
                                / {trn.max_slots}
                              </td>
                              <td className="py-3 px-4">
                                {trn.room_id ? (
                                  <div className="font-mono text-emerald-400">
                                    <span>ID: {trn.room_id}</span>
                                    <span className="text-[#888888]"> | Pass: {trn.room_password || 'None'}</span>
                                  </div>
                                ) : (
                                  <span className="text-amber-400 italic">Not set yet (Hidden)</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => {
                                      setRoomModalTournamentId(trn.id);
                                      setInputRoomId(trn.room_id || '');
                                      setInputRoomPass(trn.room_password || '');
                                    }}
                                    className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs font-semibold"
                                  >
                                    Set Room ID
                                  </button>
                                  <button
                                    onClick={() => deleteTournament(trn.id)}
                                    title="Cancel tournament and auto-refund entry fees to players"
                                    className="p-1 text-red-400 hover:text-red-300"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Top-Up Orders */}
              {activeTab === 'topups' && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                    Diamond & UC Fulfillment Queue ({topupOrders.length} total)
                  </h3>

                  {topupOrders.length === 0 ? (
                    <p className="text-xs text-[#888888] py-8 text-center">No top-up orders yet.</p>
                  ) : (
                    <div className="bg-[#181818] border border-[#262626] rounded-lg overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#121212] text-[#888888] border-b border-[#262626]">
                          <tr>
                            <th className="py-3 px-4 font-semibold">User</th>
                            <th className="py-3 px-4 font-semibold">Game</th>
                            <th className="py-3 px-4 font-semibold">Item</th>
                            <th className="py-3 px-4 font-semibold">Target UID</th>
                            <th className="py-3 px-4 font-semibold">Cost</th>
                            <th className="py-3 px-4 font-semibold">Status</th>
                            <th className="py-3 px-4 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#262626]">
                          {topupOrders.map((ord, idx) => (
                            <tr key={`${ord.id || 'ord'}-${idx}`} className="hover:bg-[#1E1E1E]">
                              <td className="py-3 px-4 font-bold text-white">{ord.user_name}</td>
                              <td className="py-3 px-4 text-[#A3A3A3]">{ord.game}</td>
                              <td className="py-3 px-4 text-white font-medium">{ord.item_title}</td>
                              <td className="py-3 px-4 font-mono font-bold text-amber-400 select-all bg-black/40 px-2 rounded">
                                {ord.game_uid}
                              </td>
                              <td className="py-3 px-4 font-mono font-bold text-white">RS {ord.amount_cost}</td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    ord.status === 'COMPLETED'
                                      ? 'bg-emerald-500/20 text-emerald-400'
                                      : ord.status === 'REJECTED'
                                      ? 'bg-red-500/20 text-red-400'
                                      : 'bg-amber-500/20 text-amber-400'
                                  }`}
                                >
                                  {ord.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                {ord.status === 'PENDING' ? (
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      onClick={() => updateTopUpStatus(ord.id, 'COMPLETED')}
                                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold"
                                    >
                                      Mark Completed
                                    </button>
                                    <button
                                      onClick={() => updateTopUpStatus(ord.id, 'REJECTED')}
                                      className="px-2.5 py-1 bg-red-950 hover:bg-red-900 border border-red-700 text-red-300 rounded text-xs font-semibold"
                                    >
                                      Reject & Refund
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[#666666] text-[11px]">Fulfilled</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* User Accounts Management & Manual Wallet Adjustments */}
              {activeTab === 'users' && (() => {
                const activeControlId = selectedControlUserId && allUsers.some(u => u.id === selectedControlUserId)
                  ? selectedControlUserId
                  : allUsers[0]?.id || '';
                const selectedControlUser = allUsers.find(u => u.id === activeControlId) || null;
                const bannedCount = allUsers.filter(u => u.is_banned).length;
                const q = userSearch.trim().toLowerCase();
                const filteredUsers = allUsers.filter(u => {
                  if (userStatusFilter === 'active' && u.is_banned) return false;
                  if (userStatusFilter === 'banned' && !u.is_banned) return false;
                  if (!q) return true;
                  return (
                    (u.full_name || '').toLowerCase().includes(q) ||
                    (u.email || '').toLowerCase().includes(q) ||
                    (u.phone || '').toLowerCase().includes(q) ||
                    (u.game_uid || '').toLowerCase().includes(q) ||
                    (u.id || '').toLowerCase().includes(q)
                  );
                });

                return (
                  <div className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                          Account Control: Add / Deduct Money & Ban / Unban
                        </h3>
                        <p className="text-[11px] text-[#888888]">
                          {allUsers.length} total accounts · {allUsers.length - bannedCount} active · {bannedCount} banned
                        </p>
                      </div>
                    </div>

                    {/* Quick Account Control Panel */}
                    <div className="bg-[#181818] border border-[#2D2D2D] rounded-lg p-5 space-y-4">
                      {allUsers.length === 0 ? (
                        <p className="text-xs text-[#888888] text-center py-4">
                          No registered accounts yet. Once players sign up, select any account here to add/withdraw balance or ban/unban them.
                        </p>
                      ) : (
                        <>
                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-end">
                            <div className="lg:col-span-2">
                              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A3A3A3] mb-1">
                                Select Player Account
                              </label>
                              <select
                                value={activeControlId}
                                onChange={e => setSelectedControlUserId(e.target.value)}
                                className="w-full bg-[#121212] border border-[#333333] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E50914]"
                              >
                                {allUsers.map((u, idx) => (
                                  <option key={`${u.id || 'opt'}-${idx}`} value={u.id}>
                                    {u.full_name} — {u.email} (RS {(u.wallet_balance ?? 0).toLocaleString()}) [{u.is_banned ? 'BANNED' : 'ACTIVE'}]
                                  </option>
                                ))}
                              </select>
                            </div>

                            {selectedControlUser && (
                              <div className="bg-[#121212] border border-[#262626] rounded-lg px-3 py-2 flex items-center justify-between">
                                <div>
                                  <span className="block text-[10px] uppercase text-[#777777]">Current Balance</span>
                                  <span className="font-mono font-bold text-white text-sm">
                                    RS {(selectedControlUser.wallet_balance ?? 0).toLocaleString()}
                                  </span>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                    selectedControlUser.is_banned
                                      ? 'text-red-400 bg-red-950/40 border-red-800'
                                      : 'text-emerald-400 bg-emerald-950/40 border-emerald-800'
                                  }`}
                                >
                                  {selectedControlUser.is_banned ? 'BANNED' : 'ACTIVE'}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A3A3A3] mb-1">
                                Amount (RS)
                              </label>
                              <input
                                type="number"
                                min="1"
                                value={controlAmount}
                                onChange={e => setControlAmount(e.target.value)}
                                placeholder="Enter amount (e.g. 500)"
                                className="w-full bg-[#121212] border border-[#333333] rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                              />
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {[100, 500, 1000, 2000].map(preset => (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setControlAmount(String(preset))}
                                    className="px-2 py-0.5 text-[10px] font-mono bg-[#121212] hover:bg-[#262626] border border-[#333333] rounded text-[#CCCCCC]"
                                  >
                                    RS {preset}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A3A3A3] mb-1">
                                Reason / Note (Optional)
                              </label>
                              <input
                                type="text"
                                value={controlReason}
                                onChange={e => setControlReason(e.target.value)}
                                placeholder="e.g. Prize reward, Manual refund, Penalty"
                                className="w-full bg-[#121212] border border-[#333333] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E50914]"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleQuickControlAdjust(true)}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add Money (+RS {controlAmount || '0'})</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleQuickControlAdjust(false)}
                              className="px-4 py-2 bg-red-950 hover:bg-red-900 border border-red-700 text-red-200 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors"
                            >
                              − Withdraw / Deduct (-RS {controlAmount || '0'})
                            </button>

                            {selectedControlUser && (
                              <button
                                type="button"
                                onClick={() => toggleBanUser(selectedControlUser.id)}
                                className={`ml-auto px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 border ${
                                  selectedControlUser.is_banned
                                    ? 'bg-emerald-950/70 hover:bg-emerald-900 border-emerald-600 text-emerald-200'
                                    : 'bg-[#2A1010] hover:bg-red-900 border-red-600 text-red-200'
                                }`}
                              >
                                {selectedControlUser.is_banned ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Unban Account</span>
                                  </>
                                ) : (
                                  <>
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>Ban Account</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Search & Status Filter */}
                    <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                      <input
                        type="text"
                        value={userSearch}
                        onChange={e => setUserSearch(e.target.value)}
                        placeholder="Search player by name, email, phone, or UID..."
                        className="flex-1 bg-[#181818] border border-[#333333] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E50914]"
                      />
                      <div className="flex items-center gap-1 bg-[#181818] border border-[#2D2D2D] rounded-lg p-1 text-[11px] font-bold uppercase">
                        {(['all', 'active', 'banned'] as const).map(filter => (
                          <button
                            key={filter}
                            type="button"
                            onClick={() => setUserStatusFilter(filter)}
                            className={`px-3 py-1 rounded transition-colors ${
                              userStatusFilter === filter
                                ? 'bg-[#E50914] text-white'
                                : 'text-[#888888] hover:text-white'
                            }`}
                          >
                            {filter}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Players Table */}
                    {filteredUsers.length === 0 ? (
                      <p className="text-xs text-[#888888] py-8 text-center">
                        {allUsers.length === 0 ? 'No registered players yet.' : 'No accounts match your search/filter.'}
                      </p>
                    ) : (
                      <div className="bg-[#181818] border border-[#262626] rounded-lg overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#121212] text-[#888888] border-b border-[#262626]">
                            <tr>
                              <th className="py-3 px-4 font-semibold">Player</th>
                              <th className="py-3 px-4 font-semibold">Auth Provider</th>
                              <th className="py-3 px-4 font-semibold">Phone / Game UID</th>
                              <th className="py-3 px-4 font-semibold">Wallet Balance</th>
                              <th className="py-3 px-4 font-semibold">Status</th>
                              <th className="py-3 px-4 font-semibold text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#262626]">
                            {filteredUsers.map((user, idx) => (
                              <tr key={`${user.id || 'usr'}-${idx}`} className="hover:bg-[#1E1E1E]">
                                <td className="py-3 px-4">
                                  <span className="block font-bold text-white">{user.full_name}</span>
                                  <span className="text-[11px] text-[#777777]">{user.email}</span>
                                  <span className="text-[10px] font-mono text-[#555555] block">UID: {user.id}</span>
                                </td>
                                <td className="py-3 px-4">
                                  {user.auth_provider === 'google' ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-950/40 text-blue-300 border border-blue-800/40">
                                      <svg className="w-2.5 h-2.5" viewBox="0 0 24 24">
                                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                                      </svg>
                                      Google OAuth
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-neutral-800 text-neutral-300 border border-neutral-700">
                                      Email & Pass
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 font-mono text-[#A3A3A3]">
                                  <div>Phone: {user.phone || 'N/A'}</div>
                                  <div>UID: {user.game_uid || 'N/A'}</div>
                                </td>
                                <td className="py-3 px-4 font-mono font-bold text-white text-sm">
                                  RS {(user.wallet_balance ?? 0).toLocaleString()}
                                </td>
                                <td className="py-3 px-4">
                                  {user.is_banned ? (
                                    <span className="text-red-400 font-bold bg-red-950/40 border border-red-800 px-2 py-0.5 rounded text-[10px] uppercase">
                                      BANNED
                                    </span>
                                  ) : (
                                    <span className="text-emerald-400 font-bold bg-emerald-950/40 border border-emerald-800 px-2 py-0.5 rounded text-[10px] uppercase">
                                      ACTIVE
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedControlUserId(user.id);
                                        setBalanceAdjustUserId(user.id);
                                      }}
                                      className="px-2.5 py-1.5 bg-[#222222] hover:bg-[#333333] border border-[#444444] text-white rounded text-xs font-semibold whitespace-nowrap"
                                    >
                                      + / − Balance
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => toggleBanUser(user.id)}
                                      className={`px-2.5 py-1.5 rounded text-xs font-bold uppercase transition-colors inline-flex items-center gap-1 whitespace-nowrap border ${
                                        user.is_banned
                                          ? 'bg-emerald-950/70 hover:bg-emerald-900 border-emerald-600 text-emerald-200'
                                          : 'bg-red-950/70 hover:bg-red-900 border-red-700 text-red-200'
                                      }`}
                                    >
                                      {user.is_banned ? (
                                        <>
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          <span>Unban</span>
                                        </>
                                      ) : (
                                        <>
                                          <Ban className="w-3.5 h-3.5" />
                                          <span>Ban</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Supabase Schema & Production SQL */}
              {activeTab === 'supabase' && (
                <div className="space-y-6">
                  {/* Google OAuth & RLS Compliance Guide */}
                  <div className="bg-[#181818] border border-[#262626] rounded-lg p-5">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0" />
                        <div>
                          <h4 className="text-sm font-bold text-white uppercase">
                            Google Cloud OAuth 2.0 & Data Privacy Setup
                          </h4>
                          <p className="text-xs text-[#888888]">
                            Setup Google Sign-In with Supabase Auth & enforce strict Row-Level Security (auth.uid() = user_id).
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleCopyGoogleGuide}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs font-bold uppercase transition-colors"
                        >
                          {copiedGoogleGuide ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          <span>{copiedGoogleGuide ? 'Copied Guide!' : 'Copy OAuth Guide'}</span>
                        </button>
                        <button
                          onClick={handleCopySql}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#E50914] hover:bg-[#B81D24] text-white rounded text-xs font-bold uppercase transition-colors"
                        >
                          {copiedSql ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          <span>{copiedSql ? 'Copied SQL!' : 'Copy SQL Schema'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Zero-Leakage Privacy Verification Checklist */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4 text-xs">
                      <div className="bg-[#121212] border border-[#2A2A2A] rounded p-3">
                        <span className="text-[#10B981] font-bold block mb-1">✓ Profiles Isolation</span>
                        <p className="text-[#888888] text-[11px]">
                          <code className="text-white font-mono">auth.uid() = id</code> prevents User A from viewing User B's balance or phone number.
                        </p>
                      </div>
                      <div className="bg-[#121212] border border-[#2A2A2A] rounded p-3">
                        <span className="text-[#10B981] font-bold block mb-1">✓ Cashier Isolation</span>
                        <p className="text-[#888888] text-[11px]">
                          <code className="text-white font-mono">auth.uid() = user_id</code> isolates Easypaisa/JazzCash TRX IDs and screenshot proofs.
                        </p>
                      </div>
                      <div className="bg-[#121212] border border-[#2A2A2A] rounded p-3">
                        <span className="text-[#10B981] font-bold block mb-1">✓ Strict RS 0 Rule</span>
                        <p className="text-[#888888] text-[11px]">
                          Trigger <code className="text-white font-mono">handle_new_user()</code> initializes all Google & Email profiles with exactly RS 0.
                        </p>
                      </div>
                    </div>

                    <div className="bg-[#121212] border border-[#2A2A2A] rounded p-3 text-xs font-mono text-[#CCCCCC] overflow-x-auto max-h-40">
                      <pre className="whitespace-pre-wrap">{GOOGLE_OAUTH_SETUP_INSTRUCTIONS}</pre>
                    </div>
                  </div>

                  {/* Connection Settings */}
                  <div className="bg-[#181818] border border-[#262626] rounded-lg p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <Database className="w-5 h-5 text-emerald-400" />
                        <div>
                          <h4 className="text-sm font-bold text-white uppercase">
                            Supabase Cloud Project Connection
                          </h4>
                          <p className="text-xs text-[#888888]">
                            Configure your live Supabase database credentials or run the complete SQL migration.
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-wider ${
                          supabaseConnected ? 'text-emerald-400' : 'text-[#888888]'
                        }`}
                      >
                        {supabaseConnected ? 'Connected & Syncing' : 'Local + Firebase Mode'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                      <div>
                        <label className="block text-xs text-[#888888] mb-1">
                          Supabase Project URL
                        </label>
                        <input
                          type="text"
                          value={supabaseUrl}
                          onChange={e => setSupabaseUrl(e.target.value)}
                          placeholder="https://xyzcompany.supabase.co"
                          className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-[#888888] mb-1">
                          Supabase Anon API Key
                        </label>
                        <input
                          type="password"
                          value={supabaseAnonKey}
                          onChange={e => setSupabaseAnonKey(e.target.value)}
                          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                          className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={handleTestSupabase}
                        disabled={testingSupabase}
                        className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-bold uppercase transition-colors"
                      >
                        {testingSupabase ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        <span>Verify & Save Connection</span>
                      </button>

                      {supabaseTestResult && (
                        <span
                          className={`text-xs font-medium ${
                            supabaseTestResult.success ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {supabaseTestResult.message}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Schema Code Block */}
                  <div className="bg-[#141414] border border-[#262626] rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-mono text-[#A3A3A3]">
                        PostgreSQL DDL + RLS Policies Script (Supabase SQL Editor Ready)
                      </span>
                      <button
                        onClick={handleCopySql}
                        className="text-xs text-[#E50914] hover:underline font-semibold"
                      >
                        Copy All SQL
                      </button>
                    </div>

                    <pre className="bg-[#0A0A0A] p-4 rounded text-xs font-mono text-[#CCCCCC] overflow-x-auto max-h-72 border border-[#222222]">
                      {SUPABASE_SQL_SCHEMA}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Set Room ID Modal */}
        {roomModalTournamentId && (
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="bg-[#1A1A1A] border border-[#333333] rounded-lg max-w-sm w-full p-5">
              <h4 className="text-sm font-bold text-white uppercase font-['Outfit'] mb-1">
                Broadcast Game Room Credentials
              </h4>
              <p className="text-xs text-[#888888] mb-4">
                These credentials will become instantly visible to joined players on their match cards.
              </p>

              <div className="space-y-3 mb-4">
                <div>
                  <label className="block text-xs text-[#888888] mb-1">Room ID</label>
                  <input
                    type="text"
                    value={inputRoomId}
                    onChange={e => setInputRoomId(e.target.value)}
                    placeholder="e.g. 782019"
                    className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#888888] mb-1">Room Password</label>
                  <input
                    type="text"
                    value={inputRoomPass}
                    onChange={e => setInputRoomPass(e.target.value)}
                    placeholder="e.g. 1234 or PK99"
                    className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => setRoomModalTournamentId(null)}
                  className="px-3 py-1.5 text-xs text-[#888888] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveRoomCredentials}
                  className="px-4 py-1.5 bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase rounded"
                >
                  Save & Broadcast
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Adjust Balance Modal */}
        {balanceAdjustUserId && (() => {
          const modalUser = allUsers.find(u => u.id === balanceAdjustUserId);
          return (
            <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="bg-[#1A1A1A] border border-[#333333] rounded-lg max-w-sm w-full p-5 space-y-4">
                <div>
                  <h4 className="text-sm font-bold text-white uppercase font-['Outfit'] mb-1">
                    Add or Deduct Wallet Balance
                  </h4>
                  <p className="text-xs text-[#888888]">
                    Player: <strong className="text-white">{modalUser?.full_name || balanceAdjustUserId}</strong>
                    <span className="block font-mono text-[11px] text-[#A3A3A3] mt-0.5">
                      Current Balance: RS {(modalUser?.wallet_balance ?? 0).toLocaleString()}
                    </span>
                  </p>
                </div>

                <div>
                  <label className="block text-xs text-[#888888] mb-1">Amount (RS)</label>
                  <input
                    type="number"
                    min="1"
                    value={adjustAmount}
                    onChange={e => setAdjustAmount(e.target.value)}
                    placeholder="Enter amount"
                    className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#888888] mb-1">Reason / Note (Optional)</label>
                  <input
                    type="text"
                    value={adjustReason}
                    onChange={e => setAdjustReason(e.target.value)}
                    placeholder="e.g. Prize credit, Manual withdrawal"
                    className="w-full bg-[#121212] border border-[#333333] rounded px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#E50914]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBalanceAdjustUserId(null);
                      setAdjustReason('');
                    }}
                    className="px-3 py-1.5 text-xs text-[#888888] hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyBalanceAdjust(balanceAdjustUserId, false)}
                    className="px-3 py-1.5 bg-red-950 hover:bg-red-900 border border-red-700 text-red-200 text-xs font-bold rounded"
                  >
                    − Deduct (-RS {adjustAmount || '0'})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyBalanceAdjust(balanceAdjustUserId, true)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded"
                  >
                    + Add (+RS {adjustAmount || '0'})
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Screenshot Proof Preview Modal */}
        {previewImage && (
          <div className="fixed inset-0 z-70 flex items-center justify-center bg-black/90 p-4">
            <div className="relative bg-[#1A1A1A] border border-[#333333] rounded-lg max-w-2xl w-full p-4 text-center">
              <div className="flex items-center justify-between pb-3 border-b border-[#262626] mb-3">
                <span className="text-xs font-bold text-white uppercase">
                  Transaction Screenshot Proof
                </span>
                <button
                  onClick={() => setPreviewImage(null)}
                  className="text-[#888888] hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <img
                src={previewImage}
                alt="Payment Proof"
                className="max-h-[70vh] max-w-full mx-auto object-contain rounded border border-[#333333]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
