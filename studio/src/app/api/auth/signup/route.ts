import { NextResponse } from "next/server";
import { convexMutation, convexQuery } from "@/lib/convex";
import { hashPassword } from "@/lib/auth/password";
import { attachAuthCookie } from "@/lib/auth/session";

export const runtime = "nodejs";

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !email.includes("@")) {
      return NextResponse.json({ ok: false, error: "A valid email is required." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const existing = (await convexQuery("users:getByEmail", {
      email,
    })) as { _id: string } | null;
    if (existing) {
      return NextResponse.json({ ok: false, error: "Email already exists." }, { status: 409 });
    }

    const user = (await convexMutation("users:signUp", {
      email,
      passwordHash: hashPassword(password),
    })) as { _id: string; email: string } | null;

    if (!user?._id) {
      return NextResponse.json({ ok: false, error: "Failed to create user." }, { status: 500 });
    }

    const sessionToken = (await convexMutation("users:createSession", {
      userId: user._id,
    })) as string;

    const response = NextResponse.json({ ok: true, user: { id: user._id, email: user.email } });
    return attachAuthCookie(response, sessionToken);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Signup failed." },
      { status: 500 }
    );
  }
}
