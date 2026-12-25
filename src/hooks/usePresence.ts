import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/auth';
import { useWpSyncStore } from '@/stores/wpSync';
import { endSessionIfExpired, wpAccess } from '@/stores/wp-session';
import { fetchLatestRevision, type LatestRevision } from '@/lib/wp-sync';
import { FORBIDDEN, SESSION_EXPIRED } from '@/lib/wp-messages';

const POLL_MS = 60_000;

export function relativeTime(raw: string): string {
  const d = new Date(raw.replace(' ', 'T'));
  if (isNaN(d.getTime())) return '';
  const diffMs = Date.now() - d.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'gerade eben';
  if (diffMin < 60) return `vor ${diffMin} Min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `vor ${diffH} Std`;
  return '';
}

export function usePresence(docId: string | undefined): LatestRevision | null {
  const [latest, setLatest] = useState<{ docId: string; revision: LatestRevision } | null>(null);
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (!docId || !token) {
      return;
    }
    const id = docId;
    const usedToken = token;
    let stopped = false;
    const timer = setInterval(() => void poll(), POLL_MS);
    const stop = () => {
      stopped = true;
      clearInterval(timer);
    };

    async function poll() {
      const { config } = useWpSyncStore.getState();
      const link = config.links[id];
      if (!config.enabled || !link) { setLatest(null); return; }
      const access = wpAccess(config);
      if (!access.ok) {
        stop();
        toast.warning(access.message, { id: 'wp-session' });
        return;
      }
      const rev = await fetchLatestRevision(access.config, link.schoolyearKey, access.token);
      // The plan or the login changed during the request.
      if (stopped) return;
      if (rev === 'unauthorized') {
        // App-token expired (30 min TTL). Without this the poll dies silently
        // and the user never learns why updates stopped arriving.
        endSessionIfExpired('expired', usedToken);
        toast.warning(SESSION_EXPIRED, { id: 'wp-session' });
      }
      if (rev === 'forbidden') {
        // Asking every minute would not change the answer.
        stop();
        toast.warning(FORBIDDEN, { id: 'wp-forbidden' });
      }
      setLatest(rev && typeof rev === 'object' ? { docId: id, revision: rev } : null);
    }

    void poll();
    return stop;
  }, [docId, token]);

  // Deliberately not filtered by authorSub: the same account editing from a
  // second browser/device must still surface as "server has a newer version"
  // — the caller compares presence.version against the local knownVersion,
  // so a save from *this* browser never trips it (knownVersion is already current).
  return token && latest?.docId === docId ? latest?.revision ?? null : null;
}
