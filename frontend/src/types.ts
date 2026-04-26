export type Challenge = {
  id: number;
  question: string;
  type: 'true_false' | 'multiple_choice' | 'crypto';
  options: string[];
  difficulty: string;
};

export type Progress = {
  completedIds: number[];
  completedCount: number;
  totalChallenges: number;
  radius: number;
  prizeRevealed: boolean;
  latestSessionId: number | null;
  prizeLocation: {
    label: string;
    lat: number;
    lng: number;
  } | null;
};

export type LeaderboardResponse = {
  rows: {
    username: string;
    start_time: string;
    end_time: string | null;
    scan_timestamp: string | null;
    completion_time_seconds: number | null;
  }[];
  winner: {
    username: string;
    claimant_name: string;
    scan_timestamp: string;
  } | null;
};
