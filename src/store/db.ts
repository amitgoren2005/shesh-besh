import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { GameRecord, Opponent } from './types';

interface Schema extends DBSchema {
  games: { key: string; value: GameRecord; indexes: { updatedAt: number } };
  opponents: { key: string; value: Opponent };
}

let dbp: Promise<IDBPDatabase<Schema>> | null = null;
const db = () => (dbp ??= openDB<Schema>('shesh-besh', 2, {
  upgrade(d, oldVersion) {
    if (oldVersion < 1) {
      const s = d.createObjectStore('games', { keyPath: 'id' });
      s.createIndex('updatedAt', 'updatedAt');
    }
    if (oldVersion < 2) d.createObjectStore('opponents', { keyPath: 'id' });
  },
}));

export async function saveGame(g: GameRecord): Promise<void> {
  await (await db()).put('games', structuredClone(g));
}
export async function getGame(id: string): Promise<GameRecord | undefined> {
  return (await db()).get('games', id);
}
export async function listGames(): Promise<GameRecord[]> {
  const all = await (await db()).getAllFromIndex('games', 'updatedAt');
  return all.reverse();
}
export async function deleteGame(id: string): Promise<void> {
  await (await db()).delete('games', id);
}

/* ---------- opponents ---------- */

/** Trim and collapse whitespace so "דני " and "דני" are the same opponent. */
export const normalizeName = (n: string) => n.trim().replace(/\s+/g, ' ');
const sameName = (a: string, b: string) => normalizeName(a).toLocaleLowerCase() === normalizeName(b).toLocaleLowerCase();

/** Most recently played first. */
export async function listOpponents(): Promise<Opponent[]> {
  const all = await (await db()).getAll('opponents');
  return all.sort((a, b) => b.lastPlayedAt - a.lastPlayedAt);
}

export async function getOrCreateOpponent(name: string): Promise<Opponent> {
  const clean = normalizeName(name);
  const d = await db();
  const existing = (await d.getAll('opponents')).find(o => sameName(o.name, clean));
  const now = Date.now();
  const o: Opponent = existing ? { ...existing, lastPlayedAt: now }
    : { id: `o-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, name: clean, createdAt: now, lastPlayedAt: now };
  await d.put('opponents', o);
  return o;
}

/** Rename; fails with 'taken' if another opponent already has that name. */
export async function renameOpponent(id: string, name: string): Promise<void> {
  const clean = normalizeName(name);
  if (!clean) throw new Error('empty');
  const d = await db();
  const all = await d.getAll('opponents');
  if (all.some(o => o.id !== id && sameName(o.name, clean))) throw new Error('taken');
  const o = all.find(x => x.id === id);
  if (o) await d.put('opponents', { ...o, name: clean });
}

/** Deletes the opponent and every game played against them. */
export async function deleteOpponent(id: string): Promise<number> {
  const d = await db();
  const tx = d.transaction(['games', 'opponents'], 'readwrite');
  let n = 0;
  for (const g of await tx.objectStore('games').getAll()) {
    if (g.opponentId === id) { await tx.objectStore('games').delete(g.id); n++; }
  }
  await tx.objectStore('opponents').delete(id);
  await tx.done;
  return n;
}

/* ---------- backup ---------- */

export interface Backup { app: 'shesh-besh'; version: 1 | 2; exportedAt: number; games: GameRecord[]; opponents?: Opponent[]; settings: unknown }

export async function exportBackup(settings: unknown): Promise<Backup> {
  return { app: 'shesh-besh', version: 2, exportedAt: Date.now(), games: await listGames(), opponents: await listOpponents(), settings };
}

export async function importBackup(data: unknown): Promise<{ games: number; settings: unknown }> {
  const b = data as Backup;
  if (!b || b.app !== 'shesh-besh' || !Array.isArray(b.games)) throw new Error('bad-file');
  const d = await db();
  const tx = d.transaction(['games', 'opponents'], 'readwrite');
  for (const g of b.games) if (g && typeof g.id === 'string' && Array.isArray(g.turns)) await tx.objectStore('games').put(g);
  for (const o of b.opponents ?? []) if (o && typeof o.id === 'string' && typeof o.name === 'string') await tx.objectStore('opponents').put(o);
  await tx.done;
  return { games: b.games.length, settings: b.settings };
}
