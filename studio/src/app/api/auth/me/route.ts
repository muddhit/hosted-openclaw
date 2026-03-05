import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/user";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ ok: false, user: null }, { status: 401 });
    return NextResponse.json({
      ok: true,
      user: { id: user.userId, email: user.email },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Auth check failed." },
      { status: 500 }
    );
  }
}
