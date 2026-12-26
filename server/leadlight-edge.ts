// Supabase Edge Function "leadlight-play": the referee for online Leadlight games.
// Bundled into supabase/functions/leadlight-play/index.js by `npm run build:edge`.
import { engine } from '../src/leadlight/engine';
import { KIT_LABELS } from '../src/kit/labels';
import { serveGame } from './kit-edge';

serveGame(engine, KIT_LABELS.leadlight);
