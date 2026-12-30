import { LEVEL_NAMES, type Level } from '../engine/types';
import { gameMode, type GameRecord, type Opponent } from './types';

export interface OpponentRow {
  key: string;
  kind: 'human' | 'bot';
  /** Human opponents only. */
  opponentId?: string;
  name: string;
  level?: Level;
  games: number;
  wins: number;
  losses: number;
  /** Points won minus points lost (single 1, Mars 2, Turkish mars 3). */
  points: number;
  marsWon: number; marsLost: number;
  turkishWon: number; turkishLost: number;
  lastPlayed: number;
}

/** Results per opponent: one row per human opponent and one per bot level played. Finished games only. */
export function opponentStats(games: GameRecord[], opponents: Opponent[]): OpponentRow[] {
  const rows = new Map<string, OpponentRow>();
  const names = new Map(opponents.map(o => [o.id, o.name]));
  // Opponents with no finished game yet still get a row, so they can be renamed or deleted.
  for (const o of opponents) rows.set('h:' + o.id, blank('h:' + o.id, 'human', o.name, o.id));
  for (const g of games) {
    if (g.status !== 'finished' || !g.result) continue;
    const pvp = gameMode(g) === 'pvp';
    if (pvp && !g.opponentId) continue;
    const key = pvp ? 'h:' + g.opponentId : 'b:' + g.level;
    let r = rows.get(key);
    if (!r) {
      r = pvp ? blank(key, 'human', names.get(g.opponentId!) ?? 'יריב', g.opponentId)
        : { ...blank(key, 'bot', `המחשב · ${LEVEL_NAMES[g.level]}`), level: g.level };
      rows.set(key, r);
    }
    const won = g.result.winner === 'w';
    r.games++;
    if (won) r.wins++; else r.losses++;
    r.points += won ? g.result.points : -g.result.points;
    if (g.result.kind === 'mars') { if (won) r.marsWon++; else r.marsLost++; }
    if (g.result.kind === 'turkish') { if (won) r.turkishWon++; else r.turkishLost++; }
    r.lastPlayed = Math.max(r.lastPlayed, g.updatedAt);
  }
  const humans = [...rows.values()].filter(r => r.kind === 'human').sort((a, b) => b.lastPlayed - a.lastPlayed || a.name.localeCompare(b.name));
  const bots = [...rows.values()].filter(r => r.kind === 'bot').sort((a, b) => (b.level ?? 0) - (a.level ?? 0));
  return [...humans, ...bots];
}

function blank(key: string, kind: 'human' | 'bot', name: string, opponentId?: string): OpponentRow {
  return { key, kind, opponentId, name, games: 0, wins: 0, losses: 0, points: 0, marsWon: 0, marsLost: 0, turkishWon: 0, turkishLost: 0, lastPlayed: 0 };
}
