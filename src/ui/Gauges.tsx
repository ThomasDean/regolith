import { useState } from 'react';
import type { GameState } from '../engine/types';
import { MIN_TEMP } from '../engine/types';
import { maxOceans, maxOxy, maxTemp, MAX_VENUS } from '../engine/board';
import { fmtTemp } from './format';
import { Pic, Token } from './Art';
import { Dialog } from './Dialog';
import { Num } from './Fx';
import { TrIcon } from './Icons';
import { CardGlyph, OceanGlyph, OxyGlyph, TempGlyph, VenusGlyph } from './Symbols';
import { nextRewards, REWARD_SHORT, REWARD_TEXT, TRACK_NAME, trackRewards, type Reward, type RewardKind, type TrackId } from './trackRewards';

const LOOP = <svg className="reward-loop" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="6" /><path d="M9 6a3 3 0 1 1-1-2.2M8.4 2v2H6.5" /></svg>;
const UP = <svg className="reward-up" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="6" /><path d="M6 9V3.4M3.6 5.6 6 3.2l2.4 2.4" /></svg>;

/** A picture of what a bonus gives. Production wears the same turning loop as on the cards. */
export function RewardArt({ kind, size = 24 }: { kind: RewardKind; size?: number }) {
  const g = Math.round(size * 0.74);
  return (
    <span className={`reward-art reward-${kind}`} style={{ width: size, height: size }} aria-hidden="true">
      {kind === 'heatProd' && <><Token r="heat" size={size} />{LOOP}</>}
      {kind === 'plantProd' && <><Token r="plants" size={size} />{LOOP}</>}
      {kind === 'ocean' && (size >= 40 ? <Pic path="tiles/ocean-1" className="reward-tile" /> : <OceanGlyph size={g + 3} />)}
      {kind === 'temp' && <><TempGlyph size={g} />{UP}</>}
      {kind === 'card' && <CardGlyph size={g} />}
      {kind === 'tr' && <TrIcon size={g + 2} />}
    </span>
  );
}

/** The bonus plates along a track: gold when next, stamped once someone has taken them. */
function Rewards({ list, next }: { list: Reward[]; next?: Reward }) {
  return list.map((r) => (
    <span key={r.at} className={`tube-bonus ${r.got ? 'got' : ''} ${r.at === next?.at ? 'next' : ''}`} style={{ ['--p' as string]: r.p }} title={`${r.at}: ${REWARD_TEXT[r.kind]}${r.got ? ' (taken)' : ''}`}>
      <RewardArt kind={r.kind} />
    </span>
  ));
}

const steps = (n: number) => (n === 1 ? 'next step' : `${n} steps away`);

