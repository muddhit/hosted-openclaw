/**
 * Composio Slack channel adapter.
 *
 * Replaces @slack/bolt with Composio's Slack toolkit for sending/receiving
 * messages. Inbound messages arrive via Composio triggers (webhooks).
 */
import { executeTool, isComposioConfigured } from "../client.js";

export interface SlackMessage {
  channel: string;
  text: string;
  threadTs?: string;
  userId?: string;
}

export interface SlackSendResult {
  ok: boolean;
  ts?: string;
  error?: string;
}

export async function sendSlackMessage(
  message: SlackMessage
): Promise<SlackSendResult> {
  if (!isComposioConfigured()) {
    return { ok: false, error: "Composio not configured" };
  }

  const result = await executeTool("SLACK_SEND_MESSAGE", {
    channel: message.channel,
    text: message.text,
    thread_ts: message.threadTs,
  });

  if (!result.success) {
    return { ok: false, error: result.error };
  }

  const data = result.data as { ts?: string } | undefined;
  return { ok: true, ts: data?.ts };
}

export async function sendSlackReply(
  channel: string,
  threadTs: string,
  text: string
): Promise<SlackSendResult> {
  return sendSlackMessage({ channel, text, threadTs });
}

export async function listSlackChannels(): Promise<
  Array<{ id: string; name: string; isMember: boolean }>
> {
  if (!isComposioConfigured()) return [];

  const result = await executeTool("SLACK_LIST_CHANNELS", {});
  if (!result.success) return [];

  const data = result.data as {
    channels?: Array<{ id: string; name: string; is_member: boolean }>;
  };
  return (data?.channels ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    isMember: c.is_member,
  }));
}

/**
 * Webhook payload from a Composio Slack trigger.
 * Composio POSTs this to our hooks endpoint when a Slack message arrives.
 */
export interface ComposioSlackWebhookPayload {
  trigger: string;
  data: {
    event: {
      type: string;
      text: string;
      user: string;
      channel: string;
      ts: string;
      thread_ts?: string;
    };
  };
}

export function parseSlackWebhookPayload(
  body: unknown
): SlackMessage | null {
  const payload = body as ComposioSlackWebhookPayload;
  if (!payload?.data?.event) return null;

  const event = payload.data.event;
  if (event.type !== "message") return null;

  return {
    channel: event.channel,
    text: event.text,
    threadTs: event.thread_ts,
    userId: event.user,
  };
}
