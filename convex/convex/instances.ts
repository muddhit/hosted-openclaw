import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const getAll = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("instances")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .collect();
  },
});

export const getById = query({
  args: { userId: v.id("users"), instanceId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("instances")
      .withIndex("by_user_instanceId", (q) =>
        q.eq("userId", args.userId).eq("instanceId", args.instanceId)
      )
      .first();
  },
});

export const create = mutation({
  args: {
    userId: v.id("users"),
    instanceId: v.string(),
    appName: v.string(),
    machineId: v.string(),
    volumeId: v.string(),
    region: v.string(),
    status: v.string(),
    gatewayUrl: v.string(),
    gatewayToken: v.string(),
    createdAt: v.string(),
    updatedAt: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("instances", args);
  },
});

export const update = mutation({
  args: {
    userId: v.id("users"),
    instanceId: v.string(),
    status: v.optional(v.string()),
    lastSnapshotId: v.optional(v.string()),
    updatedAt: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("instances")
      .withIndex("by_user_instanceId", (q) =>
        q.eq("userId", args.userId).eq("instanceId", args.instanceId)
      )
      .first();
    if (!existing) return null;

    const patch: Record<string, unknown> = { updatedAt: args.updatedAt };
    if (args.status !== undefined) patch.status = args.status;
    if (args.lastSnapshotId !== undefined) patch.lastSnapshotId = args.lastSnapshotId;

    await ctx.db.patch(existing._id, patch);
    return existing._id;
  },
});

export const markDestroyed = mutation({
  args: { userId: v.id("users"), instanceId: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("instances")
      .withIndex("by_user_instanceId", (q) =>
        q.eq("userId", args.userId).eq("instanceId", args.instanceId)
      )
      .first();
    if (!existing) return false;

    await ctx.db.patch(existing._id, {
      status: "destroyed",
      updatedAt: new Date().toISOString(),
    });
    return true;
  },
});