/** The three global parameters, drawn as instrument tubes beside the map (lengths follow the map). */
export function Gauges({ s }: { s: GameState }) {
  const [guide, setGuide] = useState(false);
  const mt = maxTemp(s), mo = maxOxy(s), mOc = maxOceans(s);
  const tf = (s.temperature - MIN_TEMP) / (mt - MIN_TEMP);
  const of = s.oxygen / mo;
  const tSteps = (mt - MIN_TEMP) / 2;
  const done = (f: number) => (f >= 1 ? 'full' : '');
  const all = trackRewards(s), next = nextRewards(s);
  const on = (t: TrackId) => ({ list: all.filter((r) => r.track === t), next: next.find((r) => r.track === t) });
  return (
    <div className="gauges-wrap">
      <div className="gauges" aria-label="Global parameters">
        <div className={`gauge ${done(tf)}`}>
          <div className="gauge-read">{s.temperature > 0 ? '+' : ''}<Num value={s.temperature} />°C</div>
          <div className="tube temp" role="meter" aria-valuemin={MIN_TEMP} aria-valuemax={mt} aria-valuenow={s.temperature} aria-label="Temperature" aria-valuetext={fmtTemp(s.temperature)} style={{ ['--f' as string]: tf }}>
            <div className="tube-fill" />
            {Array.from({ length: tSteps }, (_, i) => <span key={i} className="tube-tick" style={{ ['--p' as string]: (i + 1) / tSteps }} />)}
            <Rewards {...on('temp')} />
          </div>
          <div className="gauge-name">Temp</div>
        </div>
        <div className={`gauge ${done(of)}`}>
          <div className="gauge-read"><Num value={s.oxygen} />%</div>
          <div className="tube oxy" role="meter" aria-valuemin={0} aria-valuemax={mo} aria-valuenow={s.oxygen} aria-label="Oxygen" style={{ ['--f' as string]: of }}>
            <div className="tube-fill" />
            {Array.from({ length: mo - 1 }, (_, i) => <span key={i} className="tube-tick" style={{ ['--p' as string]: (i + 1) / mo }} />)}
            <Rewards {...on('oxy')} />
          </div>
          <div className="gauge-name">O₂</div>
        </div>
        <div className={`gauge gauge-sea ${s.oceans >= mOc ? 'full' : ''}`}>
          <div className="gauge-read"><Num value={s.oceans} />/{mOc}</div>
          <div className="gauge-oceans" role="meter" aria-valuemin={0} aria-valuemax={mOc} aria-valuenow={s.oceans} aria-label="Oceans">
            {Array.from({ length: mOc }, (_, i) => mOc - 1 - i).map((i) => <span key={i} className={`ocean-dot ${i < s.oceans ? 'on' : ''}`} />)}
          </div>
          <div className="gauge-name">Oceans</div>
        </div>
        {s.venus !== undefined && (
          <div className={`gauge ${s.venus >= MAX_VENUS ? 'full' : ''}`}>
            <div className="gauge-read"><Num value={s.venus} />%</div>
            <div className="tube venus" role="meter" aria-valuemin={0} aria-valuemax={MAX_VENUS} aria-valuenow={s.venus} aria-label="Venus" style={{ ['--f' as string]: s.venus / MAX_VENUS }}>
              <div className="tube-fill" />
              {Array.from({ length: MAX_VENUS / 2 - 1 }, (_, i) => <span key={i} className="tube-tick" style={{ ['--p' as string]: (i + 1) / (MAX_VENUS / 2) }} />)}
              <Rewards {...on('venus')} />
            </div>
            <div className="gauge-name" title="Venus isn’t needed to end the game">Venus</div>
          </div>
        )}
      </div>
      <button type="button" className="next-bonus" onClick={() => setGuide(true)} aria-label={`Track bonuses. ${next.map((r) => `${TRACK_NAME[r.track]} ${r.at}: ${REWARD_TEXT[r.kind]}, ${steps(r.steps)}`).join('. ') || 'All taken'}`}>
        <span className="next-bonus-title">{next.length ? 'Next bonuses' : 'Track bonuses all taken'}</span>
        {next.map((r) => (
          <span key={r.track} className={`next-bonus-item ${r.steps === 1 ? 'soon' : ''}`}>
            <RewardArt kind={r.kind} size={26} />
            <span><b>{REWARD_SHORT[r.kind]}</b><small>{r.at}, {r.steps === 1 ? 'next step' : `${r.steps} steps`}</small></span>
          </span>
        ))}
      </button>
      {guide && <RewardGuide s={s} onClose={() => setGuide(false)} />}
    </div>
  );
}

const TRACK_GLYPH: Record<TrackId, React.ReactNode> = { temp: <TempGlyph size={22} />, oxy: <OxyGlyph size={22} />, venus: <VenusGlyph size={22} /> };

/** Every bonus on every track, with a picture and how far off it is. */
function RewardGuide({ s, onClose }: { s: GameState; onClose: () => void }) {
  const all = trackRewards(s);
  const now: Record<TrackId, string> = { temp: fmtTemp(s.temperature), oxy: `${s.oxygen}%`, venus: `${s.venus ?? 0}%` };
  return (
    <Dialog title="Track bonuses" onClose={onClose}>
      <p className="reward-intro">Each step you raise also gives +1 terraform rating. A bonus goes to whoever moves the track onto its step, once per game.{s.venus !== undefined ? ' Steps raised by the World Government pay no one.' : ''}</p>
      {(['temp', 'oxy', 'venus'] as TrackId[]).filter((t) => all.some((r) => r.track === t)).map((t) => (
        <section key={t} className="reward-track">
          <h3>{TRACK_GLYPH[t]} {TRACK_NAME[t]} <small>now {now[t]}</small></h3>
          <ul>
            {all.filter((r) => r.track === t).map((r) => (
              <li key={r.at} className={r.got ? 'got' : r.steps === 1 ? 'soon' : ''}>
                <RewardArt kind={r.kind} size={48} />
                <span className="reward-at">{r.at}</span>
                <span className="reward-what">{REWARD_TEXT[r.kind]}<small>{r.got ? 'Taken' : r.steps === 1 ? 'On the next step' : `${r.steps} steps away`}</small></span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Dialog>
  );
}
