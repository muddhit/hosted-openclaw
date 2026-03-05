import { NextResponse } from "next/server";
import { getComposioClient, isComposioConfigured } from "@/lib/composio";
import { getAuthenticatedUser } from "@/lib/auth/user";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

    if (!isComposioConfigured()) {
      return NextResponse.json({ ok: false, configured: false });
    }

    const composio = getComposioClient();
    const userId = user.userId;
    const session = await composio.create(userId);

    return NextResponse.json({
      ok: true,
      configured: true,
      userId,
      mcp: {
        url: session.mcp.url,
        headers: session.mcp.headers,
      },
    });
  } catch (err) {
    console.error("[GET /api/composio/session] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
