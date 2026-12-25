import type { GameEngine } from '../../kit/engine';
import { cpuAction } from './cpu';
import { applyMut, createGame, decider, forfeitMut, legal, standings, view } from './game';
import type { LAction, LOptions, LState } from './types';

export const engine: GameEngine<LState, LAction, LOptions> = {
  id: 'leadlight',
  name: 'Leadlight',
  minSeats: 2,
  maxSeats: 4,
  create: createGame,
  applyMut,
  decider,
  legal,
  cpu: cpuAction,
  forfeitMut,
  view,
  cleanOptions: (raw) => ({ commissions: (raw as Partial<LOptions> | null)?.commissions !== false }),
  standings,
  // the only thing anyone learns is what a new firing puts in the kilns
  reveals: (a, b) => b.round !== a.round,
};
