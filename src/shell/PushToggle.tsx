// Alerts for this device (your move, or an invitation), on the hub and in every game's online panel.
import { useState } from 'react';
import { disablePush, enablePush, usePushState } from '../pwa';

/** Turns pushes on or off for this device. `quiet` shows nothing once they're on. */
export function PushToggle({ quiet = false }: { quiet?: boolean }) {
  const [state, refresh] = usePushState();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!state || state === 'unavailable' || (quiet && state === 'on')) return null;
  const run = async (f: () => Promise<void>) => {
    setBusy(true); setErr(null);
    try { await f(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); refresh(); }
  };
  return (
    <div className="push-toggle">
      {state === 'install' && (
        <p className="muted small-print">
          <b>Alerts:</b> to get a notification when it’s your move or a friend invites you, tap Share in Safari, choose <b>Add to Home Screen</b>, then open the app from there and sign in again.
        </p>
      )}
      {state === 'blocked' && <p className="muted small-print"><b>Alerts</b> are blocked. Allow notifications for this site in your device’s Settings, then come back.</p>}
      {state === 'off' && (
        <div className="cloud-row">
          <button type="button" className="btn small" disabled={busy} onClick={() => run(enablePush)}>Alert me when it’s my move or I’m invited</button>
        </div>
      )}
      {state === 'on' && (
        <div className="cloud-row">
          <span className="muted small-print">Alerts for your moves and invitations are on for this device.</span>
          <button type="button" className="link" disabled={busy} onClick={() => run(disablePush)}>Turn off</button>
        </div>
      )}
      {err && <p className="warn">{err}</p>}
    </div>
  );
}

