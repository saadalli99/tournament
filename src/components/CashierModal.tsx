import React, { useState, useRef } from 'react';
import { useTournaments } from '../context/TournamentContext';
import { PaymentGateway } from '../types';
import { OFFICIAL_PAYMENT_CHANNELS } from '../lib/initialData';
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Copy,
  Check,
  Upload,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  X
} from 'lucide-react';

interface CashierModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'deposit' | 'withdraw';
  onOpenAuth: () => void;
}

export const CashierModal: React.FC<CashierModalProps> = ({
  isOpen,
  onClose,
  defaultTab = 'deposit',
  onOpenAuth
}) => {
  const {
    currentUser,
    submitDeposit,
    submitWithdrawal,
    myDeposits,
    myWithdrawals,
    showToast
  } = useTournaments();

  const CASHIER_DRAFT_KEY = `netflix_tournament_cashier_draft_${currentUser?.id || 'guest'}`;

  const loadDraft = (key: string) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  const initialDraft = React.useMemo(() => loadDraft(CASHIER_DRAFT_KEY), [CASHIER_DRAFT_KEY]);

  const [activeTab, setActiveTab] = useState<'deposit' | 'withdraw'>(defaultTab);

  // Deposit Form State
  const [depositGateway, setDepositGateway] = useState<PaymentGateway>(initialDraft.depositGateway || 'Easypaisa');
  const [depositAmount, setDepositAmount] = useState<string>(initialDraft.depositAmount || '');
  const [trxId, setTrxId] = useState<string>(initialDraft.trxId || '');
  const [screenshotData, setScreenshotData] = useState<string>('');
  const [copiedNumber, setCopiedNumber] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Withdrawal Form State
  const [withdrawGateway, setWithdrawGateway] = useState<PaymentGateway>(initialDraft.withdrawGateway || 'Easypaisa');
  const [accountTitle, setAccountTitle] = useState<string>(initialDraft.accountTitle || currentUser?.full_name || '');
  const [accountNumber, setAccountNumber] = useState<string>(initialDraft.accountNumber || currentUser?.phone || '');
  const [withdrawAmount, setWithdrawAmount] = useState<string>(initialDraft.withdrawAmount || '');

  // Reload per-user draft when user logs in / switches
  React.useEffect(() => {
    const draft = loadDraft(CASHIER_DRAFT_KEY);
    setDepositGateway(draft.depositGateway || 'Easypaisa');
    setDepositAmount(draft.depositAmount || '');
    setTrxId(draft.trxId || '');
    setWithdrawGateway(draft.withdrawGateway || 'Easypaisa');
    setAccountTitle(draft.accountTitle || currentUser?.full_name || '');
    setAccountNumber(draft.accountNumber || currentUser?.phone || '');
    setWithdrawAmount(draft.withdrawAmount || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [CASHIER_DRAFT_KEY]);

  // Persist cashier draft fields so users start from where they left off
  React.useEffect(() => {
    try {
      localStorage.setItem(
        CASHIER_DRAFT_KEY,
        JSON.stringify({
          depositGateway,
          depositAmount,
          trxId,
          withdrawGateway,
          accountTitle,
          accountNumber,
          withdrawAmount
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [CASHIER_DRAFT_KEY, depositGateway, depositAmount, trxId, withdrawGateway, accountTitle, accountNumber, withdrawAmount]);

  // Sync defaults when currentUser changes
  React.useEffect(() => {
    if (currentUser) {
      if (!accountTitle && currentUser.full_name) setAccountTitle(currentUser.full_name);
      if (!accountNumber && currentUser.phone) setAccountNumber(currentUser.phone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  React.useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  if (!isOpen) return null;

  const handleCopyNumber = (num: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(num).catch(() => {});
    }
    setCopiedNumber(num);
    showToast(`Copied ${label} account number: ${num}`);
    setTimeout(() => setCopiedNumber(null), 2000);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('Image is too large! Maximum 5MB allowed.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setScreenshotData(reader.result as string);
      showToast('Proof screenshot attached successfully!');
    };
    reader.readAsDataURL(file);
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    const amt = parseFloat(depositAmount);
    if (isNaN(amt) || amt < 50) {
      showToast('Minimum deposit amount is RS 50.');
      return;
    }

    if (!trxId || trxId.trim().length < 4) {
      showToast('Please enter a valid Transaction ID.');
      return;
    }

    const res = await submitDeposit(depositGateway, amt, trxId, screenshotData);
    if (res.success) {
      setDepositAmount('');
      setTrxId('');
      setScreenshotData('');
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    const amt = parseFloat(withdrawAmount);
    if (isNaN(amt) || amt < 100) {
      showToast('Minimum withdrawal amount is RS 100.');
      return;
    }

    if (!accountTitle.trim() || !accountNumber.trim()) {
      showToast('Please provide both Account Title and Account Number.');
      return;
    }

    const res = await submitWithdrawal(accountTitle, accountNumber, withdrawGateway, amt);
    if (res.success) {
      setWithdrawAmount('');
    }
  };

  const userDeposits = myDeposits;
  const userWithdrawals = myWithdrawals;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto">
      <div className="relative bg-[#1A1A1A] border border-[#2F2F2F] rounded-xl max-w-2xl w-full my-8 overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#262626] bg-[#141414]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#E50914]/20 border border-[#E50914]/40 flex items-center justify-center text-[#E50914]">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white uppercase font-['Outfit']">
                CASHIER & WALLET
              </h2>
              <p className="text-xs text-[#888888]">
                Pakistani Mobile Banking · Easypaisa & JazzCash
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-[#888888] hover:text-white p-1 rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Balance Bar */}
        {currentUser ? (
          <div className="px-6 py-3 bg-[#111111] border-b border-[#262626] flex items-center justify-between text-xs">
            <span className="text-[#888888]">
              Active Balance for <strong className="text-white">{currentUser.full_name}</strong>:
            </span>
            <span className="text-lg font-bold font-mono tabular-nums text-white">
              RS {currentUser.wallet_balance.toLocaleString()}
            </span>
          </div>
        ) : (
          <div className="px-6 py-3 bg-[#E50914]/10 border-b border-[#E50914]/30 flex items-center justify-between text-xs text-white">
            <span>You are currently not logged in.</span>
            <button
              onClick={onOpenAuth}
              className="text-xs font-bold text-[#E50914] hover:underline"
            >
              Sign In Now →
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-[#262626] bg-[#161616]">
          <button
            onClick={() => setActiveTab('deposit')}
            className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors ${
              activeTab === 'deposit'
                ? 'text-white border-b-2 border-[#E50914] bg-[#1F1F1F]'
                : 'text-[#888888] hover:text-white'
            }`}
          >
            <ArrowDownLeft className="w-4 h-4 text-[#10B981]" />
            <span>Deposit Funds</span>
          </button>
          <button
            onClick={() => setActiveTab('withdraw')}
            className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors ${
              activeTab === 'withdraw'
                ? 'text-white border-b-2 border-[#E50914] bg-[#1F1F1F]'
                : 'text-[#888888] hover:text-white'
            }`}
          >
            <ArrowUpRight className="w-4 h-4 text-[#E50914]" />
            <span>Withdraw Winnings</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {activeTab === 'deposit' ? (
            <div>
              {/* Official Payment Account Numbers Display */}
              <div className="mb-6">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#A3A3A3] mb-3">
                  Step 1: Send money to our official accounts
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Easypaisa */}
                  <div className="bg-[#141414] border border-[#262626] rounded-lg p-3 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-xs font-bold text-[#10B981]">Easypaisa</span>
                        <span className="text-[10px] text-[#888888]">· 03422474062</span>
                      </div>
                      <span className="block text-sm font-bold font-mono text-white tracking-wide">
                        03422474062
                      </span>
                      <span className="text-[10px] text-[#777777]">Title: Netflix Tournament</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyNumber(OFFICIAL_PAYMENT_CHANNELS.easypaisa.number, 'Easypaisa')}
                      className="p-2 rounded bg-[#222222] hover:bg-[#2c2c2c] text-[#A3A3A3] hover:text-white transition-colors"
                      title="Copy Number"
                    >
                      {copiedNumber === OFFICIAL_PAYMENT_CHANNELS.easypaisa.number ? (
                        <Check className="w-4 h-4 text-[#10B981]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* JazzCash */}
                  <div className="bg-[#141414] border border-[#262626] rounded-lg p-3 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-xs font-bold text-[#F59E0B]">JazzCash</span>
                        <span className="text-[10px] text-[#888888]">· 03123574532</span>
                      </div>
                      <span className="block text-sm font-bold font-mono text-white tracking-wide">
                        03123574532
                      </span>
                      <span className="text-[10px] text-[#777777]">Title: Netflix Tournament</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyNumber(OFFICIAL_PAYMENT_CHANNELS.jazzcash.number, 'JazzCash')}
                      className="p-2 rounded bg-[#222222] hover:bg-[#2c2c2c] text-[#A3A3A3] hover:text-white transition-colors"
                      title="Copy Number"
                    >
                      {copiedNumber === OFFICIAL_PAYMENT_CHANNELS.jazzcash.number ? (
                        <Check className="w-4 h-4 text-[#10B981]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Deposit Submission Form */}
              <form onSubmit={handleDepositSubmit} className="space-y-4">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#A3A3A3]">
                  Step 2: Submit your deposit verification request
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Gateway Selector */}
                  <div>
                    <label className="block text-xs text-[#888888] mb-1">Payment Method Used</label>
                    <select
                      value={depositGateway}
                      onChange={e => setDepositGateway(e.target.value as PaymentGateway)}
                      className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E50914]"
                    >
                      <option value="Easypaisa">Easypaisa (03422474062)</option>
                      <option value="JazzCash">JazzCash (03123574532)</option>
                    </select>
                  </div>

                  {/* Amount Sent */}
                  <div>
                    <label className="block text-xs text-[#888888] mb-1">Amount Sent (RS)</label>
                    <input
                      type="number"
                      min="50"
                      step="10"
                      value={depositAmount}
                      onChange={e => setDepositAmount(e.target.value)}
                      placeholder="e.g. 500"
                      className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                      required
                    />
                  </div>
                </div>

                {/* TRX ID */}
                <div>
                  <label className="block text-xs text-[#888888] mb-1">
                    Transaction ID (TRX ID from SMS / App Receipt)
                  </label>
                  <input
                    type="text"
                    value={trxId}
                    onChange={e => setTrxId(e.target.value)}
                    placeholder="e.g. 19283746501 or EP998811"
                    className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-2 text-xs text-white font-mono uppercase focus:outline-none focus:border-[#E50914]"
                    required
                  />
                </div>

                {/* Screenshot Proof Upload */}
                <div>
                  <label className="block text-xs text-[#888888] mb-1">
                    Screenshot Proof (Receipt or SMS confirmation)
                  </label>

                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-[#333333] hover:border-[#E50914]/60 rounded-lg p-4 text-center cursor-pointer bg-[#141414]/60 transition-colors"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />

                    {screenshotData ? (
                      <div className="flex flex-col items-center">
                        <img
                          src={screenshotData}
                          alt="Payment Receipt Preview"
                          className="h-28 max-w-full object-contain rounded border border-[#444444] mb-2"
                        />
                        <span className="text-xs text-[#10B981] font-semibold">
                          ✓ Screenshot attached (Click to change)
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center py-2">
                        <Upload className="w-6 h-6 text-[#888888] mb-2" />
                        <span className="text-xs text-white font-medium">Click or tap to upload receipt</span>
                        <span className="text-[11px] text-[#666666]">PNG, JPG up to 5MB</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Notice */}
                <div className="bg-[#141414] border border-[#2A2A2A] rounded p-3 text-[11px] text-[#888888] flex items-start gap-2">
                  <Clock className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  <span>
                    Deposit requests are verified by admins. Upon verification, funds are immediately credited to your active wallet balance.
                  </span>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors shadow-lg shadow-[#E50914]/20"
                >
                  Submit Deposit Request (RS {depositAmount || 0})
                </button>
              </form>

              {/* Deposit History */}
              {userDeposits.length > 0 && (
                <div className="mt-8 pt-6 border-t border-[#262626]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#A3A3A3] mb-3">
                    Recent Deposit History
                  </h4>
                  <div className="space-y-2">
                    {userDeposits.map(dep => (
                      <div
                        key={dep.id}
                        className="bg-[#141414] border border-[#262626] rounded p-3 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">RS {dep.amount}</span>
                            <span className="text-[#888888]">via {dep.gateway}</span>
                          </div>
                          <span className="font-mono text-[11px] text-[#666666]">
                            TRX: {dep.trx_id}
                          </span>
                        </div>
                        <div className="text-right">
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
                          <span className="block text-[10px] text-[#666666] mt-0.5">
                            {new Date(dep.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Withdrawal Tab */
            <div>
              <div className="bg-[#141414] border border-[#2A2A2A] rounded-lg p-4 mb-6">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#E50914] shrink-0 mt-0.5" />
                  <div className="text-xs text-[#A3A3A3] space-y-1">
                    <p className="font-bold text-white">
                      Strict Withdrawal & Immediate Lock Policy:
                    </p>
                    <p>
                      1. As soon as you submit, the requested amount is <strong>immediately deducted/locked</strong> from your active balance.
                    </p>
                    <p>
                      2. If accepted: Funds are sent to your Easypaisa / JazzCash account.
                    </p>
                    <p>
                      3. If rejected: The locked amount is <strong>automatically and immediately refunded</strong> back to your wallet.
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleWithdrawSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Payment Method */}
                  <div>
                    <label className="block text-xs text-[#888888] mb-1">Payout Method</label>
                    <select
                      value={withdrawGateway}
                      onChange={e => setWithdrawGateway(e.target.value as PaymentGateway)}
                      className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E50914]"
                    >
                      <option value="Easypaisa">Easypaisa</option>
                      <option value="JazzCash">JazzCash</option>
                    </select>
                  </div>

                  {/* Amount */}
                  <div>
                    <label className="block text-xs text-[#888888] mb-1">Withdraw Amount (RS)</label>
                    <input
                      type="number"
                      min="100"
                      step="50"
                      value={withdrawAmount}
                      onChange={e => setWithdrawAmount(e.target.value)}
                      placeholder="e.g. 500"
                      className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                      required
                    />
                  </div>
                </div>

                {/* Account Title */}
                <div>
                  <label className="block text-xs text-[#888888] mb-1">
                    Account Title (Exact name on Easypaisa/JazzCash)
                  </label>
                  <input
                    type="text"
                    value={accountTitle}
                    onChange={e => setAccountTitle(e.target.value)}
                    placeholder="e.g. Muhammad Ali"
                    className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E50914]"
                    required
                  />
                </div>

                {/* Account Number */}
                <div>
                  <label className="block text-xs text-[#888888] mb-1">
                    Account Mobile Number (03XXXXXXXXX)
                  </label>
                  <input
                    type="text"
                    value={accountNumber}
                    onChange={e => setAccountNumber(e.target.value)}
                    placeholder="e.g. 03421234567"
                    className="w-full bg-[#141414] border border-[#333333] rounded px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#E50914]"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={!currentUser || currentUser.wallet_balance < parseFloat(withdrawAmount || '0')}
                  className={`w-full py-3 rounded text-xs font-bold uppercase tracking-wider transition-colors ${
                    !currentUser || currentUser.wallet_balance < parseFloat(withdrawAmount || '0')
                      ? 'bg-[#262626] text-[#777777] cursor-not-allowed'
                      : 'bg-[#E50914] hover:bg-[#B81D24] text-white shadow-lg shadow-[#E50914]/20'
                  }`}
                >
                  Request Payout (RS {withdrawAmount || 0})
                </button>
              </form>

              {/* Withdrawal History */}
              {userWithdrawals.length > 0 && (
                <div className="mt-8 pt-6 border-t border-[#262626]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#A3A3A3] mb-3">
                    Recent Withdrawal Requests
                  </h4>
                  <div className="space-y-2">
                    {userWithdrawals.map(wth => (
                      <div
                        key={wth.id}
                        className="bg-[#141414] border border-[#262626] rounded p-3 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">RS {wth.amount}</span>
                            <span className="text-[#888888]">to {wth.account_number} ({wth.payment_method})</span>
                          </div>
                          <span className="text-[11px] text-[#666666]">
                            Title: {wth.account_title}
                          </span>
                        </div>
                        <div className="text-right">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              wth.status === 'COMPLETED'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : wth.status === 'REJECTED'
                                ? 'bg-red-500/20 text-red-400'
                                : 'bg-amber-500/20 text-amber-400'
                            }`}
                          >
                            {wth.status === 'REJECTED' ? 'REJECTED (REFUNDED)' : wth.status}
                          </span>
                          <span className="block text-[10px] text-[#666666] mt-0.5">
                            {new Date(wth.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
