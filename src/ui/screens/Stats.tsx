import { useEffect, useState } from 'react';
import { IconArrowRight, IconDots, IconPencil, IconTrash } from '@tabler/icons-react';
import { LEVEL_NAMES, type Level } from '../../engine/types';
import { deleteOpponent, listGames, listOpponents, renameOpponent } from '../../store/db';
import { opponentStats, type OpponentRow } from '../../store/opponentStats';
import { gameMode, type GameRecord, type Opponent } from '../../store/types';
import { ratingLabel } from '../../training/analysis';
import type { Nav } from '../App';

export function Stats({ nav }: { nav: Nav }) {
  const [games, setGames] = useState<GameRecord[] | null>(null);
  const [tab, setTab] = useState<'mine' | 'opp'>('mine');
  useEffect(() => { listGames().then(setGames).catch(() => setGames([])); }, []);
  // "My performance" covers games against the computer only.
  const fin = (games ?? []).filter(g => g.status === 'finished' && g.result && gameMode(g) === 'bot');
  const wins = fin.filter(g => g.result!.winner === 'w');
  const points = fin.reduce((s, g) => s + (g.result!.winner === 'w' ? g.result!.points : -g.result!.points), 0);
  const rated = fin.filter(g => g.rating != null).slice().reverse();
  const avg = rated.length ? rated.reduce((s, g) => s + g.rating!, 0) / rated.length : null;
  const sev = { inaccuracy: 0, mistake: 0, blunder: 0 };
  let luckSum = 0, luckN = 0;
  for (const g of fin) for (const t of g.turns) {
    if (t.side === 'w' && t.analysis && t.analysis.severity !== 'none') sev[t.analysis.severity]++;
    if (t.luck != null) { luckSum += t.side === 'w' ? t.luck : -t.luck; luckN++; }
  }
  const perGame = fin.length ? (sev.inaccuracy + sev.mistake + sev.blunder) / fin.length : 0;

  return (
    <div className="screen page">
      <div className="topbar">
        <button className="u ibtn" aria-label="חזרה" onClick={() => nav.go({ name: 'home' })}><IconArrowRight size={18} /></button>
        <h1>סטטיסטיקה</h1>
        <span className="muted" style={{ fontSize: 12, marginInlineStart: 'auto' }}>משחקים שהופסקו לא נספרים</span>
        <div className="seg" style={{ width: 250, display: 'flex' }}>
          <button className={tab === 'mine' ? 'on' : ''} style={{ flex: 1, textAlign: 'center' }} onClick={() => setTab('mine')}>הביצועים שלי</button>
          <button className={tab === 'opp' ? 'on' : ''} style={{ flex: 1, textAlign: 'center' }} onClick={() => setTab('opp')}>מול יריבים</button>
        </div>
      </div>
      {tab === 'opp' ? <OpponentsTab games={games ?? []} reload={() => listGames().then(setGames)} /> : !fin.length ? <div className="card muted" style={{ padding: 24, textAlign: 'center' }}>כאן יופיעו הנתונים שלך אחרי המשחק הראשון שיסתיים.</div> : <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
          <div className="metric"><small>משחקים</small><b>{fin.length}</b></div>
          <div className="metric"><small>אחוז ניצחונות</small><b>{Math.round(wins.length / fin.length * 100)}%</b></div>
          <div className="metric"><small>מאזן נקודות</small><b dir="ltr">{points > 0 ? '+' : ''}{points}</b></div>
          <div className="metric"><small>דירוג ממוצע</small><b>{avg != null ? avg.toFixed(1) : '—'}</b>{avg != null && <small>{ratingLabel(avg)}</small>}</div>
          <div className="metric"><small>מזל ממוצע לתור</small><b dir="ltr">{luckN ? (luckSum / luckN >= 0 ? '+' : '') + (luckSum / luckN).toFixed(3) : '—'}</b></div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 8, flex: 1, minHeight: 0 }}>
          <div className="card" style={{ padding: '8px 12px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>דירוג ביצועים לאורך זמן <span className="muted" style={{ fontWeight: 400, fontSize: 11 }}>(נמוך = טוב יותר)</span></div>
            <RatingChart values={rated.slice(-30).map(g => g.rating!)} />
          </div>
          <div className="card" style={{ padding: '8px 12px', fontSize: 13 }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>טעויות (סה"כ · {perGame.toFixed(1)} למשחק)</div>
            <Bar label="אי-דיוק" n={sev.inaccuracy} max={Math.max(1, sev.inaccuracy, sev.mistake, sev.blunder)} color="#ffd34e" />
            <Bar label="טעות" n={sev.mistake} max={Math.max(1, sev.inaccuracy, sev.mistake, sev.blunder)} color="#ffb648" />
            <Bar label="טעות חמורה" n={sev.blunder} max={Math.max(1, sev.inaccuracy, sev.mistake, sev.blunder)} color="#ff7a6b" />
            <div style={{ fontWeight: 700, margin: '10px 0 4px' }}>לפי רמת המחשב</div>
            {([0, 1, 2, 3, 4] as Level[]).map(l => {
              const gl = fin.filter(g => g.level === l); if (!gl.length) return null;
              const w = gl.filter(g => g.result!.winner === 'w').length;
              return <div key={l} style={{ display: 'flex', fontSize: 12.5, padding: '1px 0' }}><span style={{ width: 90 }}>{LEVEL_NAMES[l]}</span><span className="muted">{w}–{gl.length - w} ({Math.round(w / gl.length * 100)}%)</span></div>;
            })}
          </div>
        </div>
      </>}
    </div>
  );
}

function Bar({ label, n, max, color }: { label: string; n: number; max: number; color: string }) {
  return <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '2px 0' }}>
    <span style={{ width: 74, fontSize: 12.5 }}>{label}</span>
    <span style={{ flex: 1, height: 10, borderRadius: 5, background: 'rgba(127,127,127,.18)', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${n / max * 100}%`, background: color, borderRadius: 5 }} /></span>
    <span style={{ width: 26, textAlign: 'left', fontSize: 12.5 }}>{n}</span>
  </div>;
}

function RatingChart({ values }: { values: number[] }) {
  if (values.length < 2) return <div className="muted" style={{ fontSize: 12, margin: 'auto' }}>צריך לפחות שני משחקים מדורגים כדי להציג גרף.</div>;
  const W = 420, H = 190, P = 24, max = Math.max(10, ...values) * 1.1;
  const x = (i: number) => P + (W - 2 * P) * (i / (values.length - 1));
  const y = (v: number) => H - P - (H - 2 * P) * (v / max);
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  const grid = [0, 5, 10, 20, 30].filter(g => g < max);
  return <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', flex: 1, direction: 'ltr' }}>
    {grid.map(g => <g key={g}><line x1={P} x2={W - P} y1={y(g)} y2={y(g)} stroke="currentColor" strokeOpacity={.12} /><text x={P - 4} y={y(g) + 3} fontSize={9} textAnchor="end" fill="currentColor" opacity={.6}>{g}</text></g>)}
    <path d={path} fill="none" stroke="var(--acc)" strokeWidth={2.2} strokeLinejoin="round" />
    {values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={3} fill="var(--acc)" />)}
  </svg>;
}

function OpponentsTab({ games, reload }: { games: GameRecord[]; reload: () => void }) {
  const [opps, setOpps] = useState<Opponent[]>([]);
  const [menu, setMenu] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<OpponentRow | null>(null);
  const [deleting, setDeleting] = useState<OpponentRow | null>(null);
  const [newName, setNewName] = useState('');
  const [err, setErr] = useState('');
  const load = () => listOpponents().then(setOpps).catch(() => setOpps([]));
  useEffect(() => { void load(); }, []);
  const rows = opponentStats(games, opps);
  const date = (t: number) => t ? new Date(t).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' }) : '—';
  const signed = (n: number) => <span dir="ltr" style={{ color: n > 0 ? '#8fe0b0' : n < 0 ? '#ffb3a8' : undefined }}>{n > 0 ? '+' : ''}{n}</span>;

  const saveRename = async () => {
    try { await renameOpponent(renaming!.opponentId!, newName); setRenaming(null); await load(); }
    catch (e) { setErr(String(e).includes('taken') ? 'כבר יש יריב בשם הזה' : 'הקלד שם'); }
  };
  const doDelete = async () => { await deleteOpponent(deleting!.opponentId!); setDeleting(null); await load(); reload(); };

  if (!rows.length) return <div className="card muted" style={{ padding: 24, textAlign: 'center' }}>כאן יופיעו התוצאות שלך מול כל יריב, אחרי המשחק הראשון שיסתיים.</div>;
  const th = { fontWeight: 500, color: 'var(--muted)', fontSize: 11.5, textAlign: 'right' as const, padding: '5px 7px', borderBottom: '1px solid var(--cardB)' };
  const td = { padding: '6px 7px', borderBottom: '1px solid var(--cardB)', fontSize: 13 };
  return (
    <div className="card scroll" style={{ flex: 1, padding: '2px 4px', position: 'relative' }} onPointerDown={e => { if (!(e.target as HTMLElement).closest('[data-menu]')) setMenu(null); }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr>
          <th style={th}>יריב</th><th style={th}>משחקים</th><th style={th}>ניצחונות</th><th style={th}>הפסדים</th><th style={th}>אחוז ניצחון</th>
          <th style={th}>מאזן נקודות</th><th style={th}>מארס (שלי / שלו)</th><th style={th}>מארס טורקי</th><th style={th}>משחק אחרון</th><th style={th} />
        </tr></thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.key}>
              <td style={td}>{r.kind === 'human' ? <b>{r.name}</b> : <>המחשב <span className="tag">{LEVEL_NAMES[r.level!]}</span></>}</td>
              <td style={td}>{r.games}</td><td style={td}>{r.wins}</td><td style={td}>{r.losses}</td>
              <td style={td}>{r.games ? `${Math.round(r.wins / r.games * 100)}%` : '—'}</td>
              <td style={td}>{signed(r.points)}</td>
              <td style={td}>{r.marsWon} / {r.marsLost}</td>
              <td style={td}>{r.turkishWon} / {r.turkishLost}</td>
              <td style={td}>{date(r.lastPlayed)}</td>
              <td style={{ ...td, position: 'relative', width: 30 }} data-menu>
                {r.kind === 'human' && <button className="u muted" aria-label={`אפשרויות עבור ${r.name}`} onClick={() => setMenu(menu === r.key ? null : r.key)}><IconDots size={18} /></button>}
                {menu === r.key && (
                  <div className="card" style={{ position: 'absolute', left: 4, top: 26, width: 150, padding: 4, zIndex: 5, boxShadow: '0 6px 18px rgba(0,0,0,.35)' }}>
                    <button className="u mi" style={{ fontSize: 13.5 }} onClick={() => { setMenu(null); setNewName(r.name); setErr(''); setRenaming(r); }}><IconPencil size={16} />שינוי שם</button>
                    <button className="u mi" style={{ fontSize: 13.5, color: '#ffb3a8' }} onClick={() => { setMenu(null); setDeleting(r); }}><IconTrash size={16} />מחיקת יריב</button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {renaming && (
        <div className="overlay" style={{ position: 'fixed' }}>
          <div className="dialog" style={{ width: 400 }}>
            <h2>שינוי שם היריב</h2>
            <input className="field" autoFocus value={newName} maxLength={30} onChange={e => { setNewName(e.target.value); setErr(''); }} onKeyDown={e => { if (e.key === 'Enter') void saveRename(); }} />
            {err && <div style={{ color: '#ff9a8a', fontSize: 13, marginTop: 4 }}>{err}</div>}
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button className="u btn primary" onClick={() => void saveRename()}>שמור</button>
              <button className="u btn" onClick={() => setRenaming(null)}>ביטול</button>
            </div>
          </div>
        </div>
      )}
      {deleting && (
        <div className="overlay" style={{ position: 'fixed' }}>
          <div className="dialog" style={{ width: 410 }}>
            <h2>למחוק את {deleting.name}?</h2>
            <div className="muted" style={{ fontSize: 14, marginBottom: 12 }}>היריב וכל {games.filter(g => g.opponentId === deleting.opponentId).length} המשחקים מולו יימחקו לצמיתות. אי אפשר לבטל את הפעולה.</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="u btn danger" onClick={() => void doDelete()}>מחק</button>
              <button className="u btn" onClick={() => setDeleting(null)}>ביטול</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
