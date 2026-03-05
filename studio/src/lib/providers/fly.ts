import type {
  CloudProvider,
  InstanceConfig,
  InstanceStatus,
  MachineStatus,
  ProvisionResult,
} from "./types";

const FLY_API_BASE = "https://api.machines.dev";

function getFlyConfig() {
  const token = process.env.FLY_API_TOKEN?.trim();
  if (!token) throw new Error("Missing FLY_API_TOKEN env var");
  const org = process.env.FLY_ORG?.trim() || "personal";
  const defaultRegion = process.env.FLY_REGION?.trim() || "iad";
  const image = process.env.OPENCLAW_IMAGE?.trim() || "alpine/openclaw:latest";
  return { token, org, defaultRegion, image };
}

type FlyRequestInit = {
  method: string;
  path: string;
  body?: unknown;
  params?: Record<string, string>;
};

class FlyApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public responseBody: string,
  ) {
    super(message);
    this.name = "FlyApiError";
  }
}

async function flyFetch<T = unknown>(opts: FlyRequestInit): Promise<T> {
  const { token } = getFlyConfig();
  const url = new URL(`${FLY_API_BASE}${opts.path}`);
  if (opts.params) {
    for (const [k, v] of Object.entries(opts.params)) url.searchParams.set(k, v);
  }
  const res = await fetch(url.toString(), {
    method: opts.method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new FlyApiError(`Fly API ${opts.method} ${opts.path} returned ${res.status}: ${text}`, res.status, text);
  }
  const text = await res.text();
  if (!text) return {} as T;
  return JSON.parse(text) as T;
}

type FlyMachine = {
  id: string;
  name: string;
  state: string;
  region: string;
  instance_id: string;
  created_at: string;
  updated_at: string;
};

type FlyVolume = { id: string; name: string; state: string; size_gb: number; region: string };

function mapFlyState(flyState: string): InstanceStatus {
  const map: Record<string, InstanceStatus> = {
    created: "created", starting: "starting", started: "started",
    stopping: "stopping", stopped: "stopped", suspended: "suspended",
    replacing: "destroying", destroying: "destroying", destroyed: "destroyed",
  };
  return map[flyState] ?? "error";
}

async function createApp(appName: string) {
  const { org } = getFlyConfig();
  return flyFetch({ method: "POST", path: "/v1/apps", body: { app_name: appName, org_slug: org } });
}

async function deleteApp(appName: string) {
  try { await flyFetch({ method: "DELETE", path: `/v1/apps/${appName}` }); }
  catch (err) { if (err instanceof FlyApiError && err.status === 404) return; throw err; }
}

async function allocateIps(appName: string) {
  const { token } = getFlyConfig();
  const query = `mutation($input: AllocateIPAddressInput!) { allocateIpAddress(input: $input) { ipAddress { id address type } } }`;
  for (const type of ["shared_v4", "v6"]) {
    const res = await fetch("https://api.fly.io/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables: { input: { appId: appName, type } } }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new FlyApiError(`Fly GraphQL allocateIpAddress (${type}) failed: ${res.status}`, res.status, text);
    }
  }
}

async function createVolume(appName: string, name: string, region: string, sizeGb: number, snapshotId?: string) {
  const body: Record<string, unknown> = { name, region, size_gb: sizeGb, encrypted: true };
  if (snapshotId) body.snapshot_id = snapshotId;
  return flyFetch<FlyVolume>({
    method: "POST", path: `/v1/apps/${appName}/volumes`,
    body,
  });
}

type FlySnapshot = { id: string; status: string; created_at: string; size: number };

async function snapshotVolume(appName: string, volumeId: string): Promise<FlySnapshot> {
  return flyFetch<FlySnapshot>({
    method: "POST", path: `/v1/apps/${appName}/volumes/${volumeId}/snapshots`,
  });
}

async function listSnapshots(appName: string, volumeId: string): Promise<FlySnapshot[]> {
  return flyFetch<FlySnapshot[]>({
    method: "GET", path: `/v1/apps/${appName}/volumes/${volumeId}/snapshots`,
  });
}

function buildBootstrapScript(port: number): string {
  const patchScript = [
    `const fs=require("fs"), p="/data/openclaw.json";`,
    `const token=process.env.OPENCLAW_GATEWAY_TOKEN||"";`,
    `const allowedOrigins=process.env.OPENCLAW_ALLOWED_ORIGINS||"";`,
    `let c={}; try{c=JSON.parse(fs.readFileSync(p,"utf8"))}catch{}`,
    `if(!c.gateway)c.gateway={};`,
    `if(!c.gateway.controlUi)c.gateway.controlUi={};`,
    `c.gateway.controlUi.dangerouslyDisableDeviceAuth=true;`,
    `if(allowedOrigins){c.gateway.controlUi.allowedOrigins=allowedOrigins.split(",");}`,
    `if(token){if(!c.gateway.auth)c.gateway.auth={};c.gateway.auth.token=token;}`,
    `fs.mkdirSync(require("path").dirname(p),{recursive:true});`,
    `fs.writeFileSync(p,JSON.stringify(c,null,2));`,
  ].join(" ");
  return [
    `node -e '${patchScript}'`,
    `exec node dist/index.js gateway --allow-unconfigured --port ${port} --bind lan`,
  ].join(" && ");
}

async function createMachine(opts: {
  appName: string; region: string; volumeId: string;
  gatewayToken: string; instanceId: string; extraEnv?: Record<string, string>;
}) {
  const { image } = getFlyConfig();
  const INTERNAL_PORT = 3000;
  return flyFetch<FlyMachine>({
    method: "POST", path: `/v1/apps/${opts.appName}/machines`,
    body: {
      name: `gw-${opts.instanceId.slice(0, 8)}`,
      region: opts.region,
      config: {
        image,
        env: {
          NODE_ENV: "production", OPENCLAW_PREFER_PNPM: "1",
          OPENCLAW_GATEWAY_TOKEN: opts.gatewayToken,
          OPENCLAW_STATE_DIR: "/data", NODE_OPTIONS: "--max-old-space-size=1536",
          ...opts.extraEnv,
        },
        init: { cmd: ["sh", "-c", buildBootstrapScript(INTERNAL_PORT)] },
        guest: { cpu_kind: "shared", cpus: 2, memory_mb: 2048 },
        mounts: [{ volume: opts.volumeId, path: "/data" }],
        services: [{
          protocol: "tcp", internal_port: INTERNAL_PORT,
          ports: [{ port: 443, handlers: ["tls", "http"] }, { port: 80, handlers: ["http"], force_https: true }],
          concurrency: { type: "requests", soft_limit: 50, hard_limit: 100 },
          autostart: true, autostop: "off",
        }],
        checks: { "gateway-health": { type: "http", port: INTERNAL_PORT, method: "GET", path: "/health", interval: "30s", timeout: "5s", grace_period: "10s" } },
        restart: { policy: "on-failure", max_retries: 3 },
        metadata: { instance_id: opts.instanceId, managed_by: "openclaw-studio" },
      },
    },
  });
}

async function getMachine(appName: string, machineId: string) {
  return flyFetch<FlyMachine>({ method: "GET", path: `/v1/apps/${appName}/machines/${machineId}` });
}

async function waitForState(appName: string, machineId: string, state: string, totalTimeoutSeconds = 60) {
  const MAX_PER_CALL = 60;
  let remaining = totalTimeoutSeconds;
  const current = await getMachine(appName, machineId);
  while (remaining > 0) {
    const chunk = Math.min(remaining, MAX_PER_CALL);
    try {
      const params: Record<string, string> = { state, timeout: String(chunk) };
      if (current.instance_id) params.instance_id = current.instance_id;
      await flyFetch({ method: "GET", path: `/v1/apps/${appName}/machines/${machineId}/wait`, params });
      return getMachine(appName, machineId);
    } catch (err) {
      if (err instanceof FlyApiError && err.status === 408) { remaining -= chunk; if (remaining <= 0) throw err; continue; }
      throw err;
    }
  }
  return getMachine(appName, machineId);
}

function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)); }
function makeAppName(instanceId: string) { return `oc-${instanceId.replace(/[^a-z0-9]/gi, "").slice(0, 12).toLowerCase()}`; }
function gatewayUrl(appName: string) { return `https://${appName}.fly.dev`; }
function toMachineStatus(m: FlyMachine): MachineStatus {
  return { id: m.id, state: mapFlyState(m.state), region: m.region, createdAt: m.created_at, updatedAt: m.updated_at };
}

