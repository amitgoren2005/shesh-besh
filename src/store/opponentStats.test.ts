import { describe, expect, it } from 'vitest';
import { opponentStats } from './opponentStats';
import type { GameRecord, Opponent } from './types';

let n = 0;
const game = (p: Partial<GameRecord>): GameRecord => ({
  id: String(++n), name: 'g', createdAt: n, updatedAt: n, level: 4, training: false, status: 'finished',
  openingRolls: [], starter: 'w', turns: [], live: null, ...p,
});

describe('opponentStats', () => {
  const opps: Opponent[] = [
    { id: 'd', name: 'דני', createdAt: 1, lastPlayedAt: 1 },
    { id: 'a', name: 'אבא', createdAt: 1, lastPlayedAt: 1 },
  ];
  const games = [
    game({ mode: 'pvp', opponentId: 'd', result: { winner: 'w', kind: 'mars', points: 2 } }),
    game({ mode: 'pvp', opponentId: 'd', result: { winner: 'b', kind: 'single', points: 1 } }),
    game({ mode: 'pvp', opponentId: 'd', result: { winner: 'w', kind: 'turkish', points: 3 } }),
    game({ mode: 'pvp', opponentId: 'd', status: 'stopped' }),
    game({ level: 4, result: { winner: 'b', kind: 'mars', points: 2 } }),          // old record without mode = bot
    game({ mode: 'bot', level: 2, result: { winner: 'w', kind: 'single', points: 1 } }),
  ];
  const rows = opponentStats(games, opps);

  it('aggregates a human opponent and skips stopped games', () => {
    const d = rows.find(r => r.opponentId === 'd')!;
    expect(d).toMatchObject({ games: 3, wins: 2, losses: 1, points: 4, marsWon: 1, marsLost: 0, turkishWon: 1, turkishLost: 0 });
  });
  it('keeps opponents without finished games so they can be managed', () => {
    expect(rows.find(r => r.opponentId === 'a')).toMatchObject({ games: 0 });
  });
  it('one row per bot level, legacy games count as bot games', () => {
    const bots = rows.filter(r => r.kind === 'bot');
    expect(bots.map(b => b.level)).toEqual([4, 2]);
    expect(bots[0]).toMatchObject({ games: 1, losses: 1, points: -2, marsLost: 1 });
  });
  it('humans come first, most recently played first', () => {
    expect(rows[0].opponentId).toBe('d');
    expect(rows[rows.length - 1].kind).toBe('bot');
  });
});
