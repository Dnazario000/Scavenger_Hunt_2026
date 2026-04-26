import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { db } from './db.js';
import { calculateRadius, MAX_RADIUS } from './config.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

const sessions = new Map();

function getUserByUsername(username) {
  return db.prepare('SELECT * FROM players WHERE username = ?').get(username);
}

function getUserById(playerId) {
  return db.prepare('SELECT * FROM players WHERE player_id = ?').get(playerId);
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token || !sessions.has(token)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const session = sessions.get(token);
  req.auth = session;
  next();
}

function adminOnly(req, res, next) {
  const user = getUserById(req.auth.playerId);

  if (!user || !user.is_admin) {
    return res.status(403).json({ error: 'Admin access required' });
  }

  next();
}



function getChallengeRows() {
  return db.prepare('SELECT * FROM challenge ORDER BY display_order ASC').all();
}

function getCompletedCount(playerId) {
  const row = db.prepare(
    'SELECT COUNT(*) as count FROM player_progress WHERE player_id = ? AND is_completed = 1'
  ).get(playerId);
  return row.count;
}

function getTotalChallenges() {
  const row = db.prepare('SELECT COUNT(*) as count FROM challenge').get();
  return row.count;
}

function getLatestActiveGameSession(playerId) {
  return db.prepare(
    `SELECT * FROM game_session
     WHERE player_id = ?
     ORDER BY session_id DESC
     LIMIT 1`
  ).get(playerId);
}

function buildProgress(playerId) {
  const totalChallenges = getTotalChallenges();
  const completedCount = getCompletedCount(playerId);
  const completedIds = db.prepare(
    'SELECT challenge_id FROM player_progress WHERE player_id = ? AND is_completed = 1 ORDER BY challenge_id ASC'
  ).all(playerId).map((row) => row.challenge_id);
  const session = getLatestActiveGameSession(playerId);
  const config = getPrizeConfig();

  return {
    completedIds,
    completedCount,
    totalChallenges,
    radius: session?.radius ?? MAX_RADIUS,
    prizeRevealed: Boolean(session?.prize_revealed),
    latestSessionId: session?.session_id ?? null,
    prizeLocation: Boolean(session?.prize_revealed) ? config : null,
  };
}

