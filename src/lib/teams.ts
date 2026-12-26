import type {
  DraftPick,
  DrawMode,
  DrawResult,
  Player,
  Skill,
  Team,
  TeamTheme,
} from '../types';
import { createId } from './names';

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 6;
export const TEAM_COUNT_OPTIONS = [2, 3, 4, 5, 6] as const;

export const TEAM_THEMES: TeamTheme[] = [
  { key: 'tangerine', label: 'Tangerine', bg: '#ff5a1f', ink: '#10233b' },
  { key: 'turf', label: 'Turf', bg: '#07835a', ink: '#fbf6ea' },
  { key: 'voltage', label: 'Voltage', bg: '#ffd23f', ink: '#10233b' },
  { key: 'crimson', label: 'Crimson', bg: '#c92f27', ink: '#fbf6ea' },
  { key: 'sky', label: 'Sky', bg: '#1e6fc4', ink: '#fbf6ea' },
  { key: 'violet', label: 'Violet', bg: '#5939bd', ink: '#fbf6ea' },
];

export function getTeamTheme(slot: number): TeamTheme {
  const index = (Math.max(1, Math.trunc(slot)) - 1) % TEAM_THEMES.length;
  return TEAM_THEMES[index];
}

export function pad2(value: number): string {
  return String(Math.max(0, Math.trunc(value))).padStart(2, '0');
}

export function makeTeamId(slot: number): string {
  return `team-${slot}`;
}

export function clampTeamCount(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 2;
  return Math.min(MAX_TEAMS, Math.max(MIN_TEAMS, Math.round(n)));
}

export function teamLabel(slot: number): string {
  return `Team ${pad2(slot)}`;
}

type Rng = () => number;

function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function teamSignature(teams: Team[]): string {
  return teams
    .slice()
    .sort((a, b) => a.slot - b.slot)
    .map((team) => `${team.slot}:${team.playerIds.slice().sort().join('~')}`)
    .join('|');
}

function rosterSignature(lockedBySlot: Map<number, Team>, rosters: Map<number, string[]>): string {
  const pairs: Array<[number, string[]]> = [];
  for (const team of lockedBySlot.values()) pairs.push([team.slot, team.playerIds]);
  for (const [slot, ids] of rosters) pairs.push([slot, ids]);
  return pairs
    .sort((a, b) => a[0] - b[0])
    .map(([slot, ids]) => `${slot}:${ids.slice().sort().join('~')}`)
    .join('|');
}

/**
 * Make a floor rating average for a set of players. Unrated players count as
 * this average when teams are balanced by skill.
 */
export function effectiveFallback(players: Player[]): number {
  const rated = players.filter((player) => player.skill != null) as Array<Player & { skill: Skill }>;
  if (rated.length === 0) return 3;
  return rated.reduce((sum, player) => sum + player.skill, 0) / rated.length;
}

export interface GenerateOptions {
  players: Player[];
  teamCount: number;
  /** Captains chosen by the user, in team order. */
  captainIds?: string[];
  /** Teams marked locked. These stay exactly as they are. */
  lockedTeams?: Team[];
  /** Previous draw. Used to keep captains and to avoid repeating the same rosters. */
  previousTeams?: Team[];
  rng?: Rng;
  trialCount?: number;
}

export interface GeneratedTeams {
  teams: Team[];
  mode: DrawMode;
  balanceSpread: number | null;
}

interface TrialCandidate {
  rosters: Map<number, string[]>;
  signature: string;
  variance: number;
}

/**
 * Group players into balanced teams.
 *
 * - Teams differ in size by at most one (when no teams are locked).
 * - Captains chosen by the user are placed first, one per team in order.
 * - Any team without a chosen captain gets an automatic captain: its
 *   highest-rated player (or its first player when nobody is rated).
 * - With any rating present, teams are balanced by average skill. Unrated
 *   players count as the average rating of the rated players.
 * - With no ratings, rosters are drawn at random.
 * - Locked teams are kept, and only the other teams are redrawn.
 */
