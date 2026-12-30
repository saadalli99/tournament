import { Tournament, TopUpItem } from '../types';
import heroArenaImg from '../assets/images/hero_esports_arena_1793112708160.jpg';
import storeCurrencyImg from '../assets/images/store_diamonds_uc_1793112709854.jpg';
import freeFireBannerImg from '../assets/images/game_banner_freefire_1793112710126.jpg';
import pubgBannerImg from '../assets/images/game_banner_pubg_1793112710455.jpg';

export const HERO_ARENA_BANNER = heroArenaImg;
export const STORE_CURRENCY_BANNER = storeCurrencyImg;
export const FREEFIRE_BANNER = freeFireBannerImg;
export const PUBG_BANNER = pubgBannerImg;

export const OFFICIAL_PAYMENT_CHANNELS = {
  easypaisa: {
    name: 'Easypaisa',
    number: '03422474062',
    title: 'Netflix Tournament Official',
    logoColor: 'text-[#10B981]',
    bgBadge: 'bg-[#10B981]/10 border-[#10B981]/30'
  },
  jazzcash: {
    name: 'JazzCash',
    number: '03123574532',
    title: 'Netflix Tournament Official',
    logoColor: 'text-[#F59E0B]',
    bgBadge: 'bg-[#F59E0B]/10 border-[#F59E0B]/30'
  }
};

export const INITIAL_TOPUP_ITEMS: TopUpItem[] = [
  // Free Fire Diamonds
  {
    id: 'ff-100',
    game: 'Free Fire',
    title: '100 + 10 Bonus Diamonds',
    currency_amount: '110 Diamonds',
    price_rs: 240,
    tag: 'Popular'
  },
  {
    id: 'ff-310',
    game: 'Free Fire',
    title: '310 + 31 Bonus Diamonds',
    currency_amount: '341 Diamonds',
    price_rs: 720,
    tag: 'Best Value'
  },
  {
    id: 'ff-520',
    game: 'Free Fire',
    title: '520 + 52 Bonus Diamonds',
    currency_amount: '572 Diamonds',
    price_rs: 1190
  },
  {
    id: 'ff-1060',
    game: 'Free Fire',
    title: '1,060 + 106 Bonus Diamonds',
    currency_amount: '1,166 Diamonds',
    price_rs: 2380,
    tag: 'Pro Gamer'
  },
  {
    id: 'ff-weekly',
    game: 'Free Fire',
    title: 'Weekly Elite Membership',
    currency_amount: '450 Diamonds Value',
    price_rs: 550,
    tag: 'VIP Perk'
  },
  {
    id: 'ff-monthly',
    game: 'Free Fire',
    title: 'Monthly Supreme Membership',
    currency_amount: '2,600 Diamonds Value',
    price_rs: 2450,
    tag: 'Max Savings'
  },

  // PUBG Mobile UC
  {
    id: 'pubg-60',
    game: 'PUBG Mobile',
    title: '60 Unknown Cash (UC)',
    currency_amount: '60 UC',
    price_rs: 270
  },
  {
    id: 'pubg-325',
    game: 'PUBG Mobile',
    title: '300 + 25 Bonus UC',
    currency_amount: '325 UC',
    price_rs: 1350,
    tag: 'Most Bought'
  },
  {
    id: 'pubg-660',
    game: 'PUBG Mobile',
    title: '600 + 60 Bonus UC (Royale Pass Ready)',
    currency_amount: '660 UC',
    price_rs: 2650,
    tag: 'Royale Pass'
  },
  {
    id: 'pubg-1800',
    game: 'PUBG Mobile',
    title: '1,500 + 300 Bonus UC',
    currency_amount: '1,800 UC',
    price_rs: 6490,
    tag: 'High Roller'
  }
];

export const INITIAL_TOURNAMENTS: Tournament[] = [
  {
    id: 'trn-ff-01',
    title: 'FREE FIRE GRAND MASTERS CLASH #104',
    game: 'Free Fire',
    mode: 'Squad',
    map: 'Bermuda (Remastered)',
    entry_fee: 150,
    prize_pool: 6000,
    per_kill_reward: 25,
    max_slots: 48,
    match_time: 'Tonight @ 9:00 PM PKT',
    status: 'UPCOMING',
    room_id: null,
    room_password: null,
    registered_players: [],
    banner_url: FREEFIRE_BANNER,
    rules: [
      'Emulators strictly prohibited; mobile devices only.',
      'Teaming with other squads results in an immediate ban and forfeiture of prize.',
      'Screenshots of end-game scoreboard must be saved by squad leaders.',
      'Room ID & Password will unlock 15 minutes before match start.'
    ]
  },
  {
    id: 'trn-pubg-01',
    title: 'PUBG MOBILE PRO SCRIMS SHOWDOWN #88',
    game: 'PUBG Mobile',
    mode: 'Squad',
    map: 'Erangel (Classic)',
    entry_fee: 250,
    prize_pool: 10000,
    per_kill_reward: 40,
    max_slots: 64,
    match_time: 'Tonight @ 10:30 PM PKT',
    status: 'UPCOMING',
    room_id: null,
    room_password: null,
    registered_players: [],
    banner_url: PUBG_BANNER,
    rules: [
      'All players must have minimum Level 35 and Tier Crown V+ in game.',
      'iPad view and third-party crosshairs are strictly banned.',
      'No flare gun camping in water zones.',
      'Prize pool distributed within 30 minutes after official room verification.'
    ]
  },
  {
    id: 'trn-ff-02',
    title: 'FREE FIRE DUO RUSH SURVIVOR CUP',
    game: 'Free Fire',
    mode: 'Duo',
    map: 'Purgatory',
    entry_fee: 100,
    prize_pool: 3800,
    per_kill_reward: 20,
    max_slots: 48,
    match_time: 'Tomorrow @ 6:00 PM PKT',
    status: 'UPCOMING',
    room_id: null,
    room_password: null,
    registered_players: [],
    banner_url: FREEFIRE_BANNER,
    rules: [
      'Both duo partners must be present in lobby on time.',
      'Default gun attributes enabled; no gun skin stats active.',
      'Character skills active.'
    ]
  },
  {
    id: 'trn-pubg-02',
    title: 'PUBG MOBILE SOLO WARRIOR DEATHMATCH',
    game: 'PUBG Mobile',
    mode: 'Solo',
    map: 'Sanhok (Bootcamp Madness)',
    entry_fee: 120,
    prize_pool: 4500,
    per_kill_reward: 35,
    max_slots: 50,
    match_time: 'Tomorrow @ 8:30 PM PKT',
    status: 'UPCOMING',
    room_id: null,
    room_password: null,
    registered_players: [],
    banner_url: PUBG_BANNER,
    rules: [
      'Solo format only. Any collusion results in permanent player blacklist.',
      'Red zone active. Vehicles permitted.',
      'Per-kill rewards credited straight to winner balance within 1 hour.'
    ]
  }
];