function getPrizeConfig() {
  const rows = db.prepare('SELECT config_key, config_value FROM game_config').all();
  const map = Object.fromEntries(rows.map((row) => [row.config_key, row.config_value]));
  return {
    label: map.prize_label,
    lat: Number(map.prize_lat),
    lng: Number(map.prize_lng),
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/auth/register', (req, res) => {
  const { username, password, captchaPassed } = req.body;

  if (!captchaPassed) {
    return res.status(400).json({ error: 'CAPTCHA failed' });
  }

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  if (String(password).length < 10) {
    return res.status(400).json({ error: 'Password must be at least 10 characters' });
  }

  if (getUserByUsername(username)) {
    return res.status(400).json({ error: 'Username already exists' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db.prepare(
    'INSERT INTO players (username, password_hash, created_at) VALUES (?, ?, ?)'
  ).run(username, passwordHash, new Date().toISOString());

  const token = uuidv4();
  sessions.set(token, { playerId: result.lastInsertRowid, username });

  res.status(201).json({ 
    token, 
    username,
    isAdmin: false,
   });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password, captchaPassed } = req.body;

  if (!captchaPassed) {
    return res.status(400).json({ error: 'CAPTCHA failed' });
  }

  const user = getUserByUsername(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const token = uuidv4();
  sessions.set(token, { playerId: user.player_id, username: user.username });

  res.json({ 
    token,
    username: user.username, 
    isAdmin: Boolean(user.is_admin),
  });
});

app.post('/api/auth/logout', auth, (req, res) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) sessions.delete(token);
  res.json({ success: true });
});

app.get('/api/challenges', auth, (_req, res) => {
  const challenges = getChallengeRows().map((row) => ({
    id: row.challenge_id,
    question: row.question_text,
    type: row.challenge_type,
    options: row.options_json ? JSON.parse(row.options_json) : [],
    difficulty: row.difficulty_level,
  }));

  res.json(challenges);
});

app.post('/api/game/start', auth, (req, res) => {
  const playerId = req.auth.playerId;
  db.prepare('DELETE FROM player_progress WHERE player_id = ?').run(playerId);
  db.prepare('DELETE FROM game_session WHERE player_id = ?').run(playerId);
  db.prepare('DELETE FROM nfc_claim WHERE player_id = ?').run(playerId);

  const result = db.prepare(
    'INSERT INTO game_session (player_id, start_time, session_status, radius, prize_revealed) VALUES (?, ?, ?, ?, 0)'
  ).run(playerId, new Date().toISOString(), 'playing', MAX_RADIUS);

  res.status(201).json({
    sessionId: result.lastInsertRowid,
    radius: MAX_RADIUS,
    prizeRevealed: false,
  });
});

app.get('/api/game/progress', auth, (req, res) => {
  res.json(buildProgress(req.auth.playerId));
});

app.post('/api/challenges/:id/submit', auth, (req, res) => {
  const playerId = req.auth.playerId;
  const challengeId = Number(req.params.id);
  const { answer } = req.body;

  const challenge = db.prepare('SELECT * FROM challenge WHERE challenge_id = ?').get(challengeId);
  if (!challenge) {
    return res.status(404).json({ error: 'Challenge not found' });
  }

  const session = getLatestActiveGameSession(playerId);
  if (!session) {
    return res.status(400).json({ error: 'Start a game first' });
  }

  const alreadyCompleted = db.prepare(
    'SELECT * FROM player_progress WHERE player_id = ? AND challenge_id = ? AND is_completed = 1'
  ).get(playerId, challengeId);

  if (alreadyCompleted) {
    return res.json({
      correct: true,
      message: 'Challenge already completed',
      clue: challenge.clue_value,
      progress: buildProgress(playerId),
    });
  }

  if (String(answer) !== challenge.correct_answer) {
    return res.json({ correct: false, message: 'Incorrect answer' });
  }

  db.prepare(`
    INSERT INTO player_progress (player_id, challenge_id, is_completed, completed_at)
    VALUES (?, ?, 1, ?)
    ON CONFLICT(player_id, challenge_id)
    DO UPDATE SET is_completed = 1, completed_at = excluded.completed_at
  `).run(playerId, challengeId, new Date().toISOString());

  const completedCount = getCompletedCount(playerId);
  const totalChallenges = getTotalChallenges();
  const prizeRevealed = completedCount === totalChallenges ? 1 : 0;
  const radius = calculateRadius(completedCount, totalChallenges);

  db.prepare(`
    UPDATE game_session
    SET radius = ?, prize_revealed = ?,
        session_status = ?, end_time = CASE WHEN ? = 1 THEN COALESCE(end_time, ?) ELSE end_time END
    WHERE session_id = ?
  `).run(
    radius,
    prizeRevealed,
    prizeRevealed ? 'prize_revealed' : 'playing',
    prizeRevealed,
    new Date().toISOString(),
    session.session_id
  );

  res.json({
    correct: true,
    message: 'Correct answer',
    clue: challenge.clue_value,
    progress: buildProgress(playerId),
  });
});

app.post('/api/claim', auth, (req, res) => {
  const playerId = req.auth.playerId;
  const { claimantName } = req.body;

  if (!claimantName || !String(claimantName).trim()) {
    return res.status(400).json({ error: 'Claimant name is required' });
  }

  const session = getLatestActiveGameSession(playerId);
  if (!session || !session.prize_revealed) {
    return res.status(403).json({ error: 'Prize location has not been revealed yet' });
  }

  const duplicate = db.prepare('SELECT * FROM nfc_claim WHERE player_id = ?').get(playerId);
  if (duplicate) {
    return res.status(400).json({ error: 'This account already submitted a claim' });
  }

  const existingWinner = db.prepare(
    'SELECT * FROM nfc_claim WHERE is_valid = 1 ORDER BY scan_timestamp ASC LIMIT 1'
  ).get();

  const timestamp = new Date().toISOString();
  db.prepare(
    'INSERT INTO nfc_claim (player_id, session_id, scan_timestamp, is_valid, claimant_name) VALUES (?, ?, ?, 1, ?)'
  ).run(playerId, session.session_id, timestamp, claimantName.trim());

  db.prepare(
    'UPDATE game_session SET session_status = ? WHERE session_id = ?'
  ).run(existingWinner ? 'completed' : 'winner', session.session_id);

  const winnerRecord = db.prepare(`
    SELECT n.scan_timestamp, p.username, n.claimant_name
    FROM nfc_claim n
    JOIN players p ON p.player_id = n.player_id
    ORDER BY n.scan_timestamp ASC
    LIMIT 1
  `).get();

  res.json({
    claimedAt: timestamp,
    isWinner: !existingWinner,
    winner: winnerRecord,
  });
});

app.get('/api/leaderboard', auth, (_req, res) => {
  const rows = db.prepare(`
    SELECT
      p.username,
      gs.start_time,
      gs.end_time,
      n.scan_timestamp,
      CASE
        WHEN gs.end_time IS NOT NULL
        THEN CAST((julianday(gs.end_time) - julianday(gs.start_time)) * 86400 AS INTEGER)
        ELSE NULL
      END AS completion_time_seconds
    FROM game_session gs
    JOIN players p ON p.player_id = gs.player_id
    LEFT JOIN nfc_claim n ON n.session_id = gs.session_id
    ORDER BY
      CASE WHEN completion_time_seconds IS NULL THEN 1 ELSE 0 END,
      completion_time_seconds ASC,
      n.scan_timestamp ASC
  `).all();

  const winner = db.prepare(`
    SELECT p.username, n.claimant_name, n.scan_timestamp
    FROM nfc_claim n
    JOIN players p ON p.player_id = n.player_id
    WHERE n.is_valid = 1
    ORDER BY n.scan_timestamp ASC
    LIMIT 1
  `).get();

  res.json({ rows, winner: winner || null });
});

app.get('/api/me', auth, (req, res) => {
  const user = getUserById(req.auth.playerId);
  res.json({ 
    username: user.username, 
    playerId: user.player_id, 
    isAdmin: Boolean(user.is_admin),
  });
});

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});



