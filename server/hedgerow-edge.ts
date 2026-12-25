// Supabase Edge Function "hedgerow-play": the referee for online Hedgerow games.
// Bundled into supabase/functions/hedgerow-play/index.js by `npm run build:edge`.
import { engine } from '../src/hedgerow/engine';
import { KIT_LABELS } from '../src/kit/labels';
import { serveGame } from './kit-edge';

serveGame(engine, KIT_LABELS.hedgerow);
