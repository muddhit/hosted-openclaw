/**
 * Convex-backed transcript persistence — replaces JSONL file-based transcripts.
 *
 * Replaces src/gateway/session-utils.fs.ts read/write operations and
 * src/config/sessions/transcript.ts append operations.
 */
import { getConvexClient, api } from "./convex-client.js";
import { LRUCache } from "./cache.js";

export interface TranscriptMessage {
  role: string;
  content: unknown;
  metadata?: Record<string, unknown>;
}

const transcriptCache = new LRUCache<TranscriptMessage[]>({
  maxSize: 50,
  ttlMs: 15_000,
});

export async function readSessionMessages(
  sessionId: string,
  _storePath?: string,
  _sessionFile?: string,
): Promise<TranscriptMessage[]> {
  const cached = transcriptCache.get(sessionId);
  if (cached) return cached;

  const client = getConvexClient();
  const messages = await client.query(api.messages.getTranscript, {
    sessionId,
  });

  const result: TranscriptMessage[] = messages.map((m) => ({
    role: m.role,
    content: m.content,
    metadata: m.metadata as Record<string, unknown> | undefined,
  }));

  transcriptCache.set(sessionId, result);
  return result;
}

export async function appendMessage(
  sessionId: string,
  message: TranscriptMessage,
): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.messages.append, {
    sessionId,
    role: message.role,
    content: message.content,
    metadata: message.metadata,
  });
  transcriptCache.invalidate(sessionId);
}

export async function appendMessageBatch(
  sessionId: string,
  messages: TranscriptMessage[],
): Promise<void> {
  if (messages.length === 0) return;

  const client = getConvexClient();
  await client.mutation(api.messages.appendBatch, {
    sessionId,
    messages: messages.map((m) => ({
      role: m.role,
      content: m.content,
      metadata: m.metadata,
    })),
  });
  transcriptCache.invalidate(sessionId);
}

export async function clearSessionTranscript(
  sessionId: string,
): Promise<number> {
  const client = getConvexClient();
  const count = await client.mutation(api.messages.clearSession, {
    sessionId,
  });
  transcriptCache.invalidate(sessionId);
  return count;
}

export async function compactSessionTranscript(
  sessionId: string,
  summaryContent: unknown,
  keepAfterSequence: number,
): Promise<number> {
  const client = getConvexClient();
  const deletedCount = await client.mutation(api.messages.compact, {
    sessionId,
    summaryContent,
    keepAfterSequence,
  });
  transcriptCache.invalidate(sessionId);
  return deletedCount;
}

export async function getMessageCount(sessionId: string): Promise<number> {
  const client = getConvexClient();
  return await client.query(api.messages.getCount, { sessionId });
}

export async function getLatestMessages(
  sessionId: string,
  count: number,
): Promise<TranscriptMessage[]> {
  const client = getConvexClient();
  const messages = await client.query(api.messages.getLatest, {
    sessionId,
    count,
  });
  return messages.map((m) => ({
    role: m.role,
    content: m.content,
    metadata: m.metadata as Record<string, unknown> | undefined,
  }));
}

export interface SessionTitleFields {
  firstUserMessage: string | null;
  lastMessagePreview: string | null;
}

export async function readSessionTitleFields(
  sessionId: string,
): Promise<SessionTitleFields> {
  const client = getConvexClient();

  const firstMessages = await client.query(api.messages.getTranscript, {
    sessionId,
    limit: 20,
  });
  let firstUserMessage: string | null = null;
  for (const m of firstMessages) {
    if (m.role === "user") {
      firstUserMessage =
        typeof m.content === "string"
          ? m.content.slice(0, 200)
          : JSON.stringify(m.content).slice(0, 200);
      break;
    }
  }

  const latestMessages = await client.query(api.messages.getLatest, {
    sessionId,
    count: 1,
  });
  let lastMessagePreview: string | null = null;
  if (latestMessages.length > 0) {
    const last = latestMessages[0];
    lastMessagePreview =
      typeof last.content === "string"
        ? last.content.slice(0, 200)
        : JSON.stringify(last.content).slice(0, 200);
  }

  return { firstUserMessage, lastMessagePreview };
}

export function invalidateTranscriptCache(sessionId?: string): void {
  if (sessionId) {
    transcriptCache.invalidate(sessionId);
  } else {
    transcriptCache.invalidateAll();
  }
}
