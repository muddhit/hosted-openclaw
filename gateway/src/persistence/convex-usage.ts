/**
 * Convex-backed usage tracking — replaces file-based provider usage tracking.
 */
import { getConvexClient, api } from "./convex-client.js";

export interface UsageEntry {
  sessionId: string;
  provider: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  cost?: number;
}

export async function logUsage(entry: UsageEntry): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.usage.log, {
    sessionId: entry.sessionId,
    provider: entry.provider,
    model: entry.model,
    tokensIn: entry.tokensIn,
    tokensOut: entry.tokensOut,
    cost: entry.cost,
  });
}

export async function getSessionUsage(
  sessionId: string,
  limit?: number,
): Promise<UsageEntry[]> {
  const client = getConvexClient();
  const entries = await client.query(api.usage.getBySession, {
    sessionId,
    limit,
  });
  return entries.map((e) => ({
    sessionId: e.sessionId,
    provider: e.provider,
    model: e.model,
    tokensIn: e.tokensIn,
    tokensOut: e.tokensOut,
    cost: e.cost ?? undefined,
  }));
}

export async function getUsageSummary(
  startTime: number,
  endTime: number,
): Promise<{
  byProvider: Record<string, { tokensIn: number; tokensOut: number; cost: number; count: number }>;
  totalCost: number;
  totalTokensIn: number;
  totalTokensOut: number;
  entryCount: number;
}> {
  const client = getConvexClient();
  return await client.query(api.usage.getSummary, { startTime, endTime });
}
