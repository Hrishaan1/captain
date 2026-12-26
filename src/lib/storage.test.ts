import { describe, expect, it } from 'vitest';
import { freshState, sanitizePlayers, sanitizeState } from './storage';
import { generateTeams, makeDrawResult } from './teams';
import type { Player } from '../types';

const PLAYERS: Player[] = [
  { id: 'p1', name: 'Maya', skill: 5, addedAt: 1 },
  { id: 'p2', name: 'Dev', skill: 4, addedAt: 2 },
  { id: 'p3', name: 'Jordan', skill: 3, addedAt: 3 },
  { id: 'p4', name: 'Zoe', skill: 2, addedAt: 4 },
  { id: 'p5', name: 'Ethan', skill: 5, addedAt: 5 },
  { id: 'p6', name: 'Priya', skill: 1, addedAt: 6 },
];

describe('saved state', () => {
  it('starts with sound off and no players', () => {
    const state = freshState();
    expect(state.soundOn).toBe(false);
    expect(state.players).toEqual([]);
    expect(state.teamCount).toBe(2);
  });

  it('cleans players and drops junk', () => {
    const players = sanitizePlayers([
      { name: '  Maya   J ', skill: 5 },
      { name: '', skill: 4 },
      'not a player',
      { id: 'x', name: 'Dev', skill: 9 },
      { id: 'x', name: 'Jordan', skill: '3' },
    ]);
    expect(players).toHaveLength(3);
    expect(players[0].name).toBe('Maya J');
    expect(players[1].skill).toBeNull();
    expect(players[2].skill).toBe(3);
    expect(new Set(players.map((player) => player.id)).size).toBe(3);
  });

  it('keeps a valid result, draft progress, and sound preference', () => {
    const generated = generateTeams({ players: PLAYERS, teamCount: 2 });
    const result = makeDrawResult(generated, 2);
    const state = sanitizeState({
      players: PLAYERS,
      teamCount: 2,
      captainIds: ['p1'],
      roster: [],
      rosters: [
        { name: 'FTC 28874', players: PLAYERS, teamCount: 3, savedAt: 123 },
      ],
      result,
      draft: { resultId: result.id, pickIndex: 2, completed: false, startedAt: 55 },
      soundOn: true,
    });
    expect(state.result?.teams).toHaveLength(2);
    expect(state.draft?.pickIndex).toBe(2);
    expect(state.soundOn).toBe(true);
    expect(state.captainIds).toEqual(['p1']);
    expect(state.rosters[0].name).toBe('FTC 28874');
    expect(state.rosters[0].teamCount).toBe(3);
  });

  it('drops a result that no longer matches the player list', () => {
    const generated = generateTeams({ players: PLAYERS, teamCount: 2 });
    const result = makeDrawResult(generated, 2);
    const state = sanitizeState({
      players: [...PLAYERS, { id: 'p7', name: 'New Player', skill: 3 }],
      teamCount: 2,
      result,
      draft: { resultId: result.id, pickIndex: 1, completed: false, startedAt: 55 },
    });
    expect(state.result).toBeNull();
    expect(state.draft).toBeNull();
  });

  it('clamps team count and captain choices to valid values', () => {
    const state = sanitizeState({
      players: PLAYERS,
      teamCount: 99,
      captainIds: ['p1', 'p1', 'nope', 'p2', 'p3', 'p4', 'p5', 'p6'],
    });
    expect(state.teamCount).toBe(6);
    expect(state.captainIds).toHaveLength(6);
    expect(new Set(state.captainIds).size).toBe(6);
    expect(sanitizeState({ teamCount: 1 }).teamCount).toBe(2);
    expect(sanitizeState(null)).toEqual(freshState());
  });
});
