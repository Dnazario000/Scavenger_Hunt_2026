import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, '..', 'data');
const dbPath = path.join(dataDir, 'scavenger-hunt.db');

fs.mkdirSync(dataDir, { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS players (
  player_id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS challenge (
  challenge_id INTEGER PRIMARY KEY AUTOINCREMENT,
  question_text TEXT NOT NULL,
  challenge_type TEXT NOT NULL,
  options_json TEXT,
  correct_answer TEXT NOT NULL,
  difficulty_level TEXT NOT NULL,
  clue_value TEXT NOT NULL,
  display_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS game_session (
  session_id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT,
  session_status TEXT NOT NULL,
  radius REAL NOT NULL,
  prize_revealed INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS player_progress (
  progress_id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL,
  challenge_id INTEGER NOT NULL,
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  UNIQUE(player_id, challenge_id),
  FOREIGN KEY (player_id) REFERENCES players(player_id),
  FOREIGN KEY (challenge_id) REFERENCES challenge(challenge_id)
);

CREATE TABLE IF NOT EXISTS nfc_claim (
  claim_id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL,
  session_id INTEGER NOT NULL,
  scan_timestamp TEXT NOT NULL,
  is_valid INTEGER NOT NULL DEFAULT 1,
  claimant_name TEXT NOT NULL,
  UNIQUE(player_id),
  FOREIGN KEY (player_id) REFERENCES players(player_id),
  FOREIGN KEY (session_id) REFERENCES game_session(session_id)
);

CREATE TABLE IF NOT EXISTS game_config (
  config_key TEXT PRIMARY KEY,
  config_value TEXT NOT NULL
);
`);
const playerColumns = db.prepare(`PRAGMA table_info(players)`).all();
const hasIsAdmin = playerColumns.some((col) => col.name === 'is_admin');

if (!hasIsAdmin) {
  db.prepare(`ALTER TABLE players ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0`).run();
}
export function getDbPath() {
  return dbPath;
}
