// Tiny external store (works with React's useSyncExternalStore, no library).
import type { TutorState } from './types';

type Listener = () => void;

export function createStore(initial: TutorState) {
  let state = initial;
  const listeners = new Set<Listener>();
  return {
    get: () => state,
    set(patch: Partial<TutorState>) {
      state = { ...state, ...patch };
      listeners.forEach((l) => l());
    },
    subscribe(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; },
  };
}
export type TutorStore = ReturnType<typeof createStore>;
