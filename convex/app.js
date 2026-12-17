import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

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
    await ctx.db.insert("users", { username: clean, password });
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

// Get latest 50 chat messages
export const getMessages = query({
  handler: async (ctx) => {
    const msgs = await ctx.db.query("messages").order("desc").take(50);
    return msgs.reverse();
  },
});

// Send a chat message
export const sendMessage = mutation({
  args: { username: v.string(), content: v.string() },
  handler: async (ctx, { username, content }) => {
    await ctx.db.insert("messages", { username, content });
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
  args: { x0: v.number(), y0: v.number(), x1: v.number(), y1: v.number(), color: v.string() },
  handler: async (ctx, stroke) => {
    await ctx.db.insert("strokes", stroke);
  },
});

// Clear the drawing board
export const clearBoard = mutation({
  handler: async (ctx) => {
    const all = await ctx.db.query("strokes").collect();
    for (const s of all) {
      await ctx.db.delete(s._id);
    }
  },
});
