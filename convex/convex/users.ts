import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const DEFAULT_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const generateSessionToken = (): string =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random()
    .toString(36)
    .slice(2)}`;

export const getByEmail = query({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    return await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
  },
});

export const getBySessionToken = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const now = Date.now();
    const session = await ctx.db
      .query("authSessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .first();
    if (!session) return null;
    if (session.expiresAt <= now) return null;
    const user = await ctx.db.get(session.userId);
    if (!user) return null;
    return { user, session };
  },
});

export const signUp = mutation({
  args: {
    email: v.string(),
    passwordHash: v.string(),
  },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    const existing = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    if (existing) {
      throw new Error("Email is already registered.");
    }
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      email,
      passwordHash: args.passwordHash,
      createdAt: now,
      updatedAt: now,
    });
    return await ctx.db.get(userId);
  },
});

export const createSession = mutation({
  args: {
    userId: v.id("users"),
    ttlMs: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const ttlMs = args.ttlMs ?? DEFAULT_SESSION_TTL_MS;
    const token = generateSessionToken();
    await ctx.db.insert("authSessions", {
      token,
      userId: args.userId,
      createdAt: now,
      expiresAt: now + ttlMs,
    });
    return token;
  },
});

export const deleteSession = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("authSessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .first();
    if (!session) return false;
    await ctx.db.delete(session._id);
    return true;
  },
});
