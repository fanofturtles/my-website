import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const OWNER_USER = "turtlefun121";

// Create an account
export const signup = mutation({
  args: { username: v.string(), password: v.string() },
  handler: async (ctx, { username, password }) => {
    const clean = username.trim().toLowerCase();
    const existing = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("username"), clean))
      .first();
    if (existing) throw new Error("Username already taken!");
    await ctx.db.insert("users", {
      username: clean,
      password,
      color: clean === OWNER_USER ? "#faa61a" : "#ffffff",
      avatar: clean === OWNER_USER ? "🐢" : "😎",
      bio: clean === OWNER_USER ? "Server Owner" : "Just hanging out!",
    });
    return clean;
  },
});

// Log in
export const login = mutation({
  args: { username: v.string(), password: v.string() },
  handler: async (ctx, { username, password }) => {
    const clean = username.trim().toLowerCase();
    const user = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("username"), clean))
      .first();
    if (!user || user.password !== password) {
      throw new Error("Wrong username or password!");
    }
    return clean;
  },
});

// Get all user profiles (for avatars, name colors, and bios)
export const getProfiles = query({
  handler: async (ctx) => {
    const users = await ctx.db.query("users").collect();
    const map = {};
    for (const u of users) {
      map[u.username] = {
        color: u.color || (u.username === OWNER_USER ? "#faa61a" : "#ffffff"),
        avatar: u.avatar || (u.username === OWNER_USER ? "🐢" : "😎"),
        bio: u.bio || "",
        isOwner: u.username === OWNER_USER,
      };
    }
    return map;
  },
});

// Update user profile
export const updateProfile = mutation({
  args: { username: v.string(), color: v.string(), avatar: v.string(), bio: v.string() },
  handler: async (ctx, { username, color, avatar, bio }) => {
    const clean = username.trim().toLowerCase();
    const user = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("username"), clean))
      .first();
    if (!user) throw new Error("User not found");
    await ctx.db.patch(user._id, {
      color,
      avatar: avatar.trim() || "😎",
      bio: bio.slice(0, 80),
    });
  },
});

// Get latest 60 chat messages
export const getMessages = query({
  handler: async (ctx) => {
    const msgs = await ctx.db.query("messages").order("desc").take(60);
    return msgs.reverse();
  },
});

// Send a chat message
export const sendMessage = mutation({
  args: { username: v.string(), content: v.string() },
  handler: async (ctx, { username, content }) => {
    await ctx.db.insert("messages", { username: username.trim().toLowerCase(), content });
  },
});

// Owner power: Delete a single message
export const deleteMessage = mutation({
  args: { caller: v.string(), id: v.id("messages") },
  handler: async (ctx, { caller, id }) => {
    if (caller.trim().toLowerCase() !== OWNER_USER) {
      throw new Error("Only turtlefun121 can delete messages!");
    }
    await ctx.db.delete(id);
  },
});

// Owner power: Clear all chat messages
export const clearChat = mutation({
  args: { caller: v.string() },
  handler: async (ctx, { caller }) => {
    if (caller.trim().toLowerCase() !== OWNER_USER) {
      throw new Error("Only turtlefun121 can clear the chat!");
    }
    const all = await ctx.db.query("messages").collect();
    for (const m of all) {
      await ctx.db.delete(m._id);
    }
  },
});

// Get all shared drawing strokes
export const getStrokes = query({
  handler: async (ctx) => {
    return await ctx.db.query("strokes").collect();
  },
});

// Add a drawing stroke
export const addStroke = mutation({
  args: {
    x0: v.number(),
    y0: v.number(),
    x1: v.number(),
    y1: v.number(),
    color: v.string(),
    size: v.optional(v.number()),
  },
  handler: async (ctx, stroke) => {
    await ctx.db.insert("strokes", stroke);
  },
});

// Owner power: Clear the drawing board
export const clearBoard = mutation({
  args: { caller: v.string() },
  handler: async (ctx, { caller }) => {
    if (caller.trim().toLowerCase() !== OWNER_USER) {
      throw new Error("Only turtlefun121 can clear the drawing board!");
    }
    const all = await ctx.db.query("strokes").collect();
    for (const s of all) {
      await ctx.db.delete(s._id);
    }
  },
});
