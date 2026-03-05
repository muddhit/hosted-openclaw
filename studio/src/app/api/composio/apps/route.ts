import { NextResponse } from "next/server";
import { getComposioClient, isComposioConfigured } from "@/lib/composio";
import { getAuthenticatedUser } from "@/lib/auth/user";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

    if (!isComposioConfigured()) {
      return NextResponse.json({ ok: true, apps: [], configured: false });
    }

    const composio = getComposioClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await (composio.toolkits as any).getToolkits();

    const items: Record<string, unknown>[] = Array.isArray(result)
      ? result
      : ((result as Record<string, unknown>).items as Record<string, unknown>[]) ?? [];
    const apps = items.map((item) => ({
      slug: item.slug ?? item.name,
      name: item.name ?? item.slug,
      description: item.description ?? "",
      logo: item.logo ?? null,
      categories: item.categories ?? [],
    }));

    return NextResponse.json({ ok: true, apps, configured: true });
  } catch (err) {
    console.error("[GET /api/composio/apps] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
