import { art } from './palette';

/** The workbench behind the table: slate, with a window half drawn on it in chalk. Fills its parent and sits behind it all, upright or wide as the screen is. The parent needs `position: relative; isolation: isolate`. */
export function Backdrop() {
  return (
    <picture className="ll-backdrop">
      <source media="(min-aspect-ratio: 1/1)" srcSet={art('backdrop-wide')} width="1600" height="1000" />
      <img src={art('backdrop')} width="860" height="1864" alt="" decoding="async" draggable={false} />
    </picture>
  );
}
