import AdminChallenges from './components/AdminChallenges';
import AdminConfig from './components/AdminConfig';
import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import FakeMap from './components/FakeMap';
import type { Challenge, LeaderboardResponse, Progress } from './types';

const TOKEN_KEY = 'sh_token';
const USERNAME_KEY = 'sh_username';
const IS_ADMIN_KEY = 'sh_is_admin';

export default function App() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [screen, setScreen] = useState<'auth' | 'game' | 'leaderboard' | 'admin'>('auth');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [captchaPassed, setCaptchaPassed] = useState(false);
  const [token, setToken] = useState<string | null>(localStorage.getItem(TOKEN_KEY));
  const [currentUser, setCurrentUser] = useState(localStorage.getItem(USERNAME_KEY) || '');
  const [isAdmin, setIsAdmin] = useState(localStorage.getItem(IS_ADMIN_KEY) === 'true');
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [claimName, setClaimName] = useState(localStorage.getItem(USERNAME_KEY) || '');
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const nextChallenge = useMemo(() => {
    if (!progress) return null;
    return challenges.find((challenge) => !progress.completedIds.includes(challenge.id)) || null;
  }, [challenges, progress]);

  useEffect(() => {
    if (!token) return;
    setScreen('game');
    void loadGameData(token);
  }, [token]);

  async function loadGameData(activeToken: string) {
    try {
      const [challengeRows, progressData] = await Promise.all([
        api.getChallenges(activeToken),
        api.getProgress(activeToken),
      ]);
      setChallenges(challengeRows);
      setProgress(progressData);
      setClaimName(localStorage.getItem(USERNAME_KEY) || '');
    } catch (error) {
      handleError(error);
    }
  }

  function handleError(error: unknown) {
    setMessage(error instanceof Error ? error.message : 'Something went wrong');
  }

  async function handleAuthSubmit() {
    setLoading(true);
    setMessage('');
    if (!captchaPassed) {
      setMessage('Please confirm you are not a robot.');
      setLoading(false);
      return;
    }

    try {
      const payload = { username, password, captchaPassed };
      const result = mode === 'register' ? await api.register(payload) : await api.login(payload);
      localStorage.setItem(TOKEN_KEY, result.token);
      localStorage.setItem(USERNAME_KEY, result.username);
      localStorage.setItem(IS_ADMIN_KEY, String(result.isAdmin));

      setToken(result.token);
      setCurrentUser(result.username);
      setIsAdmin(Boolean(result.isAdmin));
      setClaimName(result.username);
      setUsername('');
      setPassword('');
      setCaptchaPassed(false);
    } catch (error) {
      handleError(error);
    } finally {
      setLoading(false);
    }
  }

  async function handleStartGame() {
    if (!token) return;
    setLoading(true);
    setMessage('');
    try {
      await api.startGame(token);
      await loadGameData(token);
      setSelectedAnswer('');
      setMessage('New game started.');
    } catch (error) {
      handleError(error);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitAnswer() {
    if (!token || !nextChallenge || !selectedAnswer) return;
    setLoading(true);
    setMessage('');
    try {
      const result = await api.submitAnswer(token, nextChallenge.id, selectedAnswer);
      if (result.progress) setProgress(result.progress);
      setSelectedAnswer('');
      setMessage(result.correct ? `Correct. ${result.clue || ''}` : result.message);
    } catch (error) {
      handleError(error);
    } finally {
      setLoading(false);
    }
  }

  async function handleClaim() {
    if (!token) return;
    setLoading(true);
    setMessage('');
    try {
      const result = await api.submitClaim(token, claimName);
      setMessage(
        result.isWinner
          ? `Claim submitted. You are currently the winner as of ${new Date(result.claimedAt).toLocaleString()}.`
          : `Claim submitted. Current winner: ${result.winner.username}.`
      );
      await loadLeaderboard();
    } catch (error) {
      handleError(error);
    } finally {
      setLoading(false);
    }
  }

  async function loadLeaderboard() {
    if (!token) return;
    try {
      const data = await api.getLeaderboard(token);
      setLeaderboard(data);
      setScreen('leaderboard');
    } catch (error) {
      handleError(error);
    }
  }

  async function handleLogout() {
    if (token) {
      try {
        await api.logout(token);
      } catch {
        // ignore logout failures on local dev
      }
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USERNAME_KEY);
    localStorage.removeItem(IS_ADMIN_KEY);

    setToken(null);
    setCurrentUser('');
    setIsAdmin(false);
    setChallenges([]);
    setProgress(null);
    setLeaderboard(null);
    setScreen('auth');
    setMessage('Logged out.');
  }

  if (screen === 'auth') {
    return (
      <div className="page auth-page">
        <div className="hero card">
          <h1>Scavenger Hunt Cybersecurity Game</h1>
          
          <p>
            Local runnable version with React frontend, Express backend, SQLite database,
            seeded challenges, progress tracking, prize reveal, and simulated NFC claiming.
          </p>
          <ul>
            <li>Register or log in</li>
            <li>Answer cybersecurity challenges</li>
            <li>Shrink the search area</li>
            <li>Reveal the prize location</li>
            <li>Submit the first valid claim</li>
          </ul>
        </div>

        <div className="card auth-card">
          <h2>{mode === 'login' ? 'Sign in' : 'Create account'}</h2>
          <label>
            Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <label className="checkbox-row">
            <input type="checkbox" checked={captchaPassed} onChange={(e) => setCaptchaPassed(e.target.checked)} />
            I’m not a robot
          </label>
          <button onClick={handleAuthSubmit} disabled={loading}>
            {loading ? 'Working...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
          <button className="secondary" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
            {mode === 'login' ? 'Need an account?' : 'Already have an account?'}
          </button>
          <p className="hint">Demo seeded user: demo / password1234</p>
          {message && <div className="message">{message}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="page app-page">
      <header className="topbar card">
        <div>
          <h1>Welcome, {currentUser}</h1>
          <p>Complete all required challenges to reveal the exact prize location.</p>
        </div>
        <div className="actions">
          <button onClick={handleStartGame}>Start / Reset Game</button>

          <button
            className={screen === 'game' ? 'active-tab' : 'secondary'}
            onClick={() => setScreen('game')}
          >
            Game
          </button>

          <button
            className={screen === 'leaderboard' ? 'active-tab' : 'secondary'}
            onClick={loadLeaderboard}
          >
            Leaderboard
          </button>

          {isAdmin && (
            <button
              className={screen === 'admin' ? 'active-tab' : 'secondary'}
              onClick={() => setScreen('admin')}
            >
              Admin
            </button>
          )}

          <button className="secondary" onClick={handleLogout}>Logout</button>


        </div>
      </header>

      {screen === 'leaderboard' && leaderboard ? (
        <section className="card">
          <div className="section-header">
            <h2>Leaderboard</h2>
            <button className="secondary" onClick={() => setScreen('game')}>Back to game</button>
          </div>
          {leaderboard.winner ? (
            <div className="winner-box">
              Winner: <strong>{leaderboard.winner.username}</strong> at{' '}
              {new Date(leaderboard.winner.scan_timestamp).toLocaleString()}
            </div>
          ) : (
            <div className="winner-box muted">No winner yet.</div>
          )}
          <div className="leaderboard-list">
            {leaderboard.rows.length === 0 ? (
              <p>No sessions yet.</p>
            ) : (
              leaderboard.rows.map((row, index) => (
                <div className="leaderboard-row" key={`${row.username}-${row.start_time}-${index}`}>
                  <div>
                    <strong>#{index + 1} {row.username}</strong>
                    <div className="small-text">Started: {new Date(row.start_time).toLocaleString()}</div>
                  </div>
                  <div className="small-text">
                    {row.completion_time_seconds === null ? 'In progress' : `${row.completion_time_seconds}s`}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      ) : screen === 'admin' && isAdmin && token ? (
        <main className="stack"> 
          <AdminConfig token={token} />
          <AdminChallenges token={token} />
        </main>
      ) : (
        <main className="grid">
          <section className="card">
            <div className="section-header">
              <h2>Map Progress</h2>
              <span className="pill">
                {progress?.completedCount ?? 0}/{progress?.totalChallenges ?? 0} complete
              </span>
            </div>
            <FakeMap progress={progress} />
            <div className="progress-line">
              <div
                className="progress-fill"
                style={{ width: `${progress ? (progress.completedCount / progress.totalChallenges) * 100 : 0}%` }}
              />
            </div>
            {progress?.prizeRevealed && progress.prizeLocation && (
              <div className="winner-box">
                Prize revealed at <strong>{progress.prizeLocation.label}</strong>
                <div className="small-text">
                  Coordinates: {progress.prizeLocation.lat}, {progress.prizeLocation.lng}
                </div>
              </div>
            )}
          </section>

          <section className="stack">
            <div className="card">
              <h2>Current Challenge</h2>
              {!progress?.latestSessionId ? (
                <p>Press “Start / Reset Game” to begin.</p>
              ) : nextChallenge ? (
                <>
                  <div className="small-text">Type: {nextChallenge.type.replace('_', ' ')}</div>
                  <p className="question">{nextChallenge.question}</p>
                  <div className="answers">
                    {nextChallenge.options.map((option) => (
                      <label key={option} className="answer-option">
                        <input
                          type="radio"
                          name={`challenge-${nextChallenge.id}`}
                          checked={selectedAnswer === option}
                          onChange={() => setSelectedAnswer(option)}
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                  <button onClick={handleSubmitAnswer} disabled={loading || !selectedAnswer}>Submit answer</button>
                </>
              ) : (
                <p>All challenges are complete. You can claim the prize now.</p>
              )}
            </div>

            <div className="card">
              <h2>NFC Prize Claim</h2>
              <label>
                Claim name
                <input value={claimName} onChange={(e) => setClaimName(e.target.value)} />
              </label>
              <button onClick={handleClaim} disabled={loading || !progress?.prizeRevealed}>
                Simulate NFC Scan and Claim
              </button>
              <p className="hint">
                In the real deployment, the physical NFC tag would open this claim flow through its stored HTTPS URL.
              </p>
            </div>
          </section>
        </main>
      )}
      
      
      
      {message && <div className="floating-message">{message}</div>}
    </div>
  );
}
