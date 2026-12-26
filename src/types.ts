export type Tab = 'room' | 'board' | 'rosters';

export type ToastTone = 'ok' | 'info' | 'warn';

export type Skill = 1 | 2 | 3 | 4 | 5;

export interface Player {
  id: string;
  name: string;
  skill: Skill | null;
  addedAt: number;
}

export interface SavedRoster {
  id: string;
  name: string;
  players: Player[];
  teamCount: number;
  savedAt: number;
}

export interface Team {
  id: string;
  /** Stable team number, 1 through teamCount. Also selects the team color. */
  slot: number;
  playerIds: string[];
  captainId: string | null;
  locked: boolean;
}

export type DrawMode = 'skill' | 'shuffle';

export interface DrawResult {
  id: string;
  createdAt: number;
  teamCount: number;
  teams: Team[];
  mode: DrawMode;
  /** Spread between the best and weakest team average, 1-5 scale. Null for a pure shuffle. */
  balanceSpread: number | null;
}

export interface DraftProgress {
  resultId: string;
  pickIndex: number;
  completed: boolean;
  startedAt: number;
}

export interface AppState {
  version: 1;
  players: Player[];
  teamCount: number;
  captainIds: string[];
  rosters: SavedRoster[];
  result: DrawResult | null;
  draft: DraftProgress | null;
  soundOn: boolean;
}

export interface DraftPick {
  index: number;
  pickNumber: number;
  round: number;
  roundPick: number;
  teamId: string;
  teamSlot: number;
  captainId: string | null;
  playerId: string;
}

export interface TeamTheme {
  key: string;
  label: string;
  bg: string;
  ink: string;
}
