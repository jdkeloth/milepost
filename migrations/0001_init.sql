-- Milepost initial Cloudflare D1 schema
-- Multi-user universal miles, credit cards, loyalty programs, transactions, and redemption goals

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  home_currency TEXT NOT NULL DEFAULT 'SGD',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS programs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  program_type TEXT NOT NULL DEFAULT 'airline',
  unit_name TEXT NOT NULL DEFAULT 'miles',
  starting_balance REAL NOT NULL DEFAULT 0,
  valuation_cpp REAL NOT NULL DEFAULT 1.8,
  transfer_partners_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  name TEXT NOT NULL,
  issuer TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'SGD',
  block_size REAL NOT NULL DEFAULT 5,
  rounding_mode TEXT NOT NULL DEFAULT 'floor',
  unlock_enabled INTEGER NOT NULL DEFAULT 0,
  unlock_label TEXT NOT NULL DEFAULT '',
  unlock_target REAL NOT NULL DEFAULT 0,
  unlock_period TEXT NOT NULL DEFAULT 'annual',
  unlock_bonus_type TEXT NOT NULL DEFAULT 'deferred_rate',
  unlock_lump_sum_points REAL NOT NULL DEFAULT 0,
  stack_enabled INTEGER NOT NULL DEFAULT 0,
  stack_name TEXT NOT NULL DEFAULT '',
  stack_transfer_note TEXT NOT NULL DEFAULT '',
  categories_json TEXT NOT NULL DEFAULT '[]',
  accent_tone TEXT NOT NULL DEFAULT 'forest',
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  card_id TEXT NOT NULL,
  tx_date TEXT NOT NULL,
  merchant TEXT NOT NULL,
  category_key TEXT NOT NULL,
  amount REAL NOT NULL,
  stack_rate REAL NOT NULL DEFAULT 0,
  stack_source TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  title TEXT NOT NULL,
  target_points REAL NOT NULL,
  cash_price_estimate REAL NOT NULL DEFAULT 0,
  target_date TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_programs_user ON programs(user_id);
CREATE INDEX IF NOT EXISTS idx_cards_user ON cards(user_id);
CREATE INDEX IF NOT EXISTS idx_cards_program ON cards(program_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, tx_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_card ON transactions(card_id);
CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id);
