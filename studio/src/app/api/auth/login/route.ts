import { NextResponse } from "next/server";
import { convexMutation, convexQuery } from "@/lib/convex";
import { verifyPassword } from "@/lib/auth/password";
import { attachAuthCookie } from "@/lib/auth/session";

export const runtime = "nodejs";

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json({ ok: false, error: "Email and password are required." }, { status: 400 });
    }

    const user = (await convexQuery("users:getByEmail", {
      email,
    })) as { _id: string; email: string; passwordHash: string } | null;

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ ok: false, error: "Invalid email or password." }, { status: 401 });
    }

    const sessionToken = (await convexMutation("users:createSession", {
      userId: user._id,
    })) as string;

    const response = NextResponse.json({ ok: true, user: { id: user._id, email: user.email } });
    return attachAuthCookie(response, sessionToken);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Login failed." },
      { status: 500 }
    );
  }
}
