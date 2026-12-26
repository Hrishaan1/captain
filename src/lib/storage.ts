import type {
  AppState,
  DraftProgress,
  DrawMode,
  DrawResult,
  Player,
  SavedRoster,
  Skill,
  Team,
} from '../types';
import {
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MAX_ROSTERS,
  cleanName,
  createId,
} from './names';
import { clampTeamCount, computeBalanceSpread, makeTeamId } from './teams';

export const STORAGE_KEY = 'captain:v1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSkill(value: unknown): Skill | null {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  return n as Skill;
}

export function sanitizePlayers(input: unknown): Player[] {
  if (!Array.isArray(input)) return [];
  const players: Player[] = [];
  const ids = new Set<string>();
  for (const raw of input) {
    if (!isRecord(raw)) continue;
    const name = cleanName(raw.name).slice(0, MAX_NAME_LENGTH);
    if (!name) continue;
    let id = typeof raw.id === 'string' && raw.id ? raw.id : createId('p');
    if (ids.has(id)) id = createId('p');
    ids.add(id);
    players.push({
      id,
      name,
      skill: parseSkill(raw.skill),
      addedAt: typeof raw.addedAt === 'number' && Number.isFinite(raw.addedAt) ? raw.addedAt : Date.now(),
    });
    if (players.length >= MAX_PLAYERS) break;
  }
  return players;
}

export function sanitizeRosters(input: unknown): SavedRoster[] {
  if (!Array.isArray(input)) return [];
  const rosters: SavedRoster[] = [];
  const ids = new Set<string>();
  for (const raw of input) {
    if (!isRecord(raw)) continue;
    const name = String(raw.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name) continue;
    const players = sanitizePlayers(raw.players);
    if (players.length === 0) continue;
    let id = typeof raw.id === 'string' && raw.id ? raw.id : createId('roster');
    if (ids.has(id)) id = createId('roster');
    ids.add(id);
    rosters.push({
      id,
      name,
      players,
      teamCount: clampTeamCount(raw.teamCount),
      savedAt: typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) ? raw.savedAt : Date.now(),
    });
    if (rosters.length >= MAX_ROSTERS) break;
  }
  return rosters;
}

function sanitizeResult(
  input: unknown,
  players: Player[],
  teamCount: number,
): DrawResult | null {
  if (!isRecord(input)) return null;
  if (!Array.isArray(input.teams) || input.teams.length !== teamCount) return null;

  const playerIds = new Set(players.map((player) => player.id));
  const seen = new Set<string>();
  const teams: Team[] = [];

  for (const raw of input.teams) {
    if (!isRecord(raw)) return null;
    if (!Number.isInteger(raw.slot) || (raw.slot as number) < 1 || (raw.slot as number) > teamCount) {
      return null;
    }
    const slot = raw.slot as number;
    if (teams.some((team) => team.slot === slot)) return null;
    if (!Array.isArray(raw.playerIds)) return null;
    const ids: string[] = [];
    for (const id of raw.playerIds) {
      if (typeof id !== 'string' || !playerIds.has(id) || seen.has(id)) return null;
      seen.add(id);
      ids.push(id);
    }
    const captainId =
      typeof raw.captainId === 'string' && ids.includes(raw.captainId) ? raw.captainId : null;
    teams.push({
      id: makeTeamId(slot),
      slot,
      playerIds: ids,
      captainId,
      locked: raw.locked === true,
    });
  }

  // A result must include every player on the current roster exactly once.
  if (teams.length !== teamCount || seen.size !== players.length) return null;

  const mode: DrawMode = input.mode === 'skill' ? 'skill' : 'shuffle';
  const balanceSpread =
    typeof input.balanceSpread === 'number' && Number.isFinite(input.balanceSpread)
      ? input.balanceSpread
      : mode === 'skill'
        ? computeBalanceSpread(teams, players)
        : null;

  return {
    id: typeof input.id === 'string' && input.id ? input.id : createId('draw'),
    createdAt:
      typeof input.createdAt === 'number' && Number.isFinite(input.createdAt)
        ? input.createdAt
        : Date.now(),
    teamCount,
    teams: teams.sort((a, b) => a.slot - b.slot),
    mode,
    balanceSpread,
  };
}

function sanitizeDraft(input: unknown, result: DrawResult | null): DraftProgress | null {
  if (!result || !isRecord(input)) return null;
  if (input.resultId !== result.id) return null;
  const pickIndex =
    typeof input.pickIndex === 'number' && Number.isFinite(input.pickIndex)
      ? Math.max(0, Math.trunc(input.pickIndex))
      : 0;
  return {
    resultId: result.id,
    pickIndex,
    completed: input.completed === true,
    startedAt:
      typeof input.startedAt === 'number' && Number.isFinite(input.startedAt)
        ? input.startedAt
        : Date.now(),
  };
}

export function freshState(): AppState {
  return {
    version: 1,
    players: [],
    teamCount: 2,
    captainIds: [],
    rosters: [],
    result: null,
    draft: null,
    soundOn: false,
  };
}

export function sanitizeState(input: unknown): AppState {
  if (!isRecord(input)) return freshState();
  const players = sanitizePlayers(input.players);
  const teamCount = clampTeamCount(input.teamCount);
  const validIds = new Set(players.map((player) => player.id));
  const seenCaptains = new Set<string>();
  const captainIds: string[] = [];
  if (Array.isArray(input.captainIds)) {
    for (const id of input.captainIds) {
      if (typeof id !== 'string' || !validIds.has(id) || seenCaptains.has(id)) continue;
      seenCaptains.add(id);
      captainIds.push(id);
      if (captainIds.length >= teamCount) break;
    }
  }
  const rosters = sanitizeRosters(input.rosters);
  const result = sanitizeResult(input.result, players, teamCount);
  return {
    version: 1,
    players,
    teamCount,
    captainIds,
    rosters,
    result,
    draft: sanitizeDraft(input.draft, result),
    soundOn: input.soundOn === true,
  };
}

export function loadState(): AppState {
  if (typeof window === 'undefined') return freshState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshState();
    return sanitizeState(JSON.parse(raw) as unknown);
  } catch {
    return freshState();
  }
}

export function saveState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be full or blocked. The app still works for this session.
  }
}
