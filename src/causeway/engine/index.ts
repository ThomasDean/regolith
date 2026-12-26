import type { GameEngine } from '../../kit/engine';
import { cpuAction } from './cpu';
import { applyMut, cleanOptions, createGame, decider, forfeitMut, legal, reveals, standings, view } from './game';
import type { CAction, COptions, CState } from './types';

export const engine: GameEngine<CState, CAction, COptions> = {
  id: 'causeway', name: 'Causeway', minSeats: 2, maxSeats: 4,
  create: createGame, applyMut, decider, legal, cpu: cpuAction, forfeitMut, view, cleanOptions, standings, reveals,
};
