// Hedgerow's screen, as the kit wants it: who it is, its table, its rules and its options.
import { kitApp } from '../../kit/ui/KitApp';
import type { GameUi, OptionsProps } from '../../kit/ui/types';
import { engine, mustDiscard, type HAction, type HOptions, type HState } from '../engine';
import { MenuArt } from './art';
import { Rules } from './Rules';
import { Table } from './Table';
import './art/art.css';
import './hedgerow.css';

function Options({ value, onChange, disabled }: OptionsProps<HOptions>) {
  return (
    <div className="hg-options">
      <fieldset className="kg-seg"><legend>Gentle winter</legend>
        {[false, true].map((on) => <label key={String(on)}><input type="radio" name="hg-gentle" checked={value.gentle === on} disabled={disabled} onChange={() => onChange({ ...value, gentle: on })} /><span>{on ? 'On' : 'Off'}</span></label>)}
      </fieldset>
      <p className="kg-note">With a gentle winter, no bird goes hungry or flies south at the end of the year.</p>
    </div>
  );
}

const ui: GameUi<HState, HAction, HOptions> = {
  id: 'hedgerow',
  engine,
  tagline: 'Lure birds to your stretch of hedge, call the hours to set them singing, and see them through the winter.',
  cpuNames: ['Tansy', 'Fenwick', 'Mabel', 'Barnaby', 'Posy', 'Wilf'],
  secrets: true,
  Table,
  Rules,
  MenuArt,
  Options,
  parts: [{ key: 'birds', label: 'Birds' }, { key: 'links', label: 'Links' }, { key: 'stores', label: 'Stores' }, { key: 'tallies', label: 'Tallies' }, { key: 'endings', label: 'Year’s end' }],
  prompt: (s) => {
    const n = mustDiscard(s);
    return s.choice?.prompt ?? (n ? `Discard ${n} card${n === 1 ? '' : 's'}` : 'Lure a bird or call an hour');
  },
};

export default kitApp(ui);
