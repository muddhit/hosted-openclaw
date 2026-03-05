/**
 * Composio webhook handler for inbound messages.
 *
 * Routes incoming webhook payloads from Composio triggers to the
 * appropriate channel adapter and dispatches to the Gateway message pipeline.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { parseSlackWebhookPayload } from "./channels/slack-adapter.js";
import { parseDiscordWebhookPayload } from "./channels/discord-adapter.js";

export interface ComposioWebhookEvent {
  source: "slack" | "discord" | "unknown";
  channel: string;
  text: string;
  userId?: string;
  threadId?: string;
  messageId?: string;
  raw: unknown;
}

type WebhookDispatcher = (event: ComposioWebhookEvent) => void;

let dispatcher: WebhookDispatcher | null = null;

export function setComposioWebhookDispatcher(fn: WebhookDispatcher): void {
  dispatcher = fn;
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export async function handleComposioWebhook(
  req: IncomingMessage,
  res: ServerResponse
): Promise<boolean> {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname !== "/hooks/composio") return false;
  if (req.method !== "POST") {
    res.writeHead(405, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return true;
  }

  try {
    const body = JSON.parse(await readBody(req)) as unknown;
    const payload = body as { trigger?: string; data?: Record<string, unknown> };

    if (!payload?.trigger || !payload?.data) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Invalid webhook payload" }));
      return true;
    }

    const trigger = payload.trigger.toLowerCase();
    let event: ComposioWebhookEvent | null = null;

    if (trigger.includes("slack")) {
      const msg = parseSlackWebhookPayload(body);
      if (msg) {
        event = {
          source: "slack",
          channel: msg.channel,
          text: msg.text,
          userId: msg.userId,
          threadId: msg.threadTs,
          raw: body,
        };
      }
    } else if (trigger.includes("discord")) {
      const msg = parseDiscordWebhookPayload(body);
      if (msg) {
        event = {
          source: "discord",
          channel: msg.channelId,
          text: msg.content,
          messageId: msg.replyToMessageId,
          raw: body,
        };
      }
    }

    if (event && dispatcher) {
      dispatcher(event);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    } else {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, ignored: true }));
    }
  } catch (err) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Internal server error" }));
  }

  return true;
}
