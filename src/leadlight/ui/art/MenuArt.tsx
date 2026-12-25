import { art } from './palette';

/** The menu's wide picture: a rose window lighting a workshop at night. The kit's frame crops and fades it. */
export function MenuArt() {
  return <img className="ll-hero" src={art('hero')} width="1280" height="720" alt="" decoding="async" fetchPriority="high" />;
}
