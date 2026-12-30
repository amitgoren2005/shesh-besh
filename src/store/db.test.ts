import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { openDB } from 'idb';

describe('database upgrade', () => {
  it('keeps existing games when upgrading from version 1 and adds opponents', async () => {
    // A database as created by the first release (version 1, games only).
    const v1 = await openDB('shesh-besh', 1, {
      upgrade(d) { d.createObjectStore('games', { keyPath: 'id' }).createIndex('updatedAt', 'updatedAt'); },
    });
    await v1.put('games', { id: 'old', name: 'משחק ישן', updatedAt: 1, status: 'finished', level: 4, turns: [], result: { winner: 'w', kind: 'single', points: 1 } });
    v1.close();

    const db = await import('./db');
    const games = await db.listGames();
    expect(games.map(g => g.id)).toEqual(['old']);
    expect(games[0].mode).toBeUndefined(); // treated as a game against the computer

    const a = await db.getOrCreateOpponent('  דני  ');
    const b = await db.getOrCreateOpponent('דני');
    expect(b.id).toBe(a.id); // no duplicates for extra spaces
    await expect(db.renameOpponent(a.id, '')).rejects.toThrow();
    const c = await db.getOrCreateOpponent('אבא');
    await expect(db.renameOpponent(c.id, 'דני')).rejects.toThrow('taken');

    await db.saveGame({ ...games[0], id: 'pvp1', mode: 'pvp', opponentId: a.id });
    expect(await db.deleteOpponent(a.id)).toBe(1);
    expect((await db.listGames()).map(g => g.id)).toEqual(['old']);
    expect((await db.listOpponents()).map(o => o.name)).toEqual(['אבא']);
  });
});
