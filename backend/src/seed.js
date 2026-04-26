import bcrypt from 'bcryptjs';
import { db, getDbPath } from './db.js';
import { DEFAULT_PRIZE, MAX_RADIUS } from './config.js';

const challenges = [
  {
    question_text: 'True or False: Reusing the same password across multiple sites is safe if the password is long.',
    challenge_type: 'true_false',
    options_json: JSON.stringify(['True', 'False']),
    correct_answer: 'False',
    difficulty_level: 'easy',
    clue_value: 'The prize is not on the south side of campus.',
    display_order: 1,
  },
  {
    question_text: 'Which option is the strongest example of multi-factor authentication?',
    challenge_type: 'multiple_choice',
    options_json: JSON.stringify([
      'Password only',
      'Password + phone code',
      'Username + security question',
      'PIN only'
    ]),
    correct_answer: 'Password + phone code',
    difficulty_level: 'easy',
    clue_value: 'The prize is closer to the academic buildings.',
    display_order: 2,
  },
  {
    question_text: 'Decrypt this Caesar cipher shifted by 1: TFDVSF',
    challenge_type: 'crypto',
    options_json: JSON.stringify(['SECURE', 'PASSWORD', 'FIREWALL', 'ENCRYPT']),
    correct_answer: 'SECURE',
    difficulty_level: 'medium',
    clue_value: 'The prize is near the northeast portion of the map.',
    display_order: 3,
  },
  {
    question_text: 'Which of these is most likely a phishing sign?',
    challenge_type: 'multiple_choice',
    options_json: JSON.stringify([
      'A known sender with normal grammar',
      'A message pressuring you to click immediately',
      'A bookmarked banking website',
      'A school portal reached directly by typing its URL'
    ]),
    correct_answer: 'A message pressuring you to click immediately',
    difficulty_level: 'easy',
    clue_value: 'The search area is now very small.',
    display_order: 4,
  },
];

function resetTables() {
  db.exec(`
    DELETE FROM nfc_claim;
    DELETE FROM player_progress;
    DELETE FROM game_session;
    DELETE FROM challenge;
    DELETE FROM players;
    DELETE FROM game_config;
    DELETE FROM sqlite_sequence WHERE name IN ('players', 'challenge', 'game_session', 'player_progress', 'nfc_claim');
  `);
}

function seedConfig() {
  const insert = db.prepare('INSERT INTO game_config (config_key, config_value) VALUES (?, ?)');
  insert.run('prize_label', DEFAULT_PRIZE.label);
  insert.run('prize_lat', String(DEFAULT_PRIZE.lat));
  insert.run('prize_lng', String(DEFAULT_PRIZE.lng));
  insert.run('max_radius', String(MAX_RADIUS));
}

function seedChallenges() {
  const insert = db.prepare(`
    INSERT INTO challenge (
      question_text, challenge_type, options_json, correct_answer, difficulty_level, clue_value, display_order
    ) VALUES (
      @question_text, @challenge_type, @options_json, @correct_answer, @difficulty_level, @clue_value, @display_order
    )
  `);

  for (const challenge of challenges) {
    insert.run(challenge);
  }
}

function seedDemoUser() {
  const hash = bcrypt.hashSync('password1234', 10);

  const existing = db.prepare(
    'SELECT * FROM players WHERE username = ?'
  ).get('demo');

  if (!existing) {
    db.prepare(
      'INSERT INTO players (username, password_hash, created_at) VALUES (?, ?, ?)'
    ).run('demo', hash, new Date().toISOString());
  }

  // always ensure demo is admin
  db.prepare(`UPDATE players SET is_admin = 1 WHERE username = ?`).run('demo');
}

resetTables();
seedConfig();
seedChallenges();
seedDemoUser();

console.log(`Database seeded successfully at: ${getDbPath()}`);
console.log('Demo login -> username: demo | password: password1234');
