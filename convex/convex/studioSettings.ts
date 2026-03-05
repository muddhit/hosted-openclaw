import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const get = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("studioSettings")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .first();
  },
});

export const set = mutation({
  args: {
    userId: v.id("users"),
    gatewayUrl: v.optional(v.string()),
    gatewayToken: v.optional(v.string()),
    focusedAgentId: v.optional(v.string()),
    preferences: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("studioSettings")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .first();

    const now = Date.now();
    const update: Record<string, unknown> = { updatedAt: now };

    if (args.gatewayUrl !== undefined) update.gatewayUrl = args.gatewayUrl;
    if (args.gatewayToken !== undefined) update.gatewayToken = args.gatewayToken;
    if (args.focusedAgentId !== undefined) update.focusedAgentId = args.focusedAgentId;
    if (args.preferences !== undefined) update.preferences = args.preferences;

    if (existing) {
      await ctx.db.patch(existing._id, update);
      return existing._id;
    }

    return await ctx.db.insert("studioSettings", {
      userId: args.userId,
      gatewayUrl: args.gatewayUrl,
      gatewayToken: args.gatewayToken,
      focusedAgentId: args.focusedAgentId,
      preferences: args.preferences,
      updatedAt: now,
    });
  },
});

export const patch = mutation({
  args: {
    userId: v.id("users"),
    updates: v.any(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("studioSettings")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .first();

    if (!existing) {
      return await ctx.db.insert("studioSettings", {
        userId: args.userId,
        ...args.updates,
        updatedAt: Date.now(),
      });
    }

    await ctx.db.patch(existing._id, {
      ...args.updates,
      updatedAt: Date.now(),
    });
    return existing._id;
  },
});
