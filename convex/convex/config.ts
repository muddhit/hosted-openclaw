import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const get = query({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    const entry = await ctx.db
      .query("config")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
    return entry?.value ?? null;
  },
});

export const getAll = query({
  args: {},
  handler: async (ctx) => {
    const entries = await ctx.db.query("config").collect();
    const result: Record<string, unknown> = {};
    for (const entry of entries) {
      result[entry.key] = entry.value;
    }
    return result;
  },
});

export const set = mutation({
  args: {
    key: v.string(),
    value: v.any(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("config")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: args.value,
        updatedAt: Date.now(),
      });
      return existing._id;
    }

    return await ctx.db.insert("config", {
      key: args.key,
      value: args.value,
      updatedAt: Date.now(),
    });
  },
});

export const setBatch = mutation({
  args: {
    entries: v.array(
      v.object({
        key: v.string(),
        value: v.any(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    for (const entry of args.entries) {
      const existing = await ctx.db
        .query("config")
        .withIndex("by_key", (q) => q.eq("key", entry.key))
        .first();

      if (existing) {
        await ctx.db.patch(existing._id, {
          value: entry.value,
          updatedAt: now,
        });
      } else {
        await ctx.db.insert("config", {
          key: entry.key,
          value: entry.value,
          updatedAt: now,
        });
      }
    }
  },
});

export const remove = mutation({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    const entry = await ctx.db
      .query("config")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
    if (entry) {
      await ctx.db.delete(entry._id);
    }
  },
});