export function createFlyProvider(): CloudProvider {
  return {
    async provisionInstance(config: InstanceConfig): Promise<ProvisionResult> {
      const { defaultRegion } = getFlyConfig();
      const region = config.region || defaultRegion;
      const appName = makeAppName(config.instanceId);
      await createApp(appName);
      await sleep(2000);
      try {
        await allocateIps(appName);
        const volume = await createVolume(appName, "data", region, config.volumeSizeGb ?? 1, config.snapshotId);
        const machine = await createMachine({ appName, region, volumeId: volume.id, gatewayToken: config.gatewayToken, instanceId: config.instanceId, extraEnv: config.extraEnv });
        await waitForState(appName, machine.id, "started", 120);
        return { appName, machineId: machine.id, volumeId: volume.id, gatewayUrl: gatewayUrl(appName) };
      } catch (err) {
        try { await deleteApp(appName); } catch { /* cleanup */ }
        throw err;
      }
    },
    async startInstance(appName, machineId) { await flyFetch({ method: "POST", path: `/v1/apps/${appName}/machines/${machineId}/start` }); },
    async stopInstance(appName, machineId) { await flyFetch({ method: "POST", path: `/v1/apps/${appName}/machines/${machineId}/stop` }); },
    async destroyApp(appName) { await deleteApp(appName); },
    async snapshotVolume(appName, volumeId) {
      const snap = await snapshotVolume(appName, volumeId);
      return { id: snap.id };
    },
    async getInstanceStatus(appName, machineId) { return toMachineStatus(await getMachine(appName, machineId)); },
    async waitForInstanceState(appName, machineId, desiredState, timeoutSeconds = 60) {
      const flyStateMap: Record<string, string> = { started: "started", stopped: "stopped", suspended: "suspended", destroyed: "destroyed" };
      return toMachineStatus(await waitForState(appName, machineId, flyStateMap[desiredState] ?? "started", timeoutSeconds));
    },
  };
}

export { FlyApiError };