export function generateTeams(options: GenerateOptions): GeneratedTeams {
  const rng = options.rng ?? Math.random;
  const teamCount = options.teamCount;
  if (!Number.isInteger(teamCount) || teamCount < MIN_TEAMS || teamCount > MAX_TEAMS) {
    throw new Error('Choose between 2 and 6 teams.');
  }

  const playersById = new Map<string, Player>();
  for (const player of options.players) {
    if (!playersById.has(player.id)) playersById.set(player.id, player);
  }
  const allPlayers = Array.from(playersById.values());
  const totalPlayers = allPlayers.length;
  if (totalPlayers < teamCount) {
    throw new Error(`Need at least ${teamCount} players to make ${teamCount} teams.`);
  }

  const hasAnyRating = allPlayers.some((player) => player.skill != null);
  const mode: DrawMode = hasAnyRating ? 'skill' : 'shuffle';
  const fallback = effectiveFallback(allPlayers);
  const effectiveById = new Map<string, number>();
  for (const player of allPlayers) effectiveById.set(player.id, player.skill ?? fallback);
  const effective = (player: Player): number => effectiveById.get(player.id) ?? fallback;

  // Keep only valid locked teams, and never reuse a player in two places.
  const lockedBySlot = new Map<number, Team>();
  const lockedPlayerIds = new Set<string>();
  for (const raw of (options.lockedTeams ?? []).slice().sort((a, b) => a.slot - b.slot)) {
    if (!raw.locked || raw.slot < 1 || raw.slot > teamCount || lockedBySlot.has(raw.slot)) continue;
    const ids = raw.playerIds.filter((id) => playersById.has(id) && !lockedPlayerIds.has(id));
    if (ids.length === 0) continue;
    ids.forEach((id) => lockedPlayerIds.add(id));
    const captainId =
      raw.captainId && ids.includes(raw.captainId) ? raw.captainId : ids[0] ?? null;
    lockedBySlot.set(raw.slot, {
      id: makeTeamId(raw.slot),
      slot: raw.slot,
      playerIds: ids,
      captainId,
      locked: true,
    });
  }

  const openSlots: number[] = [];
  for (let slot = 1; slot <= teamCount; slot += 1) {
    if (!lockedBySlot.has(slot)) openSlots.push(slot);
  }

  const poolPlayers = allPlayers.filter((player) => !lockedPlayerIds.has(player.id));
  const poolIds = new Set(poolPlayers.map((player) => player.id));
  const chosenCaptains = (options.captainIds ?? []).filter(
    (id, index, list) => poolIds.has(id) && list.indexOf(id) === index,
  );

  // Seed each open team with a captain. Keep a team's captain from the last
  // draw when that captain is still in the pool, then place new choices.
  const seededBySlot = new Map<number, string>();
  const seededIds = new Set<string>();
  const previousBySlot = new Map((options.previousTeams ?? []).map((team) => [team.slot, team]));
  for (const slot of openSlots) {
    const previous = previousBySlot.get(slot);
    if (
      previous?.captainId &&
      poolIds.has(previous.captainId) &&
      !seededIds.has(previous.captainId)
    ) {
      seededBySlot.set(slot, previous.captainId);
      seededIds.add(previous.captainId);
    }
  }
  for (const captainId of chosenCaptains) {
    if (seededIds.has(captainId)) continue;
    const openSlot = openSlots.find((slot) => !seededBySlot.has(slot));
    if (openSlot === undefined) break;
    seededBySlot.set(openSlot, captainId);
    seededIds.add(captainId);
  }

  const finishTeams = (rosters: Map<number, string[]>): Team[] => {
    const teams: Team[] = [];
    for (let slot = 1; slot <= teamCount; slot += 1) {
      const locked = lockedBySlot.get(slot);
      if (locked) {
        teams.push({ ...locked, playerIds: locked.playerIds.slice(), locked: true });
        continue;
      }
      const ids = rosters.get(slot) ?? [];
      let captainId = seededBySlot.get(slot) ?? null;
      if (!captainId) {
        let best: Player | null = null;
        for (const id of ids) {
          const player = playersById.get(id);
          if (!player) continue;
          if (!best || effective(player) > effective(best) + 1e-9) best = player;
        }
        captainId = best?.id ?? null;
      }
      teams.push({ id: makeTeamId(slot), slot, playerIds: ids, captainId, locked: false });
    }

    // Defensive repair: every team needs a captain who is on its roster.
    for (const team of teams) {
      if (team.captainId && team.playerIds.includes(team.captainId)) continue;
      let best: Player | null = null;
      for (const id of team.playerIds) {
        const player = playersById.get(id);
        if (!player) continue;
        if (!best || effective(player) > effective(best) + 1e-9) best = player;
      }
      team.captainId = best?.id ?? null;
    }

    // Final invariant: every player appears exactly once.
    const placed = new Set<string>();
    for (const team of teams) {
      for (const id of team.playerIds) {
        if (placed.has(id)) throw new Error('Could not build fair teams. Please try again.');
        placed.add(id);
      }
    }
    if (placed.size !== totalPlayers) {
      throw new Error('Could not build fair teams. Please try again.');
    }
    return teams.sort((a, b) => a.slot - b.slot);
  };

  const finish = (teams: Team[]): GeneratedTeams => ({
    teams,
    mode,
    balanceSpread: hasAnyRating ? computeBalanceSpread(teams, allPlayers) : null,
  });

  // Everything is locked: keep the board exactly as it is.
  if (openSlots.length === 0) {
    return finish(finishTeams(new Map()));
  }

  const openCount = openSlots.length;
  const openPoolSize = poolPlayers.length;
  if (openPoolSize < openCount) {
    throw new Error('Not enough players remain for the open teams. Unlock a team and try again.');
  }

  const openBase = Math.floor(openPoolSize / openCount);
  const openExtra = openPoolSize % openCount;
  const remainingPlayers = poolPlayers.filter((player) => !seededIds.has(player.id));
  const previousSignature = options.previousTeams?.length
    ? teamSignature(options.previousTeams)
    : null;

  const targetsForTrial = (): Map<number, number> => {
    const extras = new Set(shuffle(openSlots, rng).slice(0, openExtra));
    const targets = new Map<number, number>();
    for (const slot of openSlots) targets.set(slot, openBase + (extras.has(slot) ? 1 : 0));
    return targets;
  };

  const emptyRosters = (): Map<number, string[]> => {
    const rosters = new Map<number, string[]>();
    for (const slot of openSlots) {
      const seed = seededBySlot.get(slot);
      rosters.set(slot, seed ? [seed] : []);
    }
    return rosters;
  };

  const randomFill = (targets: Map<number, number>): Map<number, string[]> => {
    const rosters = emptyRosters();
    const tokens: number[] = [];
    for (const slot of openSlots) {
      const need = targets.get(slot)! - rosters.get(slot)!.length;
      for (let i = 0; i < need; i += 1) tokens.push(slot);
    }
    const ids = shuffle(remainingPlayers.map((player) => player.id), rng);
    const shuffledTokens = shuffle(tokens, rng);
    for (let i = 0; i < shuffledTokens.length; i += 1) {
      rosters.get(shuffledTokens[i])!.push(ids[i]);
    }
    return rosters;
  };

  const greedyFill = (targets: Map<number, number>): Map<number, string[]> => {
    const rosters = emptyRosters();
    const sums = new Map<number, number>();
    for (const slot of openSlots) {
      const seed = seededBySlot.get(slot);
      sums.set(slot, seed ? effectiveById.get(seed)! : 0);
    }
    const ranked = shuffle(remainingPlayers.slice(), rng).sort(
      (a, b) => effective(b) - effective(a),
    );
    for (const player of ranked) {
      const playerValue = effective(player);
      let bestSlot = -1;
      let bestScore = Number.POSITIVE_INFINITY;
      for (const slot of openSlots) {
        const roster = rosters.get(slot)!;
        if (roster.length >= targets.get(slot)!) continue;
        const score = (sums.get(slot)! + playerValue) / (roster.length + 1) + (rng() - 0.5) * 1e-7;
        if (score < bestScore) {
          bestScore = score;
          bestSlot = slot;
        }
      }
      if (bestSlot < 0) throw new Error('Could not fill the teams. Please try again.');
      rosters.get(bestSlot)!.push(player.id);
      sums.set(bestSlot, sums.get(bestSlot)! + playerValue);
    }
    return rosters;
  };

  const varianceOf = (rosters: Map<number, string[]>): number => {
    let total = 0;
    let count = 0;
    for (const slot of openSlots) {
      const ids = rosters.get(slot)!;
      total += ids.reduce((sum, id) => sum + effectiveById.get(id)!, 0);
      count += ids.length;
    }
    const mean = total / count;
    let variance = 0;
    for (const slot of openSlots) {
      const ids = rosters.get(slot)!;
      const average = ids.reduce((sum, id) => sum + effectiveById.get(id)!, 0) / ids.length;
      variance += (average - mean) ** 2;
    }
    return variance;
  };

  const localSearch = (rosters: Map<number, string[]>): void => {
    let total = 0;
    let count = 0;
    for (const slot of openSlots) {
      const ids = rosters.get(slot)!;
      total += ids.reduce((sum, id) => sum + effectiveById.get(id)!, 0);
      count += ids.length;
    }
    const mean = total / count;
    let rounds = 0;
    while (rounds < 40) {
      rounds += 1;
      const sums = new Map<number, number>();
      for (const slot of openSlots) {
        const ids = rosters.get(slot)!;
        sums.set(
          slot,
          ids.reduce((sum, id) => sum + effectiveById.get(id)!, 0),
        );
      }
      let bestDelta = -1e-9;
      let move: { aSlot: number; bSlot: number; aId: string; bId: string } | null = null;

      for (let i = 0; i < openCount; i += 1) {
        for (let j = i + 1; j < openCount; j += 1) {
          const aSlot = openSlots[i];
          const bSlot = openSlots[j];
          const aRoster = rosters.get(aSlot)!;
          const bRoster = rosters.get(bSlot)!;
          const aSize = aRoster.length;
          const bSize = bRoster.length;
          const aSum = sums.get(aSlot)!;
          const bSum = sums.get(bSlot)!;
          const aAverage = aSum / aSize;
          const bAverage = bSum / bSize;
          const base = (aAverage - mean) ** 2 + (bAverage - mean) ** 2;

          for (const aId of aRoster) {
            if (seededIds.has(aId)) continue;
            const aValue = effectiveById.get(aId)!;
            for (const bId of bRoster) {
              if (seededIds.has(bId)) continue;
              const bValue = effectiveById.get(bId)!;
              const nextAAverage = (aSum - aValue + bValue) / aSize;
              const nextBAverage = (bSum - bValue + aValue) / bSize;
              const delta =
                (nextAAverage - mean) ** 2 + (nextBAverage - mean) ** 2 - base;
              if (delta < bestDelta) {
                bestDelta = delta;
                move = { aSlot, bSlot, aId, bId };
              }
            }
          }
        }
      }

      if (!move) break;
      const aRoster = rosters.get(move.aSlot)!;
      const bRoster = rosters.get(move.bSlot)!;
      aRoster[aRoster.indexOf(move.aId)] = move.bId;
      bRoster[bRoster.indexOf(move.bId)] = move.aId;
    }
  };

  if (mode === 'shuffle') {
    // Pure random draw into teams of equal size. Retry to avoid an exact repeat.
    let chosenRosters: Map<number, string[]> | null = null;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const targets = targetsForTrial();
      const rosters = randomFill(targets);
      chosenRosters = rosters;
      if (!previousSignature || rosterSignature(lockedBySlot, rosters) !== previousSignature) {
        break;
      }
    }
    return finish(finishTeams(chosenRosters!));
  }

  // Skill balance: many randomized starts, each polished with swaps, then pick
  // a well-balanced draw that is different from the last one when possible.
  const defaultTrials = totalPlayers <= 24 ? 240 : totalPlayers <= 60 ? 120 : 60;
  const trials = Math.max(8, options.trialCount ?? defaultTrials);
  const candidates: TrialCandidate[] = [];
  for (let trial = 0; trial < trials; trial += 1) {
    const targets = targetsForTrial();
    const rosters = trial % 5 === 4 ? randomFill(targets) : greedyFill(targets);
    localSearch(rosters);
    candidates.push({
      rosters,
      signature: rosterSignature(lockedBySlot, rosters),
      variance: varianceOf(rosters),
    });
  }
  candidates.sort((a, b) => a.variance - b.variance);

  let freshCandidates = candidates;
  if (previousSignature) {
    const fresh = candidates.filter((candidate) => candidate.signature !== previousSignature);
    if (fresh.length > 0) freshCandidates = fresh;
  }
  const bestFreshVariance = freshCandidates[0].variance;
  const nearBest = freshCandidates
    .filter((candidate) => candidate.variance <= bestFreshVariance * 1.03 + 1e-6)
    .slice(0, 10);
  const choice = nearBest[Math.floor(rng() * nearBest.length)] ?? freshCandidates[0];
  return finish(finishTeams(choice.rosters));
}

