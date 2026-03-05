import { Type } from "@sinclair/typebox";
import {
  isComposioConfigured,
  getComposioToolDefinitions,
  executeComposioTool,
  discoverTools,
} from "../../integrations/composio/index.js";
import { type AnyAgentTool, jsonResult, readStringParam } from "./common.js";

const ACTIONS = ["list_tools", "discover", "execute"] as const;

const ComposioToolSchema = Type.Object({
  action: Type.Union(ACTIONS.map((a) => Type.Literal(a))),
  query: Type.Optional(
    Type.String({ description: "Search query for discovering relevant tools" }),
  ),
  apps: Type.Optional(
    Type.Array(Type.String(), { description: "App names to filter (e.g. gmail, github)" }),
  ),
  tool_name: Type.Optional(
    Type.String({ description: "Composio tool name to execute (from list_tools or discover)" }),
  ),
  tool_params: Type.Optional(
    Type.Object({}, { additionalProperties: true, description: "Parameters to pass to the tool" }),
  ),
});

export function createComposioTool(): AnyAgentTool | null {
  if (!isComposioConfigured()) return null;

  return {
    label: "Composio Integrations",
    name: "composio",
    description:
      'Access third-party app integrations (Gmail, GitHub, Slack, Calendar, Notion, etc.) via Composio. Actions: "list_tools" lists available tools, "discover" searches for relevant tools by query, "execute" runs a specific tool by name with parameters.',
    parameters: ComposioToolSchema,
    execute: async (_toolCallId, args) => {
      const params = args as Record<string, unknown>;
      const action = readStringParam(params, "action", { required: true });

      if (action === "list_tools") {
        const tools = await getComposioToolDefinitions();
        if (tools.length === 0) {
          return jsonResult({
            tools: [],
            message: "No integrations configured. Connect apps via the Studio Integrations panel.",
          });
        }
        return jsonResult({
          tools: tools.map((t) => ({ name: t.name, description: t.description })),
          count: tools.length,
        });
      }

      if (action === "discover") {
        const query = readStringParam(params, "query", { required: true });
        const apps = Array.isArray(params.apps)
          ? (params.apps as unknown[]).filter((a): a is string => typeof a === "string")
          : undefined;
        const tools = await discoverTools(query, apps);
        return jsonResult({
          tools: tools.map((t) => ({
            name: t.name,
            description: t.description,
            parameters: t.parameters,
          })),
          count: tools.length,
        });
      }

      if (action === "execute") {
        const toolName = readStringParam(params, "tool_name", { required: true });
        const toolParams =
          params.tool_params && typeof params.tool_params === "object"
            ? (params.tool_params as Record<string, unknown>)
            : {};
        const result = await executeComposioTool(toolName, toolParams);
        if (result.isError) {
          return jsonResult({ success: false, error: result.content });
        }
        return jsonResult({ success: true, output: result.content });
      }

      return jsonResult({ error: `Unknown action: ${action}` });
    },
  };
}
