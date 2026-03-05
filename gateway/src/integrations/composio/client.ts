/**
 * Composio client singleton for the Gateway.
 * Provides access to Composio's tool discovery and execution API.
 */

export interface ComposioConfig {
  apiKey: string;
  baseUrl?: string;
}

export interface ComposioToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  appName: string;
  actionName: string;
}

export interface ComposioToolResult {
  success: boolean;
  data?: unknown;
  error?: string;
}

const DEFAULT_BASE_URL = "https://backend.composio.dev/api/v2";

let config: ComposioConfig | null = null;

export function initComposio(opts: ComposioConfig): void {
  config = opts;
}

function getConfig(): ComposioConfig {
  if (!config) {
    const apiKey = process.env.COMPOSIO_API_KEY;
    if (!apiKey) {
      throw new Error(
        "COMPOSIO_API_KEY is required. Set it as an environment variable or call initComposio()."
      );
    }
    config = {
      apiKey,
      baseUrl: process.env.COMPOSIO_BASE_URL || DEFAULT_BASE_URL,
    };
  }
  return config;
}

async function composioFetch(
  path: string,
  opts: { method?: string; body?: unknown } = {}
): Promise<unknown> {
  const cfg = getConfig();
  const url = `${cfg.baseUrl ?? DEFAULT_BASE_URL}${path}`;
  const res = await fetch(url, {
    method: opts.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": cfg.apiKey,
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Composio API error ${res.status}: ${text}`);
  }

  return res.json();
}

export async function searchTools(query: string, appNames?: string[]): Promise<ComposioToolDefinition[]> {
  const params = new URLSearchParams();
  if (query) params.set("search", query);
  if (appNames?.length) params.set("apps", appNames.join(","));
  params.set("limit", "50");
  const result = (await composioFetch(`/actions?${params}`)) as {
    items?: Array<{
      name: string;
      description: string;
      parameters: Record<string, unknown>;
      appName: string;
    }>;
  };
  return (result.items ?? []).map((item) => ({
    name: item.name,
    description: item.description,
    parameters: (item.parameters?.properties ?? item.parameters ?? {}) as Record<string, unknown>,
    appName: item.appName,
    actionName: item.name,
  }));
}

const DEFAULT_ENTITY_ID = "openclaw-user";

export async function executeTool(
  actionName: string,
  params: Record<string, unknown>,
  appName?: string,
  connectedAccountId?: string
): Promise<ComposioToolResult> {
  try {
    const body: Record<string, unknown> = {
      input: params,
      entityId: DEFAULT_ENTITY_ID,
    };
    if (appName) {
      body.appName = appName;
    }
    if (connectedAccountId) {
      body.connectedAccountId = connectedAccountId;
    }
    const result = (await composioFetch(`/actions/${encodeURIComponent(actionName)}/execute`, {
      method: "POST",
      body,
    })) as { successfull?: boolean; successful?: boolean; data?: unknown; error?: string; message?: string };
    const ok = result.successfull ?? result.successful ?? true;
    return {
      success: ok,
      data: result.data,
      error: ok ? undefined : (result.error ?? result.message),
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown Composio execution error",
    };
  }
}

export async function listConnectedAccounts(): Promise<
  Array<{ id: string; appName: string; status: string }>
> {
  const cfg = getConfig();
  const url = `https://backend.composio.dev/api/v3/connected_accounts?user_id=${encodeURIComponent(DEFAULT_ENTITY_ID)}`;
  const res = await fetch(url, {
    headers: { "x-api-key": cfg.apiKey, "Content-Type": "application/json" },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Composio API error ${res.status}: ${text}`);
  }
  const result = (await res.json()) as {
    items?: Array<{
      id: string;
      toolkit?: { slug?: string };
      status?: string;
    }>;
  };
  return (result.items ?? []).map((item) => ({
    id: item.id,
    appName: item.toolkit?.slug ?? "unknown",
    status: (item.status ?? "unknown").toLowerCase() === "active" ? "active" : (item.status ?? "unknown"),
  }));
}

export async function getToolkits(): Promise<
  Array<{ name: string; description: string; toolCount: number }>
> {
  const result = (await composioFetch("/toolkits")) as {
    items?: Array<{ name: string; description: string; toolCount: number }>;
  };
  return result.items ?? [];
}

export function isComposioConfigured(): boolean {
  return !!process.env.COMPOSIO_API_KEY || !!config;
}
