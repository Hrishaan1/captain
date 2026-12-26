import { describe, expect, it } from 'vitest';
import type { Player, Team } from '../types';
import {
  buildDraftPicks,
  computeBalanceSpread,
  formatDrawText,
  generateTeams,
  makeDrawResult,
  orderTeamRoster,
  pad2,
  teamStats,
} from './teams';

function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePlayers(specs: Array<[string, Player['skill']]>): Player[] {
  return specs.map(([name, skill], index) => ({
    id: `p${index + 1}`,
    name,
    skill,
    addedAt: index,
  }));
}

const RATED_12 = makePlayers([
  ['Maya', 5],
  ['Dev', 5],
  ['Jordan', 5],
  ['Zoe', 4],
  ['Ethan', 4],
  ['Priya', 4],
  ['Marcus', 3],
  ['Lena', 3],
  ['Sam', 3],
  ['Aanya', 2],
  ['Noah', 2],
  ['Ruby', 1],
]);

const UNRATED_11 = makePlayers([
  ['A', null],
  ['B', null],
  ['C', null],
  ['D', null],
  ['E', null],
  ['F', null],
  ['G', null],
  ['H', null],
  ['I', null],
  ['J', null],
  ['K', null],
]);

function allIds(teams: Team[]): string[] {
  return teams.flatMap((team) => team.playerIds).sort();
}

function rosterShape(teams: Team[]): string[] {
  return teams.map((team) => `${team.slot}:${team.playerIds.slice().sort().join(',')}`);
}

function rating(players: Player[], id: string): number {
  return players.find((player) => player.id === id)?.skill ?? 3;
}

function teamAverage(team: Team, players: Player[]): number {
  return team.playerIds.reduce((sum, id) => sum + rating(players, id), 0) / team.playerIds.length;
}

describe('generateTeams', () => {
  it('needs at least one player per team', () => {
    expect(() => generateTeams({ players: RATED_12.slice(0, 1), teamCount: 2 })).toThrow(
      /at least 2 players/,
    );
    expect(() => generateTeams({ players: RATED_12, teamCount: 7 })).toThrow(/2 and 6 teams/);
  });

  it('shuffles into equal-size teams when nobody is rated', () => {
    const rng = seededRng(11);
    const { teams, mode, balanceSpread } = generateTeams({
      players: UNRATED_11,
      teamCount: 3,
      rng,
    });
    expect(mode).toBe('shuffle');
    expect(balanceSpread).toBeNull();
    expect(teams.map((team) => team.playerIds.length).sort()).toEqual([3, 4, 4]);
    expect(allIds(teams)).toEqual(UNRATED_11.map((player) => player.id).sort());
    for (const team of teams) {
      expect(team.locked).toBe(false);
      expect(team.captainId).not.toBeNull();
      expect(team.playerIds).toContain(team.captainId);
    }
  });

  it('balances teams by skill and seeds chosen captains in order', () => {
    const rng = seededRng(7);
    const { teams, mode, balanceSpread } = generateTeams({
      players: RATED_12,
      teamCount: 3,
      captainIds: ['p3', 'p9', 'p11'],
      rng,
    });
    expect(mode).toBe('skill');
    expect(teams.map((team) => team.playerIds.length)).toEqual([4, 4, 4]);
    expect(teams.map((team) => team.captainId)).toEqual(['p3', 'p9', 'p11']);
    expect(teams[0].playerIds).toContain('p3');
    expect(teams[1].playerIds).toContain('p9');
    expect(teams[2].playerIds).toContain('p11');
    expect(allIds(teams)).toEqual(RATED_12.map((player) => player.id).sort());

    const averages = teams.map((team) => teamAverage(team, RATED_12));
    const actualSpread = Math.max(...averages) - Math.min(...averages);
    expect(actualSpread).toBeLessThanOrEqual(0.5);
    expect(balanceSpread).toBeCloseTo(actualSpread, 6);
    expect(computeBalanceSpread(teams, RATED_12)).toBeCloseTo(actualSpread, 6);
  });

  it('auto-picks captains for teams without a chosen captain', () => {
    const { teams, mode } = generateTeams({
      players: RATED_12,
      teamCount: 4,
      captainIds: ['p1', 'p2'],
      rng: seededRng(3),
    });
    expect(mode).toBe('skill');
    expect(teams[0].captainId).toBe('p1');
    expect(teams[1].captainId).toBe('p2');
    expect(teams[2].captainId).not.toBeNull();
    expect(teams[3].captainId).not.toBeNull();
    expect(new Set(teams.map((team) => team.captainId)).size).toBe(4);
    expect(teams.map((team) => team.playerIds.length)).toEqual([3, 3, 3, 3]);
  });

  it('counts unrated players as the rated-group average', () => {
    const mixed = makePlayers([
      ['Rated 5', 5],
      ['Rated 3', 3],
      ['Rated 1', 1],
      ['Rated 4', 4],
      ['Unrated A', null],
      ['Unrated B', null],
      ['Unrated C', null],
      ['Unrated D', null],
    ]);
    const { teams, mode, balanceSpread } = generateTeams({
      players: mixed,
      teamCount: 2,
      rng: seededRng(21),
    });
    expect(mode).toBe('skill');
    expect(teams.every((team) => team.playerIds.length === 4)).toBe(true);
    // Every team average should be near the overall 3.0 with fallback 3.25.
    expect(balanceSpread).not.toBeNull();
    expect(balanceSpread!).toBeLessThanOrEqual(0.5);
  });

  it('keeps every team when all teams are locked', () => {
    const first = generateTeams({ players: RATED_12, teamCount: 3, rng: seededRng(4) });
    const locked = first.teams.map((team) => ({ ...team, locked: true }));
    const second = generateTeams({
      players: RATED_12,
      teamCount: 3,
      lockedTeams: locked,
      previousTeams: locked,
      rng: seededRng(5),
    });
    expect(rosterShape(second.teams)).toEqual(rosterShape(locked));
    expect(second.mode).toBe('skill');
  });
});

