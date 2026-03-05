"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Cloud, Loader2, Plus, Play, Square, Trash2, RefreshCw, Wrench, RotateCcw } from "lucide-react";
import { isLocalGatewayUrl } from "@/lib/gateway/local-gateway";

type InstanceStatus = "created" | "starting" | "started" | "stopping" | "stopped" | "suspended" | "destroying" | "destroyed" | "error";

type CloudInstance = {
  id: string;
  appName: string;
  gatewayUrl: string;
  gatewayToken: string;
  region: string;
  status: InstanceStatus | string;
  createdAt: string;
  updatedAt: string;
};

type RestorableInstance = {
  id: string;
  appName: string;
  region: string;
  snapshotId: string;
  destroyedAt: string;
};

type CloudInstancesPanelProps = {
  onSelectInstance: (gatewayUrl: string, token: string) => void;
  activeGatewayUrl?: string;
};

const STATUS_COLORS: Record<string, string> = {
  started: "bg-emerald-500",
  starting: "bg-amber-400 animate-pulse",
  stopped: "bg-amber-500",
  stopping: "bg-amber-400 animate-pulse",
  suspended: "bg-amber-500",
  error: "bg-red-500",
  created: "bg-zinc-400",
  destroying: "bg-red-400 animate-pulse",
  destroyed: "bg-zinc-400",
};

const STATUS_LABELS: Record<string, string> = {
  started: "Running",
  starting: "Starting…",
  stopped: "Sleeping",
  stopping: "Stopping…",
  suspended: "Suspended",
  created: "Created",
  destroying: "Destroying…",
  destroyed: "Destroyed",
  error: "Error",
};

const StatusDot = ({ status }: { status: string }) => (
  <span className={`inline-block h-2 w-2 rounded-full shrink-0 ${STATUS_COLORS[status] ?? "bg-zinc-400"}`} />
);

const StatusLabel = ({ status }: { status: string }) => (
  <span className="text-[11px] text-muted-foreground tabular-nums">
    {STATUS_LABELS[status] ?? status}
  </span>
);

