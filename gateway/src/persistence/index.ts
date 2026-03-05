/**
 * Hosted OpenClaw persistence layer.
 *
 * When CONVEX_URL is set, all persistence operations route through Convex
 * instead of the local filesystem. This module is the single entry point
 * for all persistence operations in hosted mode.
 *
 * Usage:
 *   import { persistence } from "./persistence/index.js";
 *   if (persistence.isHosted) {
 *     const store = await persistence.sessions.load(storePath);
 *   }
 */

export { isHostedMode } from "./convex-client.js";

export * as sessions from "./convex-session-store.js";
export * as transcripts from "./convex-transcript.js";
export * as config from "./convex-config.js";
export * as credentials from "./convex-credentials.js";
export * as usage from "./convex-usage.js";

export { LRUCache } from "./cache.js";