describe('lock and redraw', () => {
  it('keeps a locked team and redrafts the rest with every player used once', () => {
    const first = generateTeams({
      players: UNRATED_11,
      teamCount: 3,
      rng: seededRng(30),
    });
    const lockedTeam = { ...first.teams[1], locked: true };
    const second = generateTeams({
      players: UNRATED_11,
      teamCount: 3,
      lockedTeams: [lockedTeam],
      previousTeams: first.teams,
      rng: seededRng(31),
    });

    const newLocked = second.teams.find((team) => team.slot === 2)!;
    expect(newLocked.locked).toBe(true);
    expect(newLocked.playerIds).toEqual(lockedTeam.playerIds);
    expect(newLocked.captainId).toBe(lockedTeam.captainId);
    expect(second.teams.filter((team) => !team.locked).map((team) => team.playerIds.length).sort()).toEqual([
      3, 4,
    ]);
    expect(allIds(second.teams)).toEqual(UNRATED_11.map((player) => player.id).sort());
    expect(rosterShape(second.teams)).not.toEqual(rosterShape(first.teams));
  });

  it('keeps an unlocked team captain and balances the remaining pool by skill', () => {
    const first = generateTeams({
      players: RATED_12,
      teamCount: 3,
      captainIds: ['p1', 'p2', 'p3'],
      rng: seededRng(40),
    });
    const locked = { ...first.teams[0], locked: true };
    const unlockedCaptain = first.teams[1].captainId!;
    const second = generateTeams({
      players: RATED_12,
      teamCount: 3,
      captainIds: ['p1', 'p2', 'p3'],
      lockedTeams: [locked],
      previousTeams: first.teams,
      rng: seededRng(41),
    });
    expect(second.teams[0].playerIds).toEqual(locked.playerIds);
    expect(second.teams[0].locked).toBe(true);
    expect(second.teams[1].captainId).toBe(unlockedCaptain);
    expect(second.teams[2].captainId).toBe('p3');
    expect(second.teams[1].playerIds).not.toContain(locked.captainId);
    expect(allIds(second.teams)).toEqual(RATED_12.map((player) => player.id).sort());
    for (const team of second.teams.filter((entry) => !entry.locked)) {
      expect(team.playerIds.length).toBe(4);
    }
  });

  it('gives a fresh roster on a normal reshuffle', () => {
    const previous = generateTeams({ players: UNRATED_11, teamCount: 2, rng: seededRng(50) });
    const next = generateTeams({
      players: UNRATED_11,
      teamCount: 2,
      previousTeams: previous.teams,
      rng: seededRng(51),
    });
    expect(rosterShape(next.teams)).not.toEqual(rosterShape(previous.teams));
    expect(allIds(next.teams)).toEqual(UNRATED_11.map((player) => player.id).sort());
  });
});

describe('team helpers', () => {
  it('orders the captain first and higher ratings next', () => {
    const team: Team = {
      id: 'team-1',
      slot: 1,
      playerIds: ['p1', 'p7', 'p4', 'p10'],
      captainId: 'p7',
      locked: false,
    };
    const byId = new Map(RATED_12.map((player) => [player.id, player]));
    expect(orderTeamRoster(team, byId).map((player) => player.name)).toEqual([
      'Marcus',
      'Maya',
      'Zoe',
      'Aanya',
    ]);
    const stats = teamStats(team, byId);
    expect(stats.count).toBe(4);
    expect(stats.ratedCount).toBe(4);
    expect(stats.avgSkill).toBeCloseTo((3 + 5 + 4 + 2) / 4, 6);
  });

  it('pads jersey numbers', () => {
    expect(pad2(1)).toBe('01');
    expect(pad2(12)).toBe('12');
  });
});