/** Spread between the highest and lowest team average, using effective ratings. */
export function computeBalanceSpread(teams: Team[], players: Iterable<Player>): number {
  const active = Array.from(players);
  const fallback = effectiveFallback(active);
  const effectiveById = new Map<string, number>();
  for (const player of active) effectiveById.set(player.id, player.skill ?? fallback);

  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const team of teams) {
    if (team.playerIds.length === 0) continue;
    const sum = team.playerIds.reduce((acc, id) => acc + (effectiveById.get(id) ?? fallback), 0);
    const average = sum / team.playerIds.length;
    min = Math.min(min, average);
    max = Math.max(max, average);
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return 0;
  return max - min;
}

export interface TeamStats {
  count: number;
  ratedCount: number;
  /** Average of the rated players only. Null when nobody on the team is rated. */
  avgSkill: number | null;
}

export function teamStats(team: Team, playersById: Map<string, Player>): TeamStats {
  const squad = team.playerIds
    .map((id) => playersById.get(id))
    .filter((player): player is Player => Boolean(player));
  const rated = squad.filter((player): player is Player & { skill: Skill } => player.skill != null);
  return {
    count: squad.length,
    ratedCount: rated.length,
    avgSkill: rated.length
      ? rated.reduce((sum, player) => sum + player.skill, 0) / rated.length
      : null,
  };
}

