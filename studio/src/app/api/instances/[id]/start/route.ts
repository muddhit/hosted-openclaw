import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCloudProvider } from "@/lib/providers";
import { getInstance, updateInstance } from "@/lib/instances";
import { getAuthenticatedUser } from "@/lib/auth/user";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser(_request);
    if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    const { id } = await context.params;
    const instance = await getInstance(user.userId, id);
    if (!instance) {
      return NextResponse.json({ ok: false, error: "Instance not found" }, { status: 404 });
    }

    const provider = getCloudProvider();
    await provider.startInstance(instance.appName, instance.machineId);
    const status = await provider.waitForInstanceState(instance.appName, instance.machineId, "started", 60);

    await updateInstance(user.userId, id, { status: status.state });

    return NextResponse.json({ ok: true, id, status: status.state });
  } catch (err) {
    console.error("[POST /api/instances/[id]/start] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
