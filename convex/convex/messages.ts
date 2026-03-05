import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const append = mutation({
  args: {
    userId: v.optional(v.id("users")),
    sessionId: v.string(),
    role: v.string(),
    content: v.any(),
    metadata: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const latest = args.userId
      ? await ctx.db
          .query("messages")
          .withIndex("by_user_session_seq", (q) =>
            q.eq("userId", args.userId).eq("sessionId", args.sessionId)
          )
          .order("desc")
          .first()
      : await ctx.db
          .query("messages")
          .withIndex("by_session_seq", (q) => q.eq("sessionId", args.sessionId))
          .order("desc")
          .first();

    const sequenceNum = latest ? latest.sequenceNum + 1 : 0;

    return await ctx.db.insert("messages", {
      userId: args.userId,
      sessionId: args.sessionId,
      role: args.role,
      content: args.content,
      metadata: args.metadata,
      timestamp: Date.now(),
      sequenceNum,
    });
  },
});

export const appendBatch = mutation({
  args: {
    userId: v.optional(v.id("users")),
    sessionId: v.string(),
    messages: v.array(
      v.object({
        role: v.string(),
        content: v.any(),
        metadata: v.optional(v.any()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const latest = args.userId
      ? await ctx.db
          .query("messages")
          .withIndex("by_user_session_seq", (q) =>
            q.eq("userId", args.userId).eq("sessionId", args.sessionId)
          )
          .order("desc")
          .first()
      : await ctx.db
          .query("messages")
          .withIndex("by_session_seq", (q) => q.eq("sessionId", args.sessionId))
          .order("desc")
          .first();

    let sequenceNum = latest ? latest.sequenceNum + 1 : 0;
    const now = Date.now();
    const ids = [];

    for (const msg of args.messages) {
      const id = await ctx.db.insert("messages", {
        userId: args.userId,
        sessionId: args.sessionId,
        role: msg.role,
        content: msg.content,
        metadata: msg.metadata,
        timestamp: now,
        sequenceNum,
      });
      ids.push(id);
      sequenceNum++;
    }

    return ids;
  },
});

export const getTranscript = query({
  args: {
    userId: v.optional(v.id("users")),
    sessionId: v.string(),
    limit: v.optional(v.number()),
    afterSequence: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let q = args.userId
      ? ctx.db
          .query("messages")
          .withIndex("by_user_session_seq", (q) => {
            const base = q.eq("userId", args.userId!).eq("sessionId", args.sessionId);
            if (args.afterSequence !== undefined) {
              return base.gt("sequenceNum", args.afterSequence);
            }
            return base;
          })
          .order("asc")
      : ctx.db
          .query("messages")
          .withIndex("by_session_seq", (q) => {
            const base = q.eq("sessionId", args.sessionId);
            if (args.afterSequence !== undefined) {
              return base.gt("sequenceNum", args.afterSequence);
            }
            return base;
          })
          .order("asc");

    if (args.limit) {
      return await q.take(args.limit);
    }
    return await q.collect();
  },
});

export const getLatest = query({
  args: {
    userId: v.optional(v.id("users")),
    sessionId: v.string(),
    count: v.number(),
  },
  handler: async (ctx, args) => {
    const messages = args.userId
      ? await ctx.db
          .query("messages")
          .withIndex("by_user_session_seq", (q) =>
            q.eq("userId", args.userId!).eq("sessionId", args.sessionId)
          )
          .order("desc")
          .take(args.count)
      : await ctx.db
          .query("messages")
          .withIndex("by_session_seq", (q) => q.eq("sessionId", args.sessionId))
          .order("desc")
          .take(args.count);

    return messages.reverse();
  },
});

export const getCount = query({
  args: { userId: v.optional(v.id("users")), sessionId: v.string() },
  handler: async (ctx, args) => {
    const messages = args.userId
      ? await ctx.db
          .query("messages")
          .withIndex("by_user_session_seq", (q) =>
            q.eq("userId", args.userId!).eq("sessionId", args.sessionId)
          )
          .collect()
      : await ctx.db
          .query("messages")
          .withIndex("by_session_seq", (q) => q.eq("sessionId", args.sessionId))
          .collect();
    return messages.length;
  },
});

export const clearSession = mutation({
  args: { userId: v.optional(v.id("users")), sessionId: v.string() },
  handler: async (ctx, args) => {
    const messages = args.userId
      ? await ctx.db
          .query("messages")
          .withIndex("by_user_session_seq", (q) =>
            q.eq("userId", args.userId!).eq("sessionId", args.sessionId)
          )
          .collect()
      : await ctx.db
          .query("messages")
          .withIndex("by_session_seq", (q) => q.eq("sessionId", args.sessionId))
          .collect();

    for (const msg of messages) {
      await ctx.db.delete(msg._id);
    }

    return messages.length;
  },
});

export const compact = mutation({
  args: {
    userId: v.optional(v.id("users")),
    sessionId: v.string(),
    summaryContent: v.any(),
    keepAfterSequence: v.number(),
  },
  handler: async (ctx, args) => {
    const toDelete = args.userId
      ? await ctx.db
          .query("messages")
          .withIndex("by_user_session_seq", (q) =>
            q
              .eq("userId", args.userId!)
              .eq("sessionId", args.sessionId)
              .lte("sequenceNum", args.keepAfterSequence)
          )
          .collect()
      : await ctx.db
          .query("messages")
          .withIndex("by_session_seq", (q) =>
            q.eq("sessionId", args.sessionId).lte("sequenceNum", args.keepAfterSequence)
          )
          .collect();

    for (const msg of toDelete) {
      await ctx.db.delete(msg._id);
    }

    await ctx.db.insert("messages", {
      userId: args.userId,
      sessionId: args.sessionId,
      role: "system",
      content: args.summaryContent,
      metadata: { type: "compaction" },
      timestamp: Date.now(),
      sequenceNum: 0,
    });

    return toDelete.length;
  },
});
