// Supabase Edge Function "causeway-play": the referee for online Causeway games.
// Bundled into supabase/functions/causeway-play/index.js by `npm run build:edge`.
import { engine } from '../src/causeway/engine';
import { KIT_LABELS } from '../src/kit/labels';
import { serveGame } from './kit-edge';

serveGame(engine, KIT_LABELS.causeway);