/** Captain first, then rated players from high to low, then unrated players. */
export function orderTeamRoster(team: Team, playersById: Map<string, Player>): Player[] {
  const entries = team.playerIds
    .map((id, index) => ({ player: playersById.get(id), index }))
    .filter((entry): entry is { player: Player; index: number } => Boolean(entry.player));
  entries.sort((a, b) => {
    const aCaptain = a.player.id === team.captainId ? 0 : 1;
    const bCaptain = b.player.id === team.captainId ? 0 : 1;
    if (aCaptain !== bCaptain) return aCaptain - bCaptain;
    const aSkill = a.player.skill ?? -1;
    const bSkill = b.player.skill ?? -1;
    if (aSkill !== bSkill) return bSkill - aSkill;
    return a.index - b.index;
  });
  return entries.map((entry) => entry.player);
}

/**
 * Build the pick-by-pick order for Draft Night.
 * Teams pick in a snake order (1..N, then N..1). Each team's captain is
 * already on the team, so only the remaining players are picked.
 */
export function buildDraftPicks(teams: Team[], players: Iterable<Player>): DraftPick[] {
  const playersById = new Map<string, Player>();
  for (const player of players) playersById.set(player.id, player);
  const active = Array.from(playersById.values());
  const fallback = effectiveFallback(active);
  const effective = (player: Player): number => player.skill ?? fallback;

  const sortedTeams = teams.slice().sort((a, b) => a.slot - b.slot);
  const queues = new Map<string, string[]>();
  for (const team of sortedTeams) {
    const queue = team.playerIds
      .map((id, order) => ({ player: playersById.get(id), order }))
      .filter(
        (entry): entry is { player: Player; order: number } =>
          Boolean(entry.player) && entry.player!.id !== team.captainId,
      )
      .sort((a, b) => effective(b.player) - effective(a.player) || a.order - b.order)
      .map((entry) => entry.player.id);
    queues.set(team.id, queue);
  }

  let remaining = Array.from(queues.values()).reduce((sum, queue) => sum + queue.length, 0);
  const picks: DraftPick[] = [];
  let round = 0;
  let guard = 0;

  while (remaining > 0 && guard < 10000) {
    guard += 1;
    round += 1;
    const order = round % 2 === 1 ? sortedTeams : sortedTeams.slice().reverse();
    let roundPick = 0;
    for (const team of order) {
      const queue = queues.get(team.id)!;
      if (queue.length === 0) continue;
      const playerId = queue.shift()!;
      remaining -= 1;
      roundPick += 1;
      picks.push({
        index: picks.length,
        pickNumber: picks.length + 1,
        round,
        roundPick,
        teamId: team.id,
        teamSlot: team.slot,
        captainId: team.captainId,
        playerId,
      });
    }
  }
  return picks;
}

