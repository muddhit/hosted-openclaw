"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Unplug, RefreshCw, ExternalLink, Puzzle, Search } from "lucide-react";

type ComposioConnection = {
  id: string;
  appName: string;
  status: string;
  createdAt?: string;
};

type ComposioApp = {
  slug: string;
  name: string;
  description: string;
  logo: string | null;
  categories: string[];
};

type McpInfo = {
  url: string;
  headers: Record<string, string>;
};

type IntegrationsPanelProps = {
  onMcpReady?: (mcp: McpInfo) => void;
};

const CONNECTION_STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-500",
  initiated: "bg-amber-400 animate-pulse",
  expired: "bg-red-500",
  failed: "bg-red-500",
};

const POPULAR_APPS = [
  "github", "gmail", "slack", "google-calendar", "notion",
  "linear", "jira", "trello", "discord", "google-drive",
  "google-sheets", "asana", "airtable", "hubspot", "salesforce",
];

export const IntegrationsPanel = ({ onMcpReady }: IntegrationsPanelProps) => {
  const [connections, setConnections] = useState<ComposioConnection[]>([]);
  const [apps, setApps] = useState<ComposioApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAppPicker, setShowAppPicker] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchConnections = useCallback(async () => {
    try {
      const res = await fetch("/api/composio/connections");
      const data = await res.json();
      if (data.ok) {
        setConnections(data.connections ?? []);
        setConfigured(data.configured ?? false);
      } else {
        setConfigured(false);
      }
    } catch {
      setConfigured(false);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSession = useCallback(async () => {
    try {
      const res = await fetch("/api/composio/session");
      const data = await res.json();
      if (data.ok && data.mcp && onMcpReady) {
        onMcpReady(data.mcp);
      }
    } catch {
      // session fetch is best-effort
    }
  }, [onMcpReady]);

  const fetchApps = useCallback(async () => {
    try {
      const res = await fetch("/api/composio/apps");
      const data = await res.json();
      if (data.ok) {
        setApps(data.apps ?? []);
      }
    } catch {
      // best-effort
    }
  }, []);

  useEffect(() => {
    void fetchConnections();
    void fetchSession();
  }, [fetchConnections, fetchSession]);

  const handleConnect = async (appSlug: string) => {
    setConnecting(appSlug);
    setError(null);
    try {
      const origin = window.location.origin;
      const res = await fetch("/api/composio/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appName: appSlug,
          redirectUrl: `${origin}?composio_connected=${appSlug}`,
        }),
      });
      const data = await res.json();
      if (data.ok && data.redirectUrl) {
        window.open(data.redirectUrl, "_blank", "noopener,noreferrer");
        setShowAppPicker(false);
        setTimeout(() => void fetchConnections(), 5000);
      } else {
        setError(data.error ?? "Failed to initiate connection.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect.");
    } finally {
      setConnecting(null);
    }
  };

  const handleShowApps = async () => {
    setShowAppPicker(true);
    if (apps.length === 0) {
      await fetchApps();
    }
  };

  const connectedAppNames = new Set(connections.map((c) => c.appName.toLowerCase()));
  const filteredApps = apps.length > 0
    ? apps.filter(
        (a) =>
          !connectedAppNames.has(a.slug.toLowerCase()) &&
          (a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            a.slug.toLowerCase().includes(searchTerm.toLowerCase())),
      )
    : POPULAR_APPS.filter(
        (slug) =>
          !connectedAppNames.has(slug) &&
          slug.includes(searchTerm.toLowerCase()),
      ).map((slug) => ({ slug, name: slug.replace(/-/g, " "), description: "", logo: null, categories: [] }));

  if (loading) {
    return (
      <div className="space-y-2">
        <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-muted-foreground">
          Integrations
        </p>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading…
        </div>
      </div>
    );
  }

  if (configured === false) {
    return (
      <div className="space-y-2.5">
        <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-muted-foreground">
          Integrations (Composio)
        </p>
        <div className="ui-input rounded-md px-3.5 py-3">
          <div className="space-y-2">
            <p className="text-sm text-foreground/85">
              Connect third-party apps (GitHub, Slack, Gmail, etc.) to your agent.
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Add <code className="font-mono text-[11px] text-foreground/70">COMPOSIO_API_KEY</code> to
              your Studio <code className="font-mono text-[11px] text-foreground/70">.env.local</code> file
              to enable integrations.
            </p>
            <div className="pt-1 text-xs text-muted-foreground/80 space-y-1">
              <p className="font-mono text-[10px]">COMPOSIO_API_KEY=your-api-key</p>
            </div>
            <a
              href="https://app.composio.dev/settings"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-[color:var(--accent)] hover:underline pt-1"
            >
              Get your API key <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-muted-foreground">
          Integrations (Composio)
        </p>
        <button
          type="button"
          className="ui-btn-icon h-6 w-6 shrink-0"
          onClick={() => { setLoading(true); void fetchConnections(); }}
          title="Refresh connections"
        >
          <RefreshCw className="h-3 w-3" />
        </button>
      </div>

      {error ? (
        <p className="ui-alert-danger rounded-md px-3 py-2 text-xs">{error}</p>
      ) : null}

      {connections.length > 0 ? (
        <div className="space-y-1.5">
          {connections.map((conn) => (
            <div
              key={conn.id}
              className="ui-card flex items-center gap-3 rounded-md px-3 py-2.5"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[color:var(--accent)]/10">
                <Puzzle className="h-3.5 w-3.5 text-[color:var(--accent)]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground capitalize">
                  {conn.appName.replace(/-/g, " ")}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${CONNECTION_STATUS_COLORS[conn.status] ?? "bg-zinc-400"}`}
                />
                <span className="text-[10px] text-muted-foreground capitalize">
                  {conn.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No integrations connected yet.</p>
      )}

      {showAppPicker ? (
        <div className="space-y-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              className="ui-input h-8 w-full rounded-md pl-8 pr-3 text-xs"
              placeholder="Search apps…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              autoFocus
            />
          </div>
          <div className="max-h-48 overflow-y-auto space-y-1">
            {filteredApps.slice(0, 20).map((app) => {
              const slug = typeof app === "string" ? app : app.slug;
              const name = typeof app === "string" ? app : app.name;
              const isBusy = connecting === slug;
              return (
                <button
                  key={slug}
                  type="button"
                  className="ui-card flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors hover:bg-[color:var(--accent)]/5"
                  onClick={() => void handleConnect(slug)}
                  disabled={!!connecting}
                >
                  <Puzzle className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="flex-1 text-xs font-medium capitalize truncate">
                    {String(name).replace(/-/g, " ")}
                  </span>
                  {isBusy ? (
                    <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                  ) : (
                    <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                  )}
                </button>
              );
            })}
            {filteredApps.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">No matching apps found.</p>
            ) : null}
          </div>
          <button
            type="button"
            className="text-xs text-muted-foreground hover:text-foreground"
            onClick={() => { setShowAppPicker(false); setSearchTerm(""); }}
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="ui-btn-secondary flex h-9 w-full items-center justify-center gap-2 px-4 text-xs font-semibold tracking-[0.04em]"
          onClick={() => void handleShowApps()}
        >
          <Plus className="h-3.5 w-3.5" />
          Add Integration
        </button>
      )}
    </div>
  );
};
