import { describe, expect, it } from 'vitest';
import { cleanName, makeSamplePlayers, parseNames } from './names';

describe('name helpers', () => {
  it('cleans extra spaces and caps length', () => {
    expect(cleanName('  Mary   Jane  ')).toBe('Mary Jane');
    expect(cleanName('x'.repeat(60))).toHaveLength(28);
    expect(cleanName('   ')).toBe('');
  });

  it('parses names from lines, commas, semicolons, and tabs', () => {
    expect(parseNames('Maya\nDev, Jordan; Zoe\tSam\r\n\r\n  Priya  ')).toEqual([
      'Maya',
      'Dev',
      'Jordan',
      'Zoe',
      'Sam',
      'Priya',
    ]);
  });

  it('ignores empty entries', () => {
    expect(parseNames(' , ,\n\nMaya,, ')).toEqual(['Maya']);
    expect(parseNames('')).toEqual([]);
  });

  it('makes a rated sample squad', () => {
    const squad = makeSamplePlayers();
    expect(squad.length).toBeGreaterThanOrEqual(8);
    expect(squad.every((player) => player.skill != null)).toBe(true);
    expect(new Set(squad.map((player) => player.id)).size).toBe(squad.length);
  });
});
