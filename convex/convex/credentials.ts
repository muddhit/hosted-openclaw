import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const get = query({
  args: {
    channelType: v.string(),
    credentialKey: v.string(),
  },
  handler: async (ctx, args) => {
    const entry = await ctx.db
      .query("credentials")
      .withIndex("by_channel_key", (q) =>
        q.eq("channelType", args.channelType).eq("credentialKey", args.credentialKey)
      )
      .first();
    return entry?.encryptedValue ?? null;
  },
});

export const listByChannel = query({
  args: { channelType: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("credentials")
      .withIndex("by_channelType", (q) => q.eq("channelType", args.channelType))
      .collect();
  },
});

export const set = mutation({
  args: {
    channelType: v.string(),
    credentialKey: v.string(),
    encryptedValue: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("credentials")
      .withIndex("by_channel_key", (q) =>
        q.eq("channelType", args.channelType).eq("credentialKey", args.credentialKey)
      )
      .first();

    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        encryptedValue: args.encryptedValue,
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("credentials", {
      channelType: args.channelType,
      credentialKey: args.credentialKey,
      encryptedValue: args.encryptedValue,
      updatedAt: now,
    });
  },
});

export const remove = mutation({
  args: {
    channelType: v.string(),
    credentialKey: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("credentials")
      .withIndex("by_channel_key", (q) =>
        q.eq("channelType", args.channelType).eq("credentialKey", args.credentialKey)
      )
      .first();
    if (existing) {
      await ctx.db.delete(existing._id);
    }
  },
});

export const removeByChannel = mutation({
  args: { channelType: v.string() },
  handler: async (ctx, args) => {
    const entries = await ctx.db
      .query("credentials")
      .withIndex("by_channelType", (q) => q.eq("channelType", args.channelType))
      .collect();
    for (const entry of entries) {
      await ctx.db.delete(entry._id);
    }
    return entries.length;
  },
});
