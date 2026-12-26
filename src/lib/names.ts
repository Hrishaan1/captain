import type { Player, Skill } from '../types';

export const MAX_NAME_LENGTH = 28;
export const MAX_PLAYERS = 200;
export const MAX_ROSTERS = 50;
export const MAX_ROSTER_NAME_LENGTH = 40;

let fallbackSequence = 0;

/** Create a unique id. Uses crypto.randomUUID when the browser provides it. */
export function createId(prefix = 'id'): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `${prefix}_${cryptoObj.randomUUID()}`;
  }
  fallbackSequence += 1;
  return `${prefix}_${Date.now().toString(36)}_${fallbackSequence.toString(36)}`;
}

/** Trim a name, collapse runs of spaces, and cap the length. */
export function cleanName(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH)
    .trim();
}

/**
 * Turn typed or pasted text into a list of names.
 * Supports one name per line, commas, semicolons, and tabs.
 */
export function parseNames(input: string): string[] {
  return String(input ?? '')
    .split(/[\n\r,;]+|\t+/)
    .map(cleanName)
    .filter(Boolean);
}

const SAMPLE_SQUAD: Array<[string, Skill | null]> = [
  ['Maya', 5],
  ['Dev', 4],
  ['Jordan', 4],
  ['Zoe', 3],
  ['Ethan', 5],
  ['Priya', 3],
  ['Marcus', 2],
  ['Lena', 4],
  ['Sam', 2],
  ['Aanya', 3],
  ['Noah', 1],
  ['Ruby', 4],
];

export function makeSamplePlayers(): Player[] {
  const now = Date.now();
  return SAMPLE_SQUAD.map(([name, skill], index) => ({
    id: createId('p'),
    name,
    skill,
    addedAt: now + index,
  }));
}

export function makePlayer(rawName: string, skill: Skill | null = null): Player {
  return {
    id: createId('p'),
    name: cleanName(rawName),
    skill,
    addedAt: Date.now(),
  };
}
