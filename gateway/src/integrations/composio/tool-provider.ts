/**
 * Composio tool provider for the OpenClaw Pi agent runtime.
 *
 * Exposes Composio tools (Gmail, Calendar, GitHub, Jira, Notion, etc.)
 * as OpenClaw tools that the agent can discover and execute.
 */
import {
  searchTools,
  executeTool,
  listConnectedAccounts,
  isComposioConfigured,
  type ComposioToolDefinition,
  type ComposioToolResult,
} from "./client.js";

export interface AgentToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface AgentToolResult {
  content: string;
  isError?: boolean;
}

const DEFAULT_TOOLKITS = [
  "gmail",
  "googlecalendar",
  "github",
  "slack",
  "notion",
  "linear",
  "jira",
  "googledrive",
  "googlesheets",
];

let cachedTools: Map<string, ComposioToolDefinition> = new Map();
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60_000;

async function ensureToolCache(): Promise<void> {
  if (Date.now() - cacheTimestamp < CACHE_TTL_MS && cachedTools.size > 0) return;

  const toolkits = process.env.COMPOSIO_TOOLKITS
    ? process.env.COMPOSIO_TOOLKITS.split(",").map((t) => t.trim())
    : DEFAULT_TOOLKITS;

  const tools = await searchTools("", toolkits);
  cachedTools = new Map(tools.map((t) => [t.name, t]));
  cacheTimestamp = Date.now();
}

export async function getComposioToolDefinitions(): Promise<AgentToolDefinition[]> {
  if (!isComposioConfigured()) return [];

  await ensureToolCache();

  return Array.from(cachedTools.values()).map((tool) => ({
    name: tool.name,
    description: `[${tool.appName}] ${tool.description}`,
    parameters: {
      type: "object" as const,
      properties: tool.parameters,
    },
  }));
}

function deriveAppName(actionName: string): string {
  const first = actionName.split("_")[0];
  return first ? first.toLowerCase() : "unknown";
}

export async function executeComposioTool(
  toolName: string,
  params: Record<string, unknown>
): Promise<AgentToolResult> {
  if (!isComposioConfigured()) {
    return { content: "Composio is not configured.", isError: true };
  }

  const rawName = toolName.replace(/^composio_/, "");
  const cachedTool = cachedTools.get(rawName);
  const actionName = cachedTool?.actionName ?? rawName;
  const appName = cachedTool?.appName ?? deriveAppName(actionName);

  const result: ComposioToolResult = await executeTool(actionName, params, appName);

  if (!result.success) {
    return {
      content: `Tool execution failed: ${result.error ?? "Unknown error"}`,
      isError: true,
    };
  }

  const content =
    typeof result.data === "string"
      ? result.data
      : JSON.stringify(result.data, null, 2);

  return { content };
}

export function isComposioTool(toolName: string): boolean {
  return cachedTools.has(toolName) || toolName.startsWith("composio_");
}

/**
 * Dynamic tool discovery handler.
 * Called by the agent when it wants to find tools for a specific task.
 */
export async function discoverTools(
  query: string,
  appNames?: string[]
): Promise<AgentToolDefinition[]> {
  if (!isComposioConfigured()) return [];

  const tools = await searchTools(query, appNames);
  for (const t of tools) cachedTools.set(t.name, t);
  return tools.map((tool) => ({
    name: tool.name,
    description: `[${tool.appName}] ${tool.description}`,
    parameters: {
      type: "object" as const,
      properties: tool.parameters,
    },
  }));
}
