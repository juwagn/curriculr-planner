import { useCallback, useEffect, useState } from 'react';
import { storage, type DocSummary, type UnreadableDoc } from '@/lib/storage';

interface LocalPlans {
  docs: DocSummary[];
  /** Stored plans that cannot be opened. */
  unreadable: UnreadableDoc[];
}

/** The plans stored in this browser. Call `refresh` after deleting one. */
export function useLocalPlans(): LocalPlans & { refresh(): void } {
  const [plans, setPlans] = useState<LocalPlans>({ docs: [], unreadable: [] });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    void Promise.all([storage.listDocs(), storage.listUnreadableDocs()]).then(([docs, unreadable]) => {
      if (!stopped) setPlans({ docs, unreadable });
    });
    return () => { stopped = true; };
  }, [round]);

  const refresh = useCallback(() => setRound((n) => n + 1), []);
  return { ...plans, refresh };
}
