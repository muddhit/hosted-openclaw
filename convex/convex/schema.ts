import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    email: v.string(),
    passwordHash: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_email", ["email"]),

  authSessions: defineTable({
    token: v.string(),
    userId: v.id("users"),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_userId", ["userId"]),

  sessions: defineTable({
    userId: v.optional(v.id("users")),
    sessionKey: v.string(),
    sessionId: v.string(),
    agentId: v.optional(v.string()),
    storePath: v.optional(v.string()),
    metadata: v.optional(v.any()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_sessionKey", ["sessionKey"])
    .index("by_agentId", ["agentId"]),

  messages: defineTable({
    userId: v.optional(v.id("users")),
    sessionId: v.string(),
    role: v.string(),
    content: v.any(),
    metadata: v.optional(v.any()),
    timestamp: v.number(),
    sequenceNum: v.number(),
  })
    .index("by_user_session_seq", ["userId", "sessionId", "sequenceNum"])
    .index("by_session_seq", ["sessionId", "sequenceNum"])
    .index("by_session_time", ["sessionId", "timestamp"]),

  config: defineTable({
    key: v.string(),
    value: v.any(),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  credentials: defineTable({
    channelType: v.string(),
    credentialKey: v.string(),
    encryptedValue: v.string(),
    updatedAt: v.number(),
  })
    .index("by_channel_key", ["channelType", "credentialKey"])
    .index("by_channelType", ["channelType"]),

  usage: defineTable({
    sessionId: v.string(),
    provider: v.string(),
    model: v.string(),
    tokensIn: v.number(),
    tokensOut: v.number(),
    cost: v.optional(v.number()),
    timestamp: v.number(),
  })
    .index("by_session", ["sessionId"])
    .index("by_timestamp", ["timestamp"])
    .index("by_provider", ["provider", "timestamp"]),

  studioSettings: defineTable({
    userId: v.optional(v.union(v.id("users"), v.string())),
    gatewayUrl: v.optional(v.string()),
    gatewayToken: v.optional(v.string()),
    focusedAgentId: v.optional(v.string()),
    preferences: v.optional(v.any()),
    updatedAt: v.number(),
  }).index("by_userId", ["userId"]),

  instances: defineTable({
    userId: v.optional(v.id("users")),
    instanceId: v.string(),
    appName: v.string(),
    machineId: v.string(),
    volumeId: v.string(),
    region: v.string(),
    status: v.string(),
    gatewayUrl: v.string(),
    gatewayToken: v.string(),
    lastSnapshotId: v.optional(v.string()),
    createdAt: v.string(),
    updatedAt: v.string(),
  })
    .index("by_instanceId", ["instanceId"])
    .index("by_userId", ["userId"])
    .index("by_user_instanceId", ["userId", "instanceId"]),
});
