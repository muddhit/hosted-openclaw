import { randomBytes, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCloudProvider } from "@/lib/providers";
import {
  createInstance,
  getAllInstances,
  getRestorableInstances,
  getInstance,
  updateInstance,
  type StoredInstance,
} from "@/lib/instances";
import { getAuthenticatedUser } from "@/lib/auth/user";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const region = typeof body.region === "string" ? body.region.trim() : "";
    const restoreFromInstanceId = typeof body.restoreFromInstanceId === "string" ? body.restoreFromInstanceId.trim() : "";
    const gatewayToken = randomBytes(32).toString("hex");
    const instanceId = randomUUID();

    const provider = getCloudProvider();

    const extraEnv: Record<string, string> = {};
    if (process.env.ANTHROPIC_API_KEY) extraEnv.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
    if (process.env.OPENAI_API_KEY) extraEnv.OPENAI_API_KEY = process.env.OPENAI_API_KEY;
    if (process.env.GEMINI_API_KEY) extraEnv.GEMINI_API_KEY = process.env.GEMINI_API_KEY;
    if (process.env.COMPOSIO_API_KEY) extraEnv.COMPOSIO_API_KEY = process.env.COMPOSIO_API_KEY;

    const origin = request.headers.get("origin") || request.headers.get("referer")?.replace(/\/+$/, "");
    if (origin) extraEnv.OPENCLAW_ALLOWED_ORIGINS = origin;

    let snapshotId: string | undefined;
    if (restoreFromInstanceId) {
      const source = await getInstance(user.userId, restoreFromInstanceId);
      if (source?.lastSnapshotId) {
        snapshotId = source.lastSnapshotId;
        console.info(`[POST /api/instances] Restoring from snapshot ${snapshotId} (instance ${restoreFromInstanceId})`);
      }
    }

    const result = await provider.provisionInstance({
      instanceId,
      region,
      gatewayToken,
      extraEnv,
      snapshotId,
    });

    const finalRegion = region || process.env.FLY_REGION || "iad";
    const now = new Date().toISOString();

    const instance: StoredInstance = {
      id: instanceId,
      appName: result.appName,
      machineId: result.machineId,
      volumeId: result.volumeId,
      region: finalRegion,
      status: "started",
      gatewayUrl: result.gatewayUrl,
      gatewayToken,
      createdAt: now,
      updatedAt: now,
    };

    await createInstance(user.userId, instance);

    return NextResponse.json({
      ok: true,
      instance: {
        id: instanceId,
        appName: result.appName,
        machineId: result.machineId,
        gatewayUrl: result.gatewayUrl,
        gatewayToken,
        region: finalRegion,
        status: "started",
        createdAt: now,
      },
    });
  } catch (err) {
    console.error("[POST /api/instances] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

    const flyConfigured = !!process.env.FLY_API_TOKEN?.trim();
    const instances = await getAllInstances(user.userId);
    const provider = (() => { try { return getCloudProvider(); } catch { return null; } })();

    const enriched = await Promise.all(
      instances.map(async (inst) => {
        let { status } = inst;
        if (provider) {
          try {
            const live = await provider.getInstanceStatus(inst.appName, inst.machineId);
            status = live.state;
            if (status !== inst.status) await updateInstance(user.userId, inst.id, { status });
          } catch { /* use cached */ }
        }
        return {
          id: inst.id,
          appName: inst.appName,
          gatewayUrl: inst.gatewayUrl,
          gatewayToken: inst.gatewayToken,
          region: inst.region,
          status,
          createdAt: inst.createdAt,
          updatedAt: inst.updatedAt,
        };
      }),
    );

    const restorable = (await getRestorableInstances(user.userId)).map((inst) => ({
      id: inst.id,
      appName: inst.appName,
      region: inst.region,
      snapshotId: inst.lastSnapshotId,
      destroyedAt: inst.updatedAt,
    }));

    return NextResponse.json({ ok: true, instances: enriched, restorable, flyConfigured });
  } catch (err) {
    console.error("[GET /api/instances] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
