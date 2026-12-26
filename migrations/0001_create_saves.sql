-- Cloudflare D1 Schema for Stage 1 Demo Player Saves
CREATE TABLE IF NOT EXISTS player_saves (
  user_id TEXT PRIMARY KEY,
  email TEXT,
  display_name TEXT,
  save_json TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  boss_defeated INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_player_saves_updated ON player_saves(updated_at);
