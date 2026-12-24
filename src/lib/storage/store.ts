/**
 * Generic namespaced key-value store for saved audit results. Phase 1 ships
 * a JSON-file implementation (see json-store.ts); a hosted store for Vercel
 * can be swapped in later behind this same interface.
 */
export interface ResultStore {
  get<T>(namespace: string, key: string): Promise<T | null>;
  set<T>(namespace: string, key: string, value: T): Promise<void>;
  list<T>(namespace: string): Promise<{ key: string; value: T }[]>;
  delete(namespace: string, key: string): Promise<void>;
}
