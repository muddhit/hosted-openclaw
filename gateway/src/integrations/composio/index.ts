/**
 * Composio integration module for hosted OpenClaw.
 *
 * Re-exports all Composio functionality:
 * - Client: API access and tool execution
 * - Tool Provider: Agent tool definitions and execution
 * - Channel Adapters: Slack and Discord messaging
 * - Webhook Handler: Inbound message routing
 */

export {
  initComposio,
  isComposioConfigured,
  searchTools,
  executeTool,
  listConnectedAccounts,
  getToolkits,
} from "./client.js";

export {
  getComposioToolDefinitions,
  executeComposioTool,
  isComposioTool,
  discoverTools,
} from "./tool-provider.js";

export {
  sendSlackMessage,
  sendSlackReply,
  listSlackChannels,
  parseSlackWebhookPayload,
} from "./channels/slack-adapter.js";

export {
  sendDiscordMessage,
  listDiscordGuilds,
  listDiscordChannels,
  parseDiscordWebhookPayload,
} from "./channels/discord-adapter.js";

export {
  handleComposioWebhook,
  setComposioWebhookDispatcher,
  type ComposioWebhookEvent,
} from "./webhook-handler.js";
