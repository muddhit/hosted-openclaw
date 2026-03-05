import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const getByKey = query({
  args: { userId: v.optional(v.id("users")), sessionKey: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_sessionKey", (q) => q.eq("sessionKey", args.sessionKey))
      .first();
    if (!session) return null;
    if (args.userId && session.userId !== args.userId) return null;
    return session;
  },
});

export const list = query({
  args: { userId: v.optional(v.id("users")) },
  handler: async (ctx, args) => {
    if (args.userId) {
      return await ctx.db
        .query("sessions")
        .withIndex("by_userId", (q) => q.eq("userId", args.userId))
        .collect();
    }
    return await ctx.db.query("sessions").collect();
  },
});

export const listByAgent = query({
  args: { agentId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("sessions")
      .withIndex("by_agentId", (q) => q.eq("agentId", args.agentId))
      .collect();
  },
});

export const upsert = mutation({
  args: {
    userId: v.optional(v.id("users")),
    sessionKey: v.string(),
    sessionId: v.string(),
    agentId: v.optional(v.string()),
    storePath: v.optional(v.string()),
    metadata: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("sessions")
      .withIndex("by_sessionKey", (q) => q.eq("sessionKey", args.sessionKey))
      .first();

    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        userId: args.userId ?? existing.userId,
        sessionId: args.sessionId,
        agentId: args.agentId,
        storePath: args.storePath,
        metadata: args.metadata,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("sessions", {
      userId: args.userId,
      sessionKey: args.sessionKey,
      sessionId: args.sessionId,
      agentId: args.agentId,
      storePath: args.storePath,
      metadata: args.metadata,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const remove = mutation({
  args: { userId: v.optional(v.id("users")), sessionKey: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_sessionKey", (q) => q.eq("sessionKey", args.sessionKey))
      .first();
    if (session && (!args.userId || session.userId === args.userId)) {
      await ctx.db.delete(session._id);
    }
  },
});

export const updateMetadata = mutation({
  args: {
    userId: v.optional(v.id("users")),
    sessionKey: v.string(),
    metadata: v.any(),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_sessionKey", (q) => q.eq("sessionKey", args.sessionKey))
      .first();
    if (session && (!args.userId || session.userId === args.userId)) {
      await ctx.db.patch(session._id, {
        metadata: args.metadata,
        updatedAt: Date.now(),
      });
    }
  },
});
