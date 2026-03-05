/**
 * Convex-backed session store — replaces filesystem-based sessions.json.
 *
 * Implements the same load/save/update semantics as src/config/sessions/store.ts
 * but persists to Convex instead of the local filesystem.
 */
import { getConvexClient, api } from "./convex-client.js";
import { LRUCache } from "./cache.js";

export interface SessionEntry {
  sessionId: string;
  updatedAt: number;
  sessionFile?: string;
  agentId?: string;
  spawnedBy?: string;
  spawnDepth?: number;
  systemSent?: boolean;
  abortedLastRun?: boolean;
  chatType?: string;
  thinkingLevel?: string;
  lastChannel?: string;
  lastTo?: string;
  lastAccountId?: string;
  lastThreadId?: string | number;
  [key: string]: unknown;
}

const storeCache = new LRUCache<Record<string, SessionEntry>>({
  maxSize: 10,
  ttlMs: 45_000,
});

const writeLockQueue: Promise<void>[] = [];

async function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = writeLockQueue[writeLockQueue.length - 1] ?? Promise.resolve();
  let release: () => void;
  const lock = new Promise<void>((r) => {
    release = r;
  });
  writeLockQueue.push(lock);
  await prev;
  try {
    return await fn();
  } finally {
    release!();
    const idx = writeLockQueue.indexOf(lock);
    if (idx !== -1) writeLockQueue.splice(idx, 1);
  }
}

export async function loadSessionStore(
  _storePath: string,
  opts?: { skipCache?: boolean },
): Promise<Record<string, SessionEntry>> {
  if (!opts?.skipCache) {
    const cached = storeCache.get("store");
    if (cached) return cached;
  }

  const client = getConvexClient();
  const sessions = await client.query(api.sessions.list, {});

  const store: Record<string, SessionEntry> = {};
  for (const s of sessions) {
    store[s.sessionKey] = {
      sessionId: s.sessionId,
      agentId: s.agentId,
      updatedAt: s.updatedAt,
      ...(s.metadata as Record<string, unknown> ?? {}),
    };
  }

  storeCache.set("store", store);
  return store;
}

export async function saveSessionStore(
  _storePath: string,
  store: Record<string, SessionEntry>,
): Promise<void> {
  await withWriteLock(async () => {
    const client = getConvexClient();
    for (const [key, entry] of Object.entries(store)) {
      const { sessionId, agentId, ...metadata } = entry;
      await client.mutation(api.sessions.upsert, {
        sessionKey: key,
        sessionId,
        agentId,
        metadata,
      });
    }
    storeCache.set("store", store);
  });
}

export async function updateSessionStore<T>(
  storePath: string,
  mutator: (store: Record<string, SessionEntry>) => Promise<T> | T,
): Promise<T> {
  return withWriteLock(async () => {
    const store = await loadSessionStore(storePath, { skipCache: true });
    const result = await mutator(store);
    await saveSessionStore(storePath, store);
    return result;
  });
}

export async function updateSessionStoreEntry(params: {
  storePath: string;
  sessionKey: string;
  update: (entry: SessionEntry) => Promise<Partial<SessionEntry> | null> | Partial<SessionEntry> | null;
}): Promise<SessionEntry | null> {
  return updateSessionStore(params.storePath, async (store) => {
    const existing = store[params.sessionKey];
    if (!existing) return null;

    const patch = await params.update(existing);
    if (!patch) return existing;

    const merged = { ...existing, ...patch, updatedAt: Date.now() };
    store[params.sessionKey] = merged;
    return merged;
  });
}

export function invalidateStoreCache(): void {
  storeCache.invalidateAll();
}
