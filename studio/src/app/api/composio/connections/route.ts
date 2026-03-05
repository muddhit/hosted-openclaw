import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getComposioClient, isComposioConfigured } from "@/lib/composio";
import { getAuthenticatedUser } from "@/lib/auth/user";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

    if (!isComposioConfigured()) {
      return NextResponse.json({ ok: true, connections: [], configured: false });
    }

    const composio = getComposioClient();
    const result = await composio.connectedAccounts.list({
      userIds: [user.userId],
    });

    const connections = (result.items ?? []).map(
      (item: { id: string; toolkit?: { slug?: string }; status?: string; createdAt?: string; updatedAt?: string }) => ({
        id: item.id,
        appName: item.toolkit?.slug ?? "unknown",
        status: item.status ?? "unknown",
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      }),
    );

    return NextResponse.json({ ok: true, connections, configured: true });
  } catch (err) {
    console.error("[GET /api/composio/connections] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

async function resolveAuthConfigId(composio: ReturnType<typeof getComposioClient>, toolkit: string): Promise<string> {
  const existing = await composio.authConfigs.list({ toolkit });
  if (existing.items.length > 0) {
    const managed = existing.items.find((c: { isComposioManaged?: boolean }) => c.isComposioManaged);
    return (managed ?? existing.items[0]).id;
  }
  const created = await composio.authConfigs.create(toolkit);
  return created.id;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

    if (!isComposioConfigured()) {
      return NextResponse.json(
        { ok: false, error: "COMPOSIO_API_KEY not configured" },
        { status: 400 },
      );
    }

    const body = (await request.json()) as { appName?: string; redirectUrl?: string };
    const appName = body.appName?.trim();
    if (!appName) {
      return NextResponse.json(
        { ok: false, error: "appName is required" },
        { status: 400 },
      );
    }

    const composio = getComposioClient();
    const authConfigId = await resolveAuthConfigId(composio, appName);
    const connectionRequest = await composio.connectedAccounts.link(
      user.userId,
      authConfigId,
      { callbackUrl: body.redirectUrl || undefined },
    );

    return NextResponse.json({
      ok: true,
      connectionId: connectionRequest.id,
      redirectUrl: connectionRequest.redirectUrl,
      status: connectionRequest.status,
    });
  } catch (err) {
    console.error("[POST /api/composio/connections] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
