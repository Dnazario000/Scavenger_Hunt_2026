import type { Challenge, LeaderboardResponse, Progress } from './types';

const API_BASE = 'http://localhost:4000/api';

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }

  return data as T;
}

export const api = {
  register: (payload: { username: string; password: string; captchaPassed: boolean }) =>
    request<{ token: string; username: string; isAdmin: boolean }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { username: string; password: string; captchaPassed: boolean }) =>
    request<{ token: string; username: string; isAdmin: boolean }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: (token: string) =>
    request<{ success: boolean }>('/auth/logout', { method: 'POST' }, token),

  getChallenges: (token: string) => request<Challenge[]>('/challenges', {}, token),

  startGame: (token: string) =>
    request<{ sessionId: number; radius: number; prizeRevealed: boolean }>('/game/start', { method: 'POST' }, token),

  getProgress: (token: string) => request<Progress>('/game/progress', {}, token),

  submitAnswer: (token: string, id: number, answer: string) =>
    request<{
      correct: boolean;
      message: string;
      clue?: string;
      progress?: Progress;
    }>(`/challenges/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answer }),
    }, token),

  submitClaim: (token: string, claimantName: string) =>
    request<{
      claimedAt: string;
      isWinner: boolean;
      winner: { username: string; claimant_name: string; scan_timestamp: string };
    }>('/claim', {
      method: 'POST',
      body: JSON.stringify({ claimantName }),
    }, token),

  getLeaderboard: (token: string) => request<LeaderboardResponse>('/leaderboard', {}, token),
};