app.get('/api/admin/config', auth, adminOnly, (_req, res) => {
  const rows = db.prepare('SELECT config_key, config_value FROM game_config').all();
  const config = Object.fromEntries(rows.map((row) => [row.config_key, row.config_value]));
  res.json(config);
});

app.put('/api/admin/config', auth, adminOnly, (req, res) => {
  const { prize_label, prize_lat, prize_lng } = req.body;

  const updates = [
    ['prize_label', String(prize_label ?? '')],
    ['prize_lat', String(prize_lat ?? '')],
    ['prize_lng', String(prize_lng ?? '')],
  ];

  const stmt = db.prepare(`
    INSERT INTO game_config (config_key, config_value)
    VALUES (?, ?)
    ON CONFLICT(config_key)
    DO UPDATE SET config_value = excluded.config_value
  `);

  const transaction = db.transaction((items) => {
    for (const [key, value] of items) {
      stmt.run(key, value);
    }
  });

  transaction(updates);

  res.json({ success: true });
});

app.get('/api/admin/challenges', auth, adminOnly, (_req, res) => {
  const rows = db.prepare(`
    SELECT
      challenge_id,
      question_text,
      challenge_type,
      options_json,
      correct_answer,
      difficulty_level,
      clue_value,
      display_order
    FROM challenge
    ORDER BY display_order ASC, challenge_id ASC
  `).all();

  res.json(rows);
});

app.post('/api/admin/challenges', auth, adminOnly, (req, res) => {
  const {
    question_text,
    challenge_type,
    options_json,
    correct_answer,
    difficulty_level,
    clue_value,
    display_order,
  } = req.body;

  if (!question_text || !challenge_type || !correct_answer) {
    return res.status(400).json({ error: 'question_text, challenge_type, and correct_answer are required' });
  }

  const result = db.prepare(`
    INSERT INTO challenge (
      question_text,
      challenge_type,
      options_json,
      correct_answer,
      difficulty_level,
      clue_value,
      display_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    question_text,
    challenge_type,
    options_json || null,
    correct_answer,
    difficulty_level || 'easy',
    clue_value || '',
    Number(display_order) || 0
  );

  res.status(201).json({
    success: true,
    challenge_id: result.lastInsertRowid,
  });
});

app.put('/api/admin/challenges/:id', auth, adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const {
    question_text,
    challenge_type,
    options_json,
    correct_answer,
    difficulty_level,
    clue_value,
    display_order,
  } = req.body;

  const existing = db.prepare('SELECT * FROM challenge WHERE challenge_id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Challenge not found' });
  }

  db.prepare(`
    UPDATE challenge
    SET
      question_text = ?,
      challenge_type = ?,
      options_json = ?,
      correct_answer = ?,
      difficulty_level = ?,
      clue_value = ?,
      display_order = ?
    WHERE challenge_id = ?
  `).run(
    question_text,
    challenge_type,
    options_json || null,
    correct_answer,
    difficulty_level || 'easy',
    clue_value || '',
    Number(display_order) || 0,
    id
  );

  res.json({ success: true });
});

app.delete('/api/admin/challenges/:id', auth, adminOnly, (req, res) => {
  const id = Number(req.params.id);

  const existing = db.prepare('SELECT * FROM challenge WHERE challenge_id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Challenge not found' });
  }

  db.prepare('DELETE FROM player_progress WHERE challenge_id = ?').run(id);
  db.prepare('DELETE FROM challenge WHERE challenge_id = ?').run(id);

  res.json({ success: true });
});