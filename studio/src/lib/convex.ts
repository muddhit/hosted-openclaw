import { ConvexHttpClient } from "convex/browser";

let client: ConvexHttpClient | null = null;

export function getConvexClient(): ConvexHttpClient {
  if (!client) {
    const url = process.env.CONVEX_URL;
    if (!url) {
      throw new Error("CONVEX_URL environment variable is required for hosted mode.");
    }
    client = new ConvexHttpClient(url);
  }
  return client;
}

export async function convexQuery(functionName: string, args?: Record<string, unknown>): Promise<unknown> {
  const client = getConvexClient() as unknown as {
    query: (name: string, queryArgs?: Record<string, unknown>) => Promise<unknown>;
  };
  return await client.query(functionName, args);
}

export async function convexMutation(
  functionName: string,
  args?: Record<string, unknown>
): Promise<unknown> {
  const client = getConvexClient() as unknown as {
    mutation: (name: string, mutationArgs?: Record<string, unknown>) => Promise<unknown>;
  };
  return await client.mutation(functionName, args);
}

export function isHostedMode(): boolean {
  return process.env.NEXT_PUBLIC_DEPLOY_MODE === "vercel" && !!process.env.CONVEX_URL;
}