export const CloudInstancesPanel = ({ onSelectInstance, activeGatewayUrl }: CloudInstancesPanelProps) => {
  const [instances, setInstances] = useState<CloudInstance[]>([]);
  const [restorable, setRestorable] = useState<RestorableInstance[]>([]);
  const [loading, setLoading] = useState(true);
  const [provisioning, setProvisioning] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flyConfigured, setFlyConfigured] = useState<boolean | null>(null);
  const didAutoSelect = useRef(false);

  const fetchInstances = useCallback(async () => {
    try {
      const res = await fetch("/api/instances");
      const data = await res.json();
      if (data.ok) {
        setInstances(data.instances ?? []);
        setRestorable(data.restorable ?? []);
        setFlyConfigured(data.flyConfigured ?? false);
      } else {
        if (data.error?.includes("FLY_API_TOKEN")) {
          setFlyConfigured(false);
        } else {
          setError(data.error ?? "Failed to load instances.");
        }
      }
    } catch {
      setFlyConfigured(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchInstances();
  }, [fetchInstances]);

  useEffect(() => {
    if (didAutoSelect.current) return;
    if (loading || instances.length === 0) return;
    if (activeGatewayUrl && !isLocalGatewayUrl(activeGatewayUrl)) return;
    const running = instances.find((i) => i.status === "started");
    if (!running) return;
    didAutoSelect.current = true;
    const wsUrl = running.gatewayUrl
      .replace(/^https:\/\//, "wss://")
      .replace(/^http:\/\//, "ws://");
    onSelectInstance(wsUrl, running.gatewayToken);
  }, [loading, instances, activeGatewayUrl, onSelectInstance]);

  const handleProvision = async () => {
    setProvisioning(true);
    setError(null);
    try {
      const res = await fetch("/api/instances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data.ok) {
        await fetchInstances();
      } else {
        setError(data.error ?? "Failed to create instance.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create instance.");
    } finally {
      setProvisioning(false);
    }
  };

  const handleRestore = async (restoreFromInstanceId: string) => {
    setRestoring(true);
    setError(null);
    try {
      const res = await fetch("/api/instances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restoreFromInstanceId }),
      });
      const data = await res.json();
      if (data.ok) {
        await fetchInstances();
      } else {
        setError(data.error ?? "Failed to restore instance.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to restore instance.");
    } finally {
      setRestoring(false);
    }
  };

  const handleStart = async (id: string) => {
    setActionBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/instances/${id}/start`, { method: "POST" });
      const data = await res.json();
      if (!data.ok) setError(data.error ?? "Failed to start instance.");
      await fetchInstances();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start instance.");
    } finally {
      setActionBusy(null);
    }
  };

  const handleStop = async (id: string) => {
    setActionBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/instances/${id}/stop`, { method: "POST" });
      const data = await res.json();
      if (!data.ok) setError(data.error ?? "Failed to stop instance.");
      await fetchInstances();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to stop instance.");
    } finally {
      setActionBusy(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Permanently destroy this Fly.io instance? This cannot be undone.")) return;
    setActionBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/instances/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!data.ok) setError(data.error ?? "Failed to destroy instance.");
      await fetchInstances();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to destroy instance.");
    } finally {
      setActionBusy(null);
    }
  };

  const handleRepair = async (id: string) => {
    setActionBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/instances/${id}/repair`, { method: "POST" });
      const data = await res.json();
      if (!data.ok) setError(data.error ?? "Failed to repair instance.");
      await fetchInstances();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to repair instance.");
    } finally {
      setActionBusy(null);
    }
  };

  const handleConnect = (instance: CloudInstance) => {
    const wsUrl = instance.gatewayUrl
      .replace(/^https:\/\//, "wss://")
      .replace(/^http:\/\//, "ws://");
    onSelectInstance(wsUrl, instance.gatewayToken);
  };

  const isActiveInstance = (instance: CloudInstance) => {
    if (!activeGatewayUrl) return false;
    const normalized = activeGatewayUrl
      .replace(/^wss:\/\//, "https://")
      .replace(/^ws:\/\//, "http://")
      .replace(/\/$/, "");
    const instanceNormalized = instance.gatewayUrl.replace(/\/$/, "");
    return normalized === instanceNormalized;
  };

  if (loading) {
    return (
      <div className="space-y-2">
        <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-muted-foreground">
          Cloud Instances
        </p>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading…
        </div>
      </div>
    );
  }

  if (flyConfigured === false) {
    return (
      <div className="space-y-2.5">
        <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-muted-foreground">
          Cloud Instances (Fly.io)
        </p>
        <div className="ui-input rounded-md px-3.5 py-3">
          <div className="space-y-2">
            <p className="text-sm text-foreground/85">
              Deploy an OpenClaw gateway on Fly.io with one click.
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Add <code className="font-mono text-[11px] text-foreground/70">FLY_API_TOKEN</code> to
              your Studio <code className="font-mono text-[11px] text-foreground/70">.env</code> file
              to enable cloud deployment.
            </p>
            <div className="pt-1 text-xs text-muted-foreground/80 space-y-1">
              <p className="font-mono text-[10px]">FLY_API_TOKEN=FlyV1 ...</p>
              <p className="font-mono text-[10px]">FLY_ORG=personal</p>
              <p className="font-mono text-[10px]">FLY_REGION=iad</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-muted-foreground">
          Cloud Instances (Fly.io)
        </p>
        <button
          type="button"
          className="ui-btn-icon h-6 w-6 shrink-0"
          onClick={() => { setLoading(true); void fetchInstances(); }}
          title="Refresh instances"
        >
          <RefreshCw className="h-3 w-3" />
        </button>
      </div>

      {error ? (
        <p className="ui-alert-danger rounded-md px-3 py-2 text-xs">{error}</p>
      ) : null}

      {instances.length > 0 ? (
        <div className="space-y-2">
          {instances.map((instance) => {
            const isActive = isActiveInstance(instance);
            const busy = actionBusy === instance.id;
            const canStart = instance.status === "stopped" || instance.status === "suspended";
            const canStop = instance.status === "started";
            const canConnect = instance.status === "started";

            return (
              <div
                key={instance.id}
                className={`ui-card rounded-md px-3.5 py-3 transition-all ${isActive ? "ring-1 ring-[color:var(--accent)]" : ""}`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[color:var(--accent)]/10">
                    <Cloud className="h-4 w-4 text-[color:var(--accent)]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground truncate">{instance.appName}</p>
                    <p className="text-[11px] text-muted-foreground font-mono truncate">
                      {instance.gatewayUrl}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <StatusDot status={instance.status} />
                      <StatusLabel status={instance.status} />
                    </div>
                    <span className="text-[10px] text-muted-foreground uppercase tabular-nums">
                      {instance.region}
                    </span>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  {canConnect ? (
                    <button
                      type="button"
                      className={`ui-btn-primary h-8 flex-1 px-3 text-[11px] font-semibold tracking-[0.04em] ${isActive ? "!bg-emerald-600 hover:!bg-emerald-700" : ""}`}
                      onClick={() => handleConnect(instance)}
                      disabled={busy}
                    >
                      {isActive ? "Connected" : "Connect"}
                    </button>
                  ) : null}
                  {canStart ? (
                    <button
                      type="button"
                      className="ui-btn-secondary h-8 px-2.5 text-[11px] font-medium"
                      onClick={() => void handleStart(instance.id)}
                      disabled={busy}
                      title="Start instance"
                    >
                      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                      <span className="ml-1">Start</span>
                    </button>
                  ) : null}
                  {canStop ? (
                    <button
                      type="button"
                      className="ui-btn-secondary h-8 px-2.5 text-[11px] font-medium"
                      onClick={() => void handleStop(instance.id)}
                      disabled={busy}
                      title="Stop instance"
                    >
                      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Square className="h-3.5 w-3.5" />}
                      <span className="ml-1">Stop</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="ui-btn-secondary h-8 w-8 shrink-0 px-0"
                    onClick={() => void handleRepair(instance.id)}
                    disabled={busy}
                    title="Repair instance config (stops, patches, restarts)"
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wrench className="h-3.5 w-3.5 text-amber-500" />}
                  </button>
                  <button
                    type="button"
                    className="ui-btn-secondary h-8 w-8 shrink-0 px-0"
                    onClick={() => void handleDelete(instance.id)}
                    disabled={busy}
                    title="Destroy instance"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-500" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {restorable.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
            Restore from Previous
          </h4>
          {restorable.map((snap) => (
            <div
              key={snap.id}
              className="flex items-center justify-between rounded-md border px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">{snap.appName}</p>
                <p className="text-[10px] text-muted-foreground">
                  {snap.region} &middot; destroyed {new Date(snap.destroyedAt).toLocaleDateString()}
                </p>
              </div>
              <button
                type="button"
                className="ui-btn-secondary flex h-8 items-center gap-1.5 px-3 text-[11px] font-medium"
                onClick={() => void handleRestore(snap.id)}
                disabled={restoring || provisioning}
                title="Deploy new instance with this snapshot's data"
              >
                {restoring ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RotateCcw className="h-3 w-3" />
                )}
                Restore
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        className="ui-btn-secondary flex h-10 w-full items-center justify-center gap-2 px-4 text-xs font-semibold tracking-[0.04em] disabled:cursor-not-allowed disabled:opacity-60"
        onClick={() => void handleProvision()}
        disabled={provisioning || restoring}
      >
        {provisioning ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Deploying on Fly.io…
          </>
        ) : (
          <>
            <Plus className="h-3.5 w-3.5" />
            Deploy New Cloud Instance
          </>
        )}
      </button>
      {(provisioning || restoring) ? (
        <p className="text-[11px] text-muted-foreground text-center">
          {restoring
            ? "Restoring from snapshot… This typically takes 30–90 seconds."
            : "This typically takes 30–90 seconds. Creating app, volume, and machine on Fly.io…"}
        </p>
      ) : null}
    </div>
  );
};
