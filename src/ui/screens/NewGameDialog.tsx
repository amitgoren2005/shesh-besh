import { useEffect, useState } from 'react';
import { IconPlus } from '@tabler/icons-react';
import { LEVEL_NAMES, type Level } from '../../engine/types';
import { listOpponents, normalizeName } from '../../store/db';
import { useSettings } from '../../store/settings';
import type { Opponent } from '../../store/types';
import { defaultGameName } from '../../game/controller';
import type { NewGameOptions } from '../App';

export function NewGameDialog({ onStart, onClose }: { onStart: (o: NewGameOptions) => void; onClose: () => void }) {
  const s = useSettings();
  const [mode, setMode] = useState<'bot' | 'pvp'>(s.lastMode);
  const [name, setName] = useState('');
  const [level, setLevel] = useState<Level>(s.lastLevel);
  const [training, setTraining] = useState(s.lastTraining);
  const [opponents, setOpponents] = useState<Opponent[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    listOpponents().then(list => { setOpponents(list); if (list.length) setPicked(list[0].name); }).catch(() => undefined);
  }, []);

  const start = () => {
    if (mode === 'bot') { onStart({ name: name.trim(), level, training }); return; }
    const opp = normalizeName(typed) || picked;
    if (!opp) { setError('בחר יריב או הקלד שם חדש'); return; }
    onStart({ name: name.trim(), level, training: false, opponentName: opp });
  };

  return (
    <div className="overlay" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dialog" style={{ width: 490 }}>
        <h2>משחק חדש</h2>
        <div className="seg" style={{ display: 'flex', marginTop: 4 }}>
          <button className={mode === 'bot' ? 'on' : ''} style={{ flex: 1, textAlign: 'center' }} onClick={() => setMode('bot')}>נגד המחשב</button>
          <button className={mode === 'pvp' ? 'on' : ''} style={{ flex: 1, textAlign: 'center' }} onClick={() => setMode('pvp')}>שני שחקנים</button>
        </div>

        {mode === 'bot' ? <>
          <div className="lbl">רמת המחשב</div>
          <div className="seg" style={{ display: 'flex' }}>
            {([0, 1, 2, 3, 4] as Level[]).map(l => (
              <button key={l} className={l === level ? 'on' : ''} style={{ flex: 1, textAlign: 'center' }} onClick={() => setLevel(l)}>{LEVEL_NAMES[l]}</button>
            ))}
          </div>
          <button className="u" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', margin: '12px 0 4px', fontSize: 14 }} onClick={() => setTraining(!training)}>
            <span>מצב אימון <span className="muted" style={{ fontSize: 12 }}>– הסבר על כל טעות</span></span>
            <span className={`toggle ${training ? 'on' : ''}`}><span /></span>
          </button>
        </> : <>
          <div className="lbl">היריב שלך</div>
          {opponents.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6, maxHeight: 64, overflowY: 'auto' }}>
              {opponents.map(o => (
                <button key={o.id} className={`u chip ${!typed.trim() && picked === o.name ? 'on' : ''}`} style={{ padding: '4px 12px', fontSize: 13.5 }}
                  onClick={() => { setPicked(o.name); setTyped(''); setError(''); }}>{o.name}</button>
              ))}
            </div>
          )}
          <div style={{ position: 'relative' }}>
            <IconPlus size={15} style={{ position: 'absolute', right: 10, top: 11, opacity: .6 }} />
            <input className="field" style={{ paddingRight: 30 }} value={typed} maxLength={30} placeholder="יריב חדש – הקלד שם"
              onChange={e => { setTyped(e.target.value); setError(''); }} />
          </div>
          {error && <div style={{ color: '#ff9a8a', fontSize: 13, marginTop: 4 }}>{error}</div>}
        </>}

        <div className="lbl">שם המשחק (לא חובה)</div>
        <input className="field" value={name} maxLength={60} placeholder={defaultGameName()} onChange={e => setName(e.target.value)} />
        {mode === 'pvp' && <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
          שימו את הטלפון שטוח על השולחן ביניכם: אתה בצד של כפתורי התפריט, {normalizeName(typed) || picked || 'היריב'} מהצד השני.
        </div>}
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="u btn primary" style={{ flex: 1 }} onClick={start}>התחל משחק</button>
          <button className="u btn" onClick={onClose}>ביטול</button>
        </div>
      </div>
    </div>
  );
}
