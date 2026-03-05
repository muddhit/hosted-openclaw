/**
 * Convex-backed config persistence — replaces openclaw.json file-based config.
 *
 * Implements read/write for configuration values, replacing
 * src/infra/json-file.ts and src/config/io.ts filesystem operations.
 */
import { getConvexClient, api } from "./convex-client.js";
import { LRUCache } from "./cache.js";

const configCache = new LRUCache<unknown>({
  maxSize: 200,
  ttlMs: 60_000,
});

export async function getConfigValue(key: string): Promise<unknown> {
  const cached = configCache.get(key);
  if (cached !== undefined) return cached;

  const client = getConvexClient();
  const value = await client.query(api.config.get, { key });
  if (value !== null) {
    configCache.set(key, value);
  }
  return value;
}

export async function getAllConfig(): Promise<Record<string, unknown>> {
  const client = getConvexClient();
  const result = await client.query(api.config.getAll, {});
  for (const [key, value] of Object.entries(result)) {
    configCache.set(key, value);
  }
  return result;
}

export async function setConfigValue(key: string, value: unknown): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.config.set, { key, value });
  configCache.set(key, value);
}

export async function setConfigBatch(
  entries: Array<{ key: string; value: unknown }>,
): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.config.setBatch, { entries });
  for (const entry of entries) {
    configCache.set(entry.key, entry.value);
  }
}

export async function removeConfigValue(key: string): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.config.remove, { key });
  configCache.invalidate(key);
}

export function invalidateConfigCache(key?: string): void {
  if (key) {
    configCache.invalidate(key);
  } else {
    configCache.invalidateAll();
  }
}

/**
 * Drop-in replacements for src/infra/json-file.ts functions.
 * These store data under a "jsonFile:<path>" key in the config table.
 */
export async function loadJsonFile(pathname: string): Promise<unknown> {
  return getConfigValue(`jsonFile:${pathname}`);
}

export async function saveJsonFile(pathname: string, data: unknown): Promise<void> {
  return setConfigValue(`jsonFile:${pathname}`, data);
}

/**
 * Drop-in replacements for src/infra/json-files.ts async functions.
 */
export async function readJsonFile<T>(filePath: string): Promise<T | null> {
  const value = await getConfigValue(`jsonFile:${filePath}`);
  return (value as T) ?? null;
}

export async function writeJsonAtomic(filePath: string, value: unknown): Promise<void> {
  return setConfigValue(`jsonFile:${filePath}`, value);
}
