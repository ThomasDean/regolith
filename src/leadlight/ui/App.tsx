import { kitApp } from '../../kit/ui/KitApp';
import type { OptionsProps } from '../../kit/ui/types';
import { engine } from '../engine';
import type { LAction, LOptions, LState, Part } from '../engine/types';
import { MenuArt } from './art';
import './art/art.css';
import './table.css';
import { Rules } from './Rules';
import { Table } from './Table';
import { prompt } from './words';

const PARTS: { key: Part; label: string }[] = [
  { key: 'panes', label: 'Panes' }, { key: 'embers', label: 'Embers' }, { key: 'prisms', label: 'Prisms' }, { key: 'fields', label: 'Fields' },
  { key: 'commissions', label: 'Commissions' }, { key: 'finish', label: 'Finishing' }, { key: 'cracks', label: 'Cracks' },
];

function Options({ value, onChange, disabled }: OptionsProps<LOptions>) {
  const pick = (commissions: boolean, label: string) => (
    <label><input type="radio" name="ll-commissions" checked={value.commissions === commissions} disabled={disabled} onChange={() => onChange({ ...value, commissions })} /><span>{label}</span></label>
  );
  return (
    <>
      <fieldset className="kg-seg"><legend>Commissions</legend>{pick(true, 'On')}{pick(false, 'Off')}</fieldset>
      <p className="kg-note">Four public goals to race for, different every game; turn them off for a shorter first lesson.</p>
    </>
  );
}

export default kitApp<LState, LAction, LOptions>({
  id: 'leadlight',
  engine,
  tagline: 'Draw glowing glass from the kilns, lead it into a rose window, and make the joints between the panes catch fire.',
  cpuNames: ['Tamsin', 'Osric', 'Philippa', 'Ansel', 'Marguerite', 'Corwin'],
  secrets: false,
  Table,
  Rules,
  MenuArt,
  Options,
  parts: PARTS,
  prompt,
});
