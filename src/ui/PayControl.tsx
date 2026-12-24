import type { GameState, Payment } from '../engine/types';
import { checkPayment, payStock, steelValue, titaniumValue, type PayLimits } from '../engine/queries';

/** What a card can be paid with besides M€: a stepper for each, and what's left in M€. */
export function PayControl({ s, pid, cost, lim, pay, setPay }: { s: GameState; pid: number; cost: number; lim: PayLimits; pay: Payment; setPay: (p: Payment) => void }) {
  const p = s.players[pid];
  const rows: { key: 'steel' | 'titanium' | 'heat' | 'floaters' | 'microbes'; label: string; unit: number; have: number }[] = [];
  if (lim.steel && p.res.steel) rows.push({ key: 'steel', label: 'Steel', unit: steelValue(s, pid), have: p.res.steel });
  if (lim.titanium && p.res.titanium) rows.push({ key: 'titanium', label: 'Titanium', unit: titaniumValue(s, pid), have: p.res.titanium });
  if (lim.heat && p.res.heat) rows.push({ key: 'heat', label: 'Heat', unit: 1, have: p.res.heat });
  if (lim.floaters && payStock(s, pid, 'floaters')) rows.push({ key: 'floaters', label: 'Floaters on Dirigibles', unit: 3, have: payStock(s, pid, 'floaters') });
  if (lim.microbes && payStock(s, pid, 'microbes')) rows.push({ key: 'microbes', label: 'Microbes on Psychrophiles', unit: 2, have: payStock(s, pid, 'microbes') });
  const mc = checkPayment(s, pid, cost, pay, lim);
  if (!rows.length) return null;
  return (
    <div className="pay">
      {rows.map((r) => (
        <div key={r.key} className="pay-row">
          <span>{r.label} <small>({r.unit} M€ each, you have {r.have})</small></span>
          <div className="stepper">
            <button type="button" className="icon-btn" aria-label={`Less ${r.label}`} disabled={!(pay[r.key] ?? 0)} onClick={() => setPay({ ...pay, [r.key]: (pay[r.key] ?? 0) - 1 })}>−</button>
            <output>{pay[r.key] ?? 0}</output>
            <button type="button" className="icon-btn" aria-label={`More ${r.label}`} disabled={(pay[r.key] ?? 0) >= r.have} onClick={() => setPay({ ...pay, [r.key]: (pay[r.key] ?? 0) + 1 })}>+</button>
          </div>
        </div>
      ))}
      <p className={mc === null ? 'warn' : 'muted'}>{mc === null ? 'That payment doesn’t work: too little, or more than needed.' : `Plus ${mc} M€ (you have ${p.res.mc}).`}</p>
    </div>
  );
}
