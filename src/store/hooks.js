import { useSyncExternalStore, useEffect, useState } from 'react';
import { subscribe, getState, getSession } from './store.js';
import { isAdmin } from './selectors.js';

export const useStore = () => useSyncExternalStore(subscribe, getState);

export function useAuth() {
  const state = useStore();
  const session = useSyncExternalStore(subscribe, getSession);
  const user = session ? state.users.find((u) => u.id === session.userId) || null : null;
  return { user, isAdmin: isAdmin(user), state };
}

/** Re-renders every `ms` so relative times ("3 min ago") stay fresh. */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