/** Plain-text version of the draw, for Copy and Share. */
export function formatDrawText(result: DrawResult, playersById: Map<string, Player>): string {
  const modeLabel = result.mode === 'skill' ? 'Balanced by skill' : 'Random shuffle';
  const ratedCount = Array.from(playersById.values()).filter((player) => player.skill != null).length;
  const lines: string[] = [];
  lines.push('CAPTAIN - TEAM DRAW');
  const meta = [`${playersById.size} players`, `${result.teams.length} teams`, modeLabel];
  if (result.mode === 'skill' && result.balanceSpread != null) {
    meta.push(`Spread ${result.balanceSpread.toFixed(1)}`);
  }
  lines.push(meta.join(' / '));
  if (result.mode === 'skill' && ratedCount < playersById.size) {
    lines.push('Unrated players count as the rated-group average in the balance.');
  }
  lines.push('');

  for (const team of result.teams.slice().sort((a, b) => a.slot - b.slot)) {
    const stats = teamStats(team, playersById);
    const captain = team.captainId ? playersById.get(team.captainId) : undefined;
    lines.push(
      `TEAM ${pad2(team.slot)} | Captain: ${captain?.name ?? 'Auto pick'} | Avg skill: ${
        stats.avgSkill != null ? stats.avgSkill.toFixed(1) : 'n/a'
      }`,
    );
    orderTeamRoster(team, playersById).forEach((player, index) => {
      const captainMark = player.id === team.captainId ? ' (C)' : '';
      const skillMark = player.skill != null ? ` ${player.skill}/5` : '';
      lines.push(`#${pad2(index + 1)} ${player.name}${captainMark}${skillMark}`);
    });
    lines.push('');
  }

  return lines.join('\n').trimEnd();
}

export function makeDrawResult(generated: GeneratedTeams, teamCount: number): DrawResult {
  return {
    id: createId('draw'),
    createdAt: Date.now(),
    teamCount,
    teams: generated.teams,
    mode: generated.mode,
    balanceSpread: generated.balanceSpread,
  };
}
