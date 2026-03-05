"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Eye, EyeOff, ExternalLink, Trash2, Hash } from "lucide-react";
import type { GatewayClient } from "@/lib/gateway/GatewayClient";

type GatewayConfigSnapshot = {
  config?: Record<string, unknown>;
  hash?: string;
  exists?: boolean;
};

type SlackConfig = {
  enabled?: boolean;
  botToken?: string;
  appToken?: string;
  mode?: string;
};

function maskToken(token?: string): string | undefined {
  if (!token || token.length < 8) return undefined;
  return `${token.slice(0, 6)}…${token.slice(-4)}`;
}

function extractSlackConfig(config?: Record<string, unknown>): SlackConfig | null {
  if (!config) return null;
  const channels = config.channels as Record<string, unknown> | undefined;
  if (!channels) return null;
  const slack = channels.slack as SlackConfig | undefined;
  return slack ?? null;
}

type SlackBotPanelProps = {
  client: GatewayClient;
  status: string;
};

export function SlackBotPanel({ client, status }: SlackBotPanelProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [slackConfig, setSlackConfig] = useState<SlackConfig | null>(null);
  const [configHash, setConfigHash] = useState<string | undefined>();
  const [configExists, setConfigExists] = useState<boolean | undefined>();

  const [showForm, setShowForm] = useState(false);
  const [botToken, setBotToken] = useState("");
  const [appToken, setAppToken] = useState("");
  const [showBotToken, setShowBotToken] = useState(false);
  const [showAppToken, setShowAppToken] = useState(false);

  const isConnected = status === "connected";
  const isConfigured = !!slackConfig?.botToken && !!slackConfig?.appToken;

  const fetchConfig = useCallback(async () => {
    if (!isConnected) return;
    try {
      const snapshot = await client.call<GatewayConfigSnapshot>("config.get", {});
      setSlackConfig(extractSlackConfig(snapshot.config));
      setConfigHash(snapshot.hash);
      setConfigExists(snapshot.exists);
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
    }
  }, [client, isConnected]);

  useEffect(() => {
    void fetchConfig();
  }, [fetchConfig]);

  async function handleSave() {
    if (!botToken.trim() || !appToken.trim()) {
      setError("Both tokens are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let hash = configHash;
      if (!hash && configExists !== false) {
        const snap = await client.call<GatewayConfigSnapshot>("config.get", {});
        hash = snap.hash;
      }
      const patch = {
        channels: {
          slack: {
            enabled: true,
            botToken: botToken.trim(),
            appToken: appToken.trim(),
            mode: "socket",
          },
        },
      };
      const payload: Record<string, unknown> = { raw: JSON.stringify(patch, null, 2) };
      if (hash) payload.baseHash = hash;
      await client.call("config.patch", payload);
      setBotToken("");
      setAppToken("");
      setShowBotToken(false);
      setShowAppToken(false);
      setShowForm(false);
      await fetchConfig();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    setRemoving(true);
    setError(null);
    try {
      let hash = configHash;
      if (!hash && configExists !== false) {
        const snap = await client.call<GatewayConfigSnapshot>("config.get", {});
        hash = snap.hash;
      }
      const patch = {
        channels: {
          slack: {
            enabled: false,
            botToken: null,
            appToken: null,
          },
        },
      };
      const payload: Record<string, unknown> = { raw: JSON.stringify(patch, null, 2) };
      if (hash) payload.baseHash = hash;
      await client.call("config.patch", payload);
      await fetchConfig();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove.");
    } finally {
      setRemoving(false);
    }
  }

  if (!isConnected) return null;

  if (loading) {
    return (
      <div className="space-y-2">
        <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-muted-foreground">
          Slack Bot
        </p>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading…
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-muted-foreground">
          Slack Bot (Native)
        </p>
        {isConfigured && (
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-[10px] text-muted-foreground">Connected</span>
          </div>
        )}
      </div>

      {error ? (
        <p className="ui-alert-danger rounded-md px-3 py-2 text-xs">{error}</p>
      ) : null}

      {isConfigured && !showForm ? (
        <div className="space-y-1.5">
          <div className="ui-card rounded-md px-3 py-2.5">
            <div className="flex items-center gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#4A154B]/15">
                <Hash className="h-3.5 w-3.5 text-[#4A154B] dark:text-purple-300" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">Slack Workspace</p>
                <div className="mt-1 space-y-0.5">
                  {slackConfig?.botToken && (
                    <p className="text-[10px] text-muted-foreground font-mono">
                      Bot: {maskToken(slackConfig.botToken)}
                    </p>
                  )}
                  {slackConfig?.appToken && (
                    <p className="text-[10px] text-muted-foreground font-mono">
                      App: {maskToken(slackConfig.appToken)}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="ui-btn-icon h-6 w-6 shrink-0 text-red-400 hover:text-red-500"
                onClick={() => void handleRemove()}
                disabled={removing}
                title="Remove Slack bot"
              >
                {removing ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Trash2 className="h-3 w-3" />
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            onClick={() => {
              setShowForm(true);
              setBotToken("");
              setAppToken("");
            }}
          >
            Update tokens
          </button>
        </div>
      ) : null}

      {showForm || !isConfigured ? (
        <div className="space-y-2.5">
          <div className="ui-input rounded-md px-3.5 py-3">
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-mono font-semibold text-muted-foreground tracking-[0.04em] mb-1">
                  Bot User OAuth Token
                </label>
                <div className="relative">
                  <input
                    type={showBotToken ? "text" : "password"}
                    className="ui-input h-8 w-full rounded-md px-3 pr-8 text-xs font-mono"
                    placeholder="xoxb-..."
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowBotToken(!showBotToken)}
                  >
                    {showBotToken ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </button>
                </div>
                <p className="mt-0.5 text-[10px] text-muted-foreground/70">
                  OAuth &amp; Permissions → Bot User OAuth Token
                </p>
              </div>

              <div>
                <label className="block text-[10px] font-mono font-semibold text-muted-foreground tracking-[0.04em] mb-1">
                  App-Level Token
                </label>
                <div className="relative">
                  <input
                    type={showAppToken ? "text" : "password"}
                    className="ui-input h-8 w-full rounded-md px-3 pr-8 text-xs font-mono"
                    placeholder="xapp-..."
                    value={appToken}
                    onChange={(e) => setAppToken(e.target.value)}
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowAppToken(!showAppToken)}
                  >
                    {showAppToken ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </button>
                </div>
                <p className="mt-0.5 text-[10px] text-muted-foreground/70">
                  Socket Mode → App-Level Token (connections:write scope)
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="ui-btn-secondary flex h-8 flex-1 items-center justify-center gap-2 px-4 text-xs font-semibold tracking-[0.04em]"
              onClick={() => void handleSave()}
              disabled={saving || !botToken.trim() || !appToken.trim()}
            >
              {saving ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : null}
              {isConfigured ? "Update" : "Connect Slack"}
            </button>
            {isConfigured && showForm && (
              <button
                type="button"
                className="text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            )}
          </div>

          <div className="space-y-1.5 pt-1">
            <p className="text-[10px] text-muted-foreground/80 leading-relaxed">
              OpenClaw connects to Slack via Socket Mode — no public webhook needed.
            </p>
            <details className="group">
              <summary className="text-[10px] text-muted-foreground/80 cursor-pointer hover:text-muted-foreground select-none">
                Setup instructions
              </summary>
              <ol className="mt-1.5 text-[10px] text-muted-foreground/70 space-y-1 list-decimal list-inside pl-0.5">
                <li>
                  Create or select an app at{" "}
                  <a
                    href="https://api.slack.com/apps"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[color:var(--accent)] hover:underline"
                  >
                    api.slack.com/apps
                  </a>
                </li>
                <li>
                  Enable <strong>Socket Mode</strong> and generate an App-Level Token with{" "}
                  <code className="font-mono text-foreground/60">connections:write</code>
                </li>
                <li>
                  Add bot scopes:{" "}
                  <code className="font-mono text-foreground/60">chat:write</code>,{" "}
                  <code className="font-mono text-foreground/60">app_mentions:read</code>,{" "}
                  <code className="font-mono text-foreground/60">channels:history</code>,{" "}
                  <code className="font-mono text-foreground/60">im:history</code>
                </li>
                <li>Install to your workspace and copy the Bot token</li>
                <li>
                  Subscribe to events:{" "}
                  <code className="font-mono text-foreground/60">message.im</code>,{" "}
                  <code className="font-mono text-foreground/60">app_mention</code>
                </li>
              </ol>
            </details>
            <a
              href="https://docs.openclaw.ai/channels/slack"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[10px] text-[color:var(--accent)] hover:underline"
            >
              Full setup guide <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
