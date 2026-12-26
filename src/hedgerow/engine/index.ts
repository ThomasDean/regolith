// Hedgerow's rules, as the kit's shared code uses them. The UI imports everything else from here too.
import type { GameEngine } from '../../kit/engine';
import { cpuAction } from './cpu';
import { applyMut, cleanOptions, create, decider, forfeitMut, legal, reveals, standings, view } from './game';
import type { HAction, HOptions, HState } from './types';

export const engine: GameEngine<HState, HAction, HOptions> = {
  id: 'hedgerow', name: 'Hedgerow', minSeats: 2, maxSeats: 4,
  create, applyMut, decider, legal, cpu: cpuAction, forfeitMut, view, cleanOptions, standings, reveals,
};

export * from './types';
export * from './text';
export { BIRDS, DECK, PLANTS } from './birds';
export { hasBoth, links, linksAt, NEIGHBOURS } from './links';
export { autoPay, shortfall, spacesFor, whyNot } from './pay';
export { birdCount, bothCount, endPoints, forageTotal, hungerAt, kinsIn, partsOf, previewLure, scoreOf, storedTotal, winterPlan, type LurePreview, type Parts, type WinterMeal, type WinterPlan } from './score';
export { TALLIES, tallyRows, type Tally } from './tallies';
export { answerTo, mustDiscard, songsAt, turnsAhead } from './game';
export { cpuAction } from './cpu';
