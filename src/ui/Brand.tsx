import { Pic } from './Art';

/** The wordmark: the game's planet and its name. */
export function Brand() {
  return <div className="brand"><Pic path="planets/tharsis-thumb" size={30} className="brand-planet" />Regolith</div>;
}
