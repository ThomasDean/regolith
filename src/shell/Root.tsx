// The whole site: the hub at `/`, and each game under its own path, loaded only when opened.
import { lazy, Suspense, useCallback } from 'react';
import { useSession } from '../cloud';
import { usePwa } from '../pwa';
import { Home } from './Home';
import { InvitePopup } from './InvitePanels';
import { useInviteFeed } from './invites';
import { navigate, useLocation } from './route';

const RegolithApp = lazy(() => import('../ui/App').then((m) => ({ default: m.App })));
const FathomApp = lazy(() => import('../fathom/ui/FathomApp').then((m) => ({ default: m.FathomApp })));

const KIT_APPS = {
  leadlight: lazy(() => import('../leadlight/ui/App')),
  hedgerow: lazy(() => import('../hedgerow/ui/App')),
  causeway: lazy(() => import('../causeway/ui/App')),
};

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export function Root() {
  const { path } = useLocation();
  const session = useSession();
  useInviteFeed(session);
  // a tapped "your move" notification opens its game, wherever you are
  const openUrl = useCallback((href: string) => {
    try {
      const u = new URL(href, location.origin);
      if (u.origin !== location.origin) return;
      // links from before the hub (`/?room=ID`) are Regolith's
      navigate(u.pathname === '/' && u.searchParams.has('room') ? `/regolith${u.search}` : `${u.pathname}${u.search}`);
    } catch { /* not a link */ }
  }, []);
  usePwa(session?.user.id, openUrl);
  const kit = (Object.keys(KIT_APPS) as (keyof typeof KIT_APPS)[]).find((id) => under(path, `/${id}`));
  const KitApp = kit && KIT_APPS[kit];
  return (
    <>
    <Suspense fallback={<div className="loading-screen" role="status"><span>Loading…</span></div>}>
      {KitApp ? <KitApp /> : under(path, '/regolith') ? <RegolithApp /> : under(path, '/fathom') ? <FathomApp /> : <Home />}
    </Suspense>
    {/* the hub lists them itself */}
    {path !== '/' && <InvitePopup />}
    </>
  );
}
