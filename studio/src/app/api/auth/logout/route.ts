import { NextResponse } from "next/server";
import { clearAuthCookie, getAuthTokenFromRequest } from "@/lib/auth/session";
import { convexMutation } from "@/lib/convex";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const token = getAuthTokenFromRequest(request);
    if (token) {
      await convexMutation("users:deleteSession", { token });
    }
    return clearAuthCookie(NextResponse.json({ ok: true }));
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Logout failed." },
      { status: 500 }
    );
  }
}
