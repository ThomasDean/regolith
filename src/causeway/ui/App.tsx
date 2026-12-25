// Causeway's screen, as the kit wants it: who it is, its table, its rules and its options.
import { kitApp } from '../../kit/ui/KitApp';
import type { GameUi, OptionsProps } from '../../kit/ui/types';
import { engine } from '../engine';
import type { CAction, COptions, CState } from '../engine/types';
import { MenuArt } from './art';
import { Rules } from './Rules';
import { Table } from './Table';
import './art/art.css';
import './causeway.css';

function Options({ value, onChange, disabled }: OptionsProps<COptions>) {
  return (
    <div className="ct-options">
      <fieldset className="kg-seg"><legend>Weather</legend>
        {[false, true].map((on) => <label key={String(on)}><input type="radio" name="ct-weather" checked={value.weather === on} disabled={disabled} onChange={() => onChange({ ...value, weather: on })} /><span>{on ? 'On' : 'Off'}</span></label>)}
      </fieldset>
      <p className="kg-note">Each day one kind of country costs a card less to build in and another a card more, and you can see tomorrow’s coming.</p>
    </div>
  );
}

const ui: GameUi<CState, CAction, COptions> = {
  id: 'causeway',
  engine,
  tagline: 'Lay track from the high plains to the Gulf, and carry the mail before your rivals do.',
  cpuNames: ['Odessa', 'Buck', 'Marfa', 'Clem', 'Tess', 'Amos'],
  secrets: true,
  Table,
  Rules,
  MenuArt,
  Options,
  parts: [
    { key: 'links', label: 'Track' }, { key: 'mail', label: 'Mail' }, { key: 'tolls', label: 'Tolls' },
    { key: 'charters', label: 'Charters' }, { key: 'regions', label: 'Regions' }, { key: 'line', label: 'Longest line' },
  ],
  prompt: (s) => (s.choice?.kind === 'charters' ? 'Choose your charters' : s.choice ? `Put back ${s.choice.n} card${s.choice.n === 1 ? '' : 's'}` : 'Gather, build or prospect'),
};

export default kitApp(ui);
