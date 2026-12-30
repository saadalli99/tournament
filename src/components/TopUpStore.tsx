import React, { useState } from 'react';
import { useTournaments } from '../context/TournamentContext';
import { INITIAL_TOPUP_ITEMS, STORE_CURRENCY_BANNER } from '../lib/initialData';
import { TopUpItem, GameTitle } from '../types';
import { Zap, AlertTriangle, ShieldCheck, CheckCircle2, ShoppingBag } from 'lucide-react';

interface TopUpStoreProps {
  onOpenCashier: () => void;
  onOpenAuth: () => void;
}

export const TopUpStore: React.FC<TopUpStoreProps> = ({ onOpenCashier, onOpenAuth }) => {
  const { currentUser, buyTopUp, myTopUpOrders, checkSufficientBalance, saveUserProgress } = useTournaments();
  const TOPUP_GAME_KEY = 'netflix_tournament_topup_game';
  const TOPUP_UID_KEY = `netflix_tournament_topup_uid_${currentUser?.id || 'guest'}`;

  const [selectedGame, setSelectedGame] = useState<GameTitle>(() => {
    if (currentUser?.last_state?.last_topup_game) return currentUser.last_state.last_topup_game;
    try {
      const saved = localStorage.getItem(TOPUP_GAME_KEY);
      return saved === 'PUBG Mobile' ? 'PUBG Mobile' : 'Free Fire';
    } catch {
      return 'Free Fire';
    }
  });
  const [playerUid, setPlayerUid] = useState<string>(() => {
    try {
      return localStorage.getItem(TOPUP_UID_KEY) || currentUser?.game_uid || '';
    } catch {
      return currentUser?.game_uid || '';
    }
  });
  const [selectedItem, setSelectedItem] = useState<TopUpItem | null>(null);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);

  // Sync saved game & UID when user switches/resumes account
  React.useEffect(() => {
    if (currentUser?.last_state?.last_topup_game) {
      setSelectedGame(currentUser.last_state.last_topup_game);
    }
    try {
      const savedUid = localStorage.getItem(TOPUP_UID_KEY);
      if (savedUid) {
        setPlayerUid(savedUid);
      } else if (currentUser?.game_uid) {
        setPlayerUid(currentUser.game_uid);
      }
    } catch {
      if (currentUser?.game_uid) setPlayerUid(currentUser.game_uid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  // Persist selected top-up game
  React.useEffect(() => {
    saveUserProgress({ last_topup_game: selectedGame });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGame]);

  // Persist UID draft locally per account
  React.useEffect(() => {
    try {
      localStorage.setItem(TOPUP_UID_KEY, playerUid);
    } catch {
      // Ignore storage quota errors
    }
  }, [playerUid, TOPUP_UID_KEY]);

  const filteredItems = INITIAL_TOPUP_ITEMS.filter(item => item.game === selectedGame);
  const userOrders = myTopUpOrders;

  const handleInitiateBuy = (item: TopUpItem) => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    const { sufficient } = checkSufficientBalance(item.price_rs);
    if (!sufficient) {
      onOpenCashier();
      return;
    }
    setSelectedItem(item);
    setConfirmModalOpen(true);
  };

  const handleConfirmPurchase = async () => {
    if (!selectedItem || !currentUser) return;
    await buyTopUp(selectedItem, playerUid || currentUser.game_uid);
    setConfirmModalOpen(false);
    setSelectedItem(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Top Header & Visual Feature */}
      <div className="relative rounded-xl overflow-hidden bg-gradient-to-r from-[#1E1111] via-[#1A1A1A] to-[#141414] border border-[#2F2F2F] p-6 sm:p-8 mb-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="max-w-xl">
            <span className="text-xs font-bold text-[#E50914] uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Zap className="w-4 h-4" />
              <span>Official In-Game Currency Vault</span>
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight font-['Outfit'] mb-2">
              DIRECT TOP-UP STORE
            </h2>
            <p className="text-sm text-[#A3A3A3] leading-relaxed">
              Instantly buy <strong className="text-white">Free Fire Diamonds</strong> and{' '}
              <strong className="text-white">PUBG Mobile UC</strong> using your verified platform wallet. Direct in-game UID delivery within minutes.
            </p>
          </div>

          <div className="w-full md:w-auto shrink-0 flex items-center gap-4">
            <div className="h-28 w-44 rounded-lg overflow-hidden border border-[#3A3A3A] bg-black">
              <img
                src={STORE_CURRENCY_BANNER}
                alt="Currency Store"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Game Selector Tabs */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-[#262626]">
        <div className="flex items-center gap-2 p-1 bg-[#1A1A1A] rounded-lg border border-[#2A2A2A]">
          <button
            onClick={() => setSelectedGame('Free Fire')}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-md transition-colors ${
              selectedGame === 'Free Fire'
                ? 'bg-[#E50914] text-white shadow-md'
                : 'text-[#888888] hover:text-white'
            }`}
          >
            Free Fire Diamonds
          </button>
          <button
            onClick={() => setSelectedGame('PUBG Mobile')}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-md transition-colors ${
              selectedGame === 'PUBG Mobile'
                ? 'bg-[#E50914] text-white shadow-md'
                : 'text-[#888888] hover:text-white'
            }`}
          >
            PUBG Mobile UC
          </button>
        </div>

        {currentUser && (
          <div className="flex items-center gap-2 text-xs text-[#888888]">
            <span>Your Player Game UID:</span>
            <input
              type="text"
              value={playerUid}
              onChange={e => setPlayerUid(e.target.value)}
              placeholder="e.g. 55441199"
              className="bg-[#141414] border border-[#333333] rounded px-2.5 py-1 text-white font-mono text-xs focus:outline-none focus:border-[#E50914]"
            />
          </div>
        )}
      </div>

      {/* Catalog Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-12">
        {filteredItems.map(item => {
          const { sufficient, missing } = checkSufficientBalance(item.price_rs);

          return (
            <div
              key={item.id}
              className="relative bg-[#1A1A1A] border border-[#2A2A2A] hover:border-[#3A3A3A] rounded-lg p-5 flex flex-col justify-between transition-all"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#A3A3A3]">
                    {item.game}
                  </span>
                  {item.tag && (
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-[#E50914]/20 border border-[#E50914]/40 text-[#E50914] px-2 py-0.5 rounded">
                      {item.tag}
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-bold text-white uppercase font-['Outfit'] mb-1">
                  {item.title}
                </h3>
                <p className="text-xs text-[#888888] mb-4">
                  Delivered straight to in-game UID: {playerUid || 'Enter UID'}
                </p>
              </div>

              <div>
                <div className="flex items-baseline justify-between mb-4 pt-3 border-t border-[#262626]">
                  <span className="text-xs text-[#888888]">Cost</span>
                  <span className="text-xl font-black font-mono tabular-nums text-white">
                    RS {item.price_rs.toLocaleString()}
                  </span>
                </div>

                {/* Strict Balance Guard */}
                {!currentUser ? (
                  <button
                    onClick={onOpenAuth}
                    className="w-full py-2.5 px-4 rounded bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase tracking-wider transition-colors"
                  >
                    Sign In to Purchase
                  </button>
                ) : !sufficient ? (
                  <button
                    onClick={onOpenCashier}
                    title={`Click to deposit missing RS ${missing} via Easypaisa or JazzCash`}
                    className="w-full py-2.5 px-4 rounded bg-[#E50914]/15 hover:bg-[#E50914]/25 border border-[#E50914]/50 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-[#E50914] shrink-0" />
                    <span className="text-[#E50914] font-bold">INSUFFICIENT FUNDS ⚠️</span>
                    <span className="text-[#CCCCCC] text-[11px]">(Need RS {missing})</span>
                  </button>
                ) : (
                  <button
                    onClick={() => handleInitiateBuy(item)}
                    className="w-full py-2.5 px-4 rounded bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 shadow-lg shadow-[#E50914]/20 active:scale-[0.98]"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Purchase with Wallet</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Confirmation Modal */}
      {confirmModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#1A1A1A] border border-[#333333] rounded-lg max-w-md w-full p-6 text-left">
            <h3 className="text-lg font-bold text-white uppercase font-['Outfit'] mb-2">
              Confirm Purchase
            </h3>
            <p className="text-xs text-[#A3A3A3] mb-4">
              Are you sure you want to purchase <strong>{selectedItem.title}</strong>? The cost will be deducted immediately from your active balance.
            </p>

            <div className="bg-[#141414] p-3 rounded border border-[#262626] mb-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#888888]">Game:</span>
                <span className="text-white font-medium">{selectedItem.game}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#888888]">Item:</span>
                <span className="text-white font-medium">{selectedItem.currency_amount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#888888]">Player UID:</span>
                <span className="text-white font-mono">{playerUid || currentUser?.game_uid}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#262626]">
                <span className="text-[#888888]">Total Cost:</span>
                <span className="text-emerald-400 font-bold font-mono">RS {selectedItem.price_rs}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setConfirmModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#888888] hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmPurchase}
                className="px-5 py-2 bg-[#E50914] hover:bg-[#B81D24] text-white text-xs font-bold uppercase rounded transition-colors"
              >
                Confirm & Pay RS {selectedItem.price_rs}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User's Recent Orders History */}
      {currentUser && userOrders.length > 0 && (
        <div className="mt-8 border-t border-[#262626] pt-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-4">
            My Top-Up Orders History
          </h3>
          <div className="bg-[#1A1A1A] border border-[#262626] rounded-lg overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#141414] text-[#888888] border-b border-[#262626]">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Game</th>
                  <th className="py-2.5 px-4 font-semibold">Item</th>
                  <th className="py-2.5 px-4 font-semibold">Player UID</th>
                  <th className="py-2.5 px-4 font-semibold">Cost</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626]">
                {userOrders.map(order => (
                  <tr key={order.id} className="hover:bg-[#222222]">
                    <td className="py-2.5 px-4 font-medium text-white">{order.game}</td>
                    <td className="py-2.5 px-4 text-[#CCCCCC]">{order.item_title}</td>
                    <td className="py-2.5 px-4 font-mono text-[#A3A3A3]">{order.game_uid}</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-white">RS {order.amount_cost}</td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          order.status === 'COMPLETED'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : order.status === 'REJECTED'
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-amber-500/20 text-amber-400'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-[#888888]">
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
