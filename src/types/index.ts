export type UserRole = 'user' | 'admin';
export type AuthProvider = 'google' | 'email';
export type AppTab = 'tournaments' | 'topup' | 'cashier' | 'mymatches' | 'rules' | 'videostudio';

export interface UserLastState {
  last_tab: AppTab;
  last_game_filter: 'ALL' | GameTitle;
  last_scroll_y: number;
  last_topup_game?: GameTitle;
  last_visited_at: string;
}

export interface UserProfile {
  id: string; // Corresponds to auth.uid()
  email: string;
  email_normalized?: string; // Canonical Gmail/email key for strict 1-account-per-Gmail enforcement
  full_name: string;
  phone: string;
  game_uid: string;
  wallet_balance: number; // Strictly RS 0 on signup/first login
  role: UserRole;
  auth_provider?: AuthProvider;
  avatar_url?: string;
  is_banned?: boolean;
  last_state?: UserLastState;
  created_at: string;
}

export type GameTitle = 'Free Fire' | 'PUBG Mobile';
export type MatchMode = 'Solo' | 'Duo' | 'Squad';
export type MatchStatus = 'UPCOMING' | 'LIVE' | 'COMPLETED' | 'CANCELLED';

export interface Tournament {
  id: string;
  title: string;
  game: GameTitle;
  mode: MatchMode;
  map: string;
  entry_fee: number;
  prize_pool: number;
  per_kill_reward: number;
  max_slots: number;
  match_time: string;
  status: MatchStatus;
  room_id: string | null;
  room_password: string | null;
  registered_players: string[]; // User IDs of joined players
  banner_url?: string;
  rules?: string[];
}

export interface TournamentRegistration {
  id: string;
  tournament_id: string;
  user_id: string; // Foreign key matching auth.uid()
  player_name: string;
  game_uid: string;
  paid_fee: number;
  registered_at: string;
}

export type PaymentGateway = 'Easypaisa' | 'JazzCash';
export type DepositStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export interface DepositRequest {
  id: string;
  user_id: string; // Foreign key matching auth.uid()
  user_name: string;
  user_phone: string;
  gateway: PaymentGateway;
  amount: number;
  trx_id: string;
  screenshot_url: string; // Base64 data or image preview URL
  status: DepositStatus;
  admin_note?: string;
  created_at: string;
  processed_at?: string;
}

export type WithdrawalStatus = 'PENDING' | 'COMPLETED' | 'REJECTED';

export interface WithdrawalRequest {
  id: string;
  user_id: string; // Foreign key matching auth.uid()
  user_name: string;
  account_title: string;
  account_number: string;
  payment_method: PaymentGateway;
  amount: number;
  status: WithdrawalStatus;
  created_at: string;
  processed_at?: string;
}

export interface TopUpItem {
  id: string;
  game: GameTitle;
  title: string;
  currency_amount: string;
  price_rs: number;
  tag?: string;
}

export interface TopUpOrder {
  id: string;
  user_id: string; // Foreign key matching auth.uid()
  user_name: string;
  game: GameTitle;
  item_title: string;
  amount_cost: number;
  game_uid: string;
  status: 'PENDING' | 'COMPLETED' | 'REJECTED';
  created_at: string;
}

export interface SupabaseConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  isConnected: boolean;
}
