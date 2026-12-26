// The CPU players. Each reads only what its own seat may see; how each thinks is in ai/.
import type { Level } from '../../kit/engine';
import { easyAction } from './ai/easy';
import { hardAction } from './ai/hard';
import { normalAction } from './ai/normal';
import type { CAction, CState } from './types';

export const cpuAction = (s: CState, level: Level): CAction => (level === 'hard' ? hardAction(s) : level === 'normal' ? normalAction(s) : easyAction(s));
