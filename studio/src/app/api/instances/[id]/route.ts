import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCloudProvider } from "@/lib/providers";
import { getInstance, updateInstance, deleteInstance } from "@/lib/instances";
import { getAuthenticatedUser } from "@/lib/auth/user";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser(_request);
    if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    const { id } = await context.params;
    const instance = await getInstance(user.userId, id);
    if (!instance) {
      return NextResponse.json({ ok: false, error: "Instance not found" }, { status: 404 });
    }

    let { status } = instance;
    try {
      const provider = getCloudProvider();
      const live = await provider.getInstanceStatus(instance.appName, instance.machineId);
      status = live.state;
      if (status !== instance.status) await updateInstance(user.userId, id, { status });
    } catch { /* use cached */ }

    return NextResponse.json({
      ok: true,
      instance: {
        id: instance.id,
        appName: instance.appName,
        machineId: instance.machineId,
        volumeId: instance.volumeId,
        gatewayUrl: instance.gatewayUrl,
        gatewayToken: instance.gatewayToken,
        region: instance.region,
        status,
        createdAt: instance.createdAt,
        updatedAt: instance.updatedAt,
      },
    });
  } catch (err) {
    console.error("[GET /api/instances/[id]] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser(_request);
    if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    const { id } = await context.params;
    const instance = await getInstance(user.userId, id);
    if (!instance) {
      return NextResponse.json({ ok: false, error: "Instance not found" }, { status: 404 });
    }

    const provider = getCloudProvider();
    let snapshotId: string | undefined;

    if (instance.volumeId && provider.snapshotVolume) {
      try {
        const snap = await provider.snapshotVolume(instance.appName, instance.volumeId);
        snapshotId = snap.id;
        await updateInstance(user.userId, id, { lastSnapshotId: snapshotId });
        console.info(`[DELETE /api/instances/${id}] Volume snapshot created: ${snapshotId}`);
      } catch (err) {
        console.error(`[DELETE /api/instances/${id}] Snapshot failed (proceeding with destroy):`, err);
      }
    }

    try {
      await provider.destroyApp(instance.appName);
    } catch (err) {
      console.error(`[DELETE /api/instances/${id}] Fly cleanup error:`, err);
    }

    await deleteInstance(user.userId, id);
    return NextResponse.json({ ok: true, id, snapshotId });
  } catch (err) {
    console.error("[DELETE /api/instances/[id]] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
