import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const log = mutation({
  args: {
    sessionId: v.string(),
    provider: v.string(),
    model: v.string(),
    tokensIn: v.number(),
    tokensOut: v.number(),
    cost: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("usage", {
      sessionId: args.sessionId,
      provider: args.provider,
      model: args.model,
      tokensIn: args.tokensIn,
      tokensOut: args.tokensOut,
      cost: args.cost,
      timestamp: Date.now(),
    });
  },
});

export const getBySession = query({
  args: {
    sessionId: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let q = ctx.db
      .query("usage")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .order("desc");

    if (args.limit) {
      return await q.take(args.limit);
    }
    return await q.collect();
  },
});

export const getByTimeRange = query({
  args: {
    startTime: v.number(),
    endTime: v.number(),
    provider: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (args.provider) {
      return await ctx.db
        .query("usage")
        .withIndex("by_provider", (q) =>
          q.eq("provider", args.provider!).gte("timestamp", args.startTime).lte("timestamp", args.endTime)
        )
        .collect();
    }
    return await ctx.db
      .query("usage")
      .withIndex("by_timestamp", (q) =>
        q.gte("timestamp", args.startTime).lte("timestamp", args.endTime)
      )
      .collect();
  },
});

export const getSummary = query({
  args: {
    startTime: v.number(),
    endTime: v.number(),
  },
  handler: async (ctx, args) => {
    const entries = await ctx.db
      .query("usage")
      .withIndex("by_timestamp", (q) =>
        q.gte("timestamp", args.startTime).lte("timestamp", args.endTime)
      )
      .collect();

    const byProvider: Record<string, { tokensIn: number; tokensOut: number; cost: number; count: number }> = {};
    let totalCost = 0;
    let totalTokensIn = 0;
    let totalTokensOut = 0;

    for (const entry of entries) {
      if (!byProvider[entry.provider]) {
        byProvider[entry.provider] = { tokensIn: 0, tokensOut: 0, cost: 0, count: 0 };
      }
      byProvider[entry.provider].tokensIn += entry.tokensIn;
      byProvider[entry.provider].tokensOut += entry.tokensOut;
      byProvider[entry.provider].cost += entry.cost ?? 0;
      byProvider[entry.provider].count++;
      totalCost += entry.cost ?? 0;
      totalTokensIn += entry.tokensIn;
      totalTokensOut += entry.tokensOut;
    }

    return { byProvider, totalCost, totalTokensIn, totalTokensOut, entryCount: entries.length };
  },
});
