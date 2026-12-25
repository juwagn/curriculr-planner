import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { fetchDocList, type DocListItem } from '@/lib/wp-sync';
import { useAuthStore } from '@/stores/auth';
import { endSessionIfExpired, wpAccess } from '@/stores/wp-session';
import { useWpSyncStore } from '@/stores/wpSync';

interface WpDocList {
  items: DocListItem[];
  loading: boolean;
  /** Error or "no plans"; null if there is something to show. */
  message: string | null;
}

const EMPTY: WpDocList = { items: [], loading: false, message: null };

/** The plans on WordPress, fetched whenever `active` turns true, the login or the address changes. */
export function useWpDocList(active: boolean): WpDocList {
  const token = useAuthStore((s) => s.token);
  const baseUrl = useWpSyncStore((s) => s.config.baseUrl);
  const key = active && token ? `${baseUrl} ${token}` : null;
  const [result, setResult] = useState<{ key: string; list: WpDocList } | null>(null);

  useEffect(() => {
    if (!key || !token) return;
    const access = wpAccess(useWpSyncStore.getState().config);
    // Without a session there is no list that could show the message.
    if (!access.ok) {
      toast.warning(access.message, { id: 'wp-session' });
      return;
    }
    let stopped = false;
    void fetchDocList(access.config, access.token).then(({ items, message, reason }) => {
      if (stopped) return;
      endSessionIfExpired(reason, token);
      if (message && reason === 'expired') toast.warning(message, { id: 'wp-session' });
      const text = message ?? (items.length === 0 ? 'Keine Pläne auf WordPress.' : null);
      setResult({ key, list: { items, loading: false, message: text } });
    });
    return () => {
      stopped = true;
      setResult(null);
    };
  }, [key, token]);

  if (!key) return EMPTY;
  return result?.key === key ? result.list : { ...EMPTY, loading: true };
}
