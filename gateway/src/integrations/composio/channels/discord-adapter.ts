/**
 * Composio Discord channel adapter.
 *
 * Provides Discord message sending via Composio's Discord toolkit.
 * Inbound messages arrive via Composio triggers (webhooks).
 *
 * Note: For real-time presence and persistent gateway connections,
 * consider keeping discord.js as the primary adapter and using
 * Composio only for tool integrations.
 */
import { executeTool, isComposioConfigured } from "../client.js";

export interface DiscordMessage {
  channelId: string;
  content: string;
  replyToMessageId?: string;
}

export interface DiscordSendResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

export async function sendDiscordMessage(
  message: DiscordMessage
): Promise<DiscordSendResult> {
  if (!isComposioConfigured()) {
    return { ok: false, error: "Composio not configured" };
  }

  const params: Record<string, unknown> = {
    channel_id: message.channelId,
    content: message.content,
  };
  if (message.replyToMessageId) {
    params.message_reference = { message_id: message.replyToMessageId };
  }

  const result = await executeTool("DISCORD_SEND_MESSAGE", params);

  if (!result.success) {
    return { ok: false, error: result.error };
  }

  const data = result.data as { id?: string } | undefined;
  return { ok: true, messageId: data?.id };
}

export async function listDiscordGuilds(): Promise<
  Array<{ id: string; name: string }>
> {
  if (!isComposioConfigured()) return [];

  const result = await executeTool("DISCORD_LIST_GUILDS", {});
  if (!result.success) return [];

  const data = result.data as { guilds?: Array<{ id: string; name: string }> };
  return data?.guilds ?? [];
}

export async function listDiscordChannels(
  guildId: string
): Promise<Array<{ id: string; name: string; type: number }>> {
  if (!isComposioConfigured()) return [];

  const result = await executeTool("DISCORD_LIST_CHANNELS", {
    guild_id: guildId,
  });
  if (!result.success) return [];

  const data = result.data as {
    channels?: Array<{ id: string; name: string; type: number }>;
  };
  return data?.channels ?? [];
}

/**
 * Webhook payload from a Composio Discord trigger.
 */
export interface ComposioDiscordWebhookPayload {
  trigger: string;
  data: {
    content: string;
    author: { id: string; username: string };
    channel_id: string;
    guild_id: string;
    id: string;
  };
}

export function parseDiscordWebhookPayload(
  body: unknown
): DiscordMessage | null {
  const payload = body as ComposioDiscordWebhookPayload;
  if (!payload?.data) return null;

  return {
    channelId: payload.data.channel_id,
    content: payload.data.content,
  };
}
