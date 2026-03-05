import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api";

let client: ConvexHttpClient | null = null;

export function getConvexClient(): ConvexHttpClient {
  if (!client) {
    const url = process.env.CONVEX_URL;
    if (!url) {
      throw new Error(
        "CONVEX_URL environment variable is required for hosted mode. " +
          "Set it to your Convex deployment URL (e.g., https://your-deployment.convex.cloud)"
      );
    }
    client = new ConvexHttpClient(url);
  }
  return client;
}

export function isHostedMode(): boolean {
  return !!process.env.CONVEX_URL;
}

export { api };