describe('buildDraftPicks', () => {
  it('snakes through teams and never picks a captain', () => {
    const teams: Team[] = [
      { id: 'team-1', slot: 1, playerIds: ['p1', 'p2', 'p3'], captainId: 'p1', locked: false },
      { id: 'team-2', slot: 2, playerIds: ['p4', 'p5', 'p6'], captainId: 'p4', locked: false },
      { id: 'team-3', slot: 3, playerIds: ['p7', 'p8', 'p9'], captainId: 'p7', locked: false },
    ];
    const picks = buildDraftPicks(teams, RATED_12);
    expect(picks.map((pick) => pick.teamSlot)).toEqual([1, 2, 3, 3, 2, 1]);
    expect(picks.map((pick) => pick.round)).toEqual([1, 1, 1, 2, 2, 2]);
    expect(picks.map((pick) => pick.roundPick)).toEqual([1, 2, 3, 1, 2, 3]);
    expect(picks.map((pick) => pick.pickNumber)).toEqual([1, 2, 3, 4, 5, 6]);
    const picked = picks.map((pick) => pick.playerId);
    expect(new Set(picked).size).toBe(6);
    expect(picked).not.toContain('p1');
    expect(picked).not.toContain('p4');
    expect(picked).not.toContain('p7');
    // Team 1 has ratings 5,5,5 in its squad; captain p1 is excluded, so p2 and p3 lead off.
    expect(picks[0].playerId).toBe('p2');
    expect(picks[1].playerId).toBe('p5');
  });

  it('skips a team that has no pick left in the round', () => {
    const teams: Team[] = [
      { id: 'team-1', slot: 1, playerIds: ['p1', 'p2', 'p3', 'p4'], captainId: 'p1', locked: false },
      { id: 'team-2', slot: 2, playerIds: ['p5', 'p6', 'p7'], captainId: 'p5', locked: false },
      { id: 'team-3', slot: 3, playerIds: ['p8', 'p9', 'p10'], captainId: 'p8', locked: false },
    ];
    const picks = buildDraftPicks(teams, RATED_12);
    expect(picks).toHaveLength(7);
    expect(picks.map((pick) => pick.teamSlot)).toEqual([1, 2, 3, 3, 2, 1, 1]);
    expect(picks.at(-1)?.round).toBe(3);
    expect(picks.at(-1)?.roundPick).toBe(1);
    expect(new Set(picks.map((pick) => pick.playerId)).size).toBe(7);
  });

  it('does not list captains as picks', () => {
    const teams: Team[] = [
      { id: 'team-1', slot: 1, playerIds: ['p1'], captainId: 'p1', locked: false },
      { id: 'team-2', slot: 2, playerIds: ['p2'], captainId: 'p2', locked: false },
    ];
    expect(buildDraftPicks(teams, RATED_12)).toEqual([]);
  });
});

describe('formatDrawText', () => {
  it('writes the draw as readable plain text', () => {
    const generated = generateTeams({
      players: RATED_12,
      teamCount: 3,
      captainIds: ['p1', 'p2', 'p3'],
      rng: seededRng(70),
    });
    const result = makeDrawResult(generated, 3);
    const byId = new Map(RATED_12.map((player) => [player.id, player]));
    const text = formatDrawText(result, byId);
    expect(text).toContain('CAPTAIN - TEAM DRAW');
    expect(text).toContain('12 players / 3 teams / Balanced by skill');
    expect(text).toContain('TEAM 01 | Captain: Maya');
    expect(text).toContain('TEAM 02 | Captain: Dev');
    expect(text).toContain('TEAM 03 | Captain: Jordan');
    expect(text).toContain('#01 Maya (C) 5/5');
    expect(text).not.toContain('undefined');
    expect(text).not.toContain('NaN');
  });

  it('marks a shuffle and leaves out a spread', () => {
    const generated = generateTeams({ players: UNRATED_11, teamCount: 3, rng: seededRng(71) });
    const result = makeDrawResult(generated, 3);
    const byId = new Map(UNRATED_11.map((player) => [player.id, player]));
    const text = formatDrawText(result, byId);
    expect(text).toContain('Random shuffle');
    expect(text).not.toContain('Spread');
    expect(text).not.toContain('/5');
    expect(text).toContain('Avg skill: n/a');
  });
});
