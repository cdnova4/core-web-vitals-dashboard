import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * True only after hydration completes. The React-sanctioned way to defer
 * client-only rendering (vs. a useState+useEffect mount-gate, which trips
 * the set-state-in-effect lint rule): useSyncExternalStore's server
 * snapshot renders false during SSR and the hydrating client pass, so
 * there's nothing to mismatch, then flips true on the next client render.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
