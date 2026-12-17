import { mutation, query, internalMutation } from "./_generated/server";
import { v } from "convex/values";

const ROOT_OWNER = "turtlefun121";

function getEffectiveRole(user) {
  if (!user) return "member";
  if (user.username === ROOT_OWNER) return "owner";
  return user.role || "member";
}

export const setUserRole = mutation({
  args: { caller: v.string(), targetUsername: v.string(), newRole: v.string() },
  handler: async (ctx, { caller, targetUsername, newRole }) => {
    const callerUser = await ctx.db.query("users").filter((q) => q.eq(q.field("username"), caller.trim().toLowerCase())).first();
    if (getEffectiveRole(callerUser) !== "owner") throw new Error("Only Owners can change roles!");
    const target = await ctx.db.query("users").filter((q) => q.eq(q.field("username"), targetUsername.trim().toLowerCase())).first();
    if (!target) throw new Error("User not found!");
    if (target.username === ROOT_OWNER && newRole !== "owner") throw new Error("Cannot demote root owner!");
    await ctx.db.patch(target._id, { role: newRole });
  },
});


// Add the exact words you want blocked inside quotes below
const BANNED_WORDS = [
  "swearword1", "swearword2", "profanity1", "profanity2"
];

function filterProfanity(text) {
  let clean = text;
  for (const word of BANNED_WORDS) {
    const regex = new RegExp(`\\b${word}\\w*\\b`, "gi");
    clean = clean.replace(regex, (match) => "*".repeat(match.length));
  }
  return clean;
}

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
      role: clean === ROOT_OWNER ? "owner" : "member",
      color: clean === ROOT_OWNER ? "#faa61a" : "#ffffff",
      avatar: clean === ROOT_OWNER ? "👑" : "😀",
      bio: clean === ROOT_OWNER ? "Server Owner" : "Just hanging out!",
    });
    return clean;
  },
});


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

export const getProfiles = query({
  handler: async (ctx) => {
    const users = await ctx.db.query("users").collect();
    const map = {};
    for (const u of users) {
      const role = getEffectiveRole(u);
      map[u.username] = {
        color: u.color || (role === "owner" ? "#faa61a" : "#ffffff"),
        avatar: u.avatar || (role === "owner" ? "👑" : "😀"),
        bio: u.bio || "",
        role,
        isOwner: role === "owner",
        isAdmin: role === "owner" || role === "admin",
        isMod: role === "owner" || role === "admin" || role === "moderator",
      };
    }
    return map;
  },
});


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
      bio: filterProfanity(bio.slice(0, 80)),
    });
  },
});

export const getMessages = query({
  args: { room: v.optional(v.string()) },
  handler: async (ctx, { room }) => {
    const targetRoom = room || "general";
    const all = await ctx.db.query("messages").order("desc").take(200);
    const filtered = all.filter((m) =>
      targetRoom === "general" ? !m.room || m.room === "general" : m.room === targetRoom
    );
    return filtered.slice(0, 60).reverse();
  },
});

export const sendMessage = mutation({
  args: {
    username: v.string(),
    content: v.string(),
    image: v.optional(v.string()),
    room: v.optional(v.string()),
  },
  handler: async (ctx, { username, content, image, room }) => {
    // 👇 PASTE THESE 7 LINES HERE:
    if (room && room.startsWith("dm:")) {
      const cleanUser = username.trim().toLowerCase();
      const parts = room.split(":");
      if (parts[1] !== cleanUser && parts[2] !== cleanUser) {
        throw new Error("Read-only mode: you are not a participant in this DM!");
      }
    }

    await ctx.db.insert("messages", {
      username: username.trim().toLowerCase(),
      content: filterProfanity(content),
      image,
      room: room || "general",
    });
  },
});



export const deleteMessage = mutation({
  args: { caller: v.string(), id: v.id("messages") },
  handler: async (ctx, { caller, id }) => {
    const msg = await ctx.db.get(id);
    if (!msg) return;
    const cleanCaller = caller.trim().toLowerCase();
    const user = await ctx.db.query("users").filter((q) => q.eq(q.field("username"), cleanCaller)).first();
    const isStaff = ["owner", "admin", "moderator"].includes(getEffectiveRole(user));
    if (!isStaff && msg.username !== cleanCaller) {
      throw new Error("You can only delete your own messages!");
    }
    await ctx.db.delete(id);
  },
});

export const clearChat = mutation({
  args: { caller: v.string(), room: v.optional(v.string()) },
  handler: async (ctx, { caller, room }) => {
    const user = await ctx.db.query("users").filter((q) => q.eq(q.field("username"), caller.trim().toLowerCase())).first();
    const role = getEffectiveRole(user);
    if (role !== "owner" && role !== "admin") {
      throw new Error("Only Owners and Admins can clear the chat!");
    }
    const targetRoom = room || "general";
    const all = await ctx.db.query("messages").collect();
    for (const m of all) {
      const inRoom = targetRoom === "general" ? !m.room || m.room === "general" : m.room === targetRoom;
      if (inRoom) await ctx.db.delete(m._id);
    }
  },
});

// Replace getStrokes, addStroke, getDrawVoteStatus, and toggleClearVote with these:

export const getStrokes = query({
  handler: async (ctx) => {
    const recent = await ctx.db.query("strokes").order("desc").take(1500);
    return recent.reverse();
  },
});


export const addStrokeBatch = mutation({
  args: {
    username: v.string(),
    strokeId: v.string(),
    points: v.array(v.object({ x: v.number(), y: v.number() })),
    color: v.string(),
    size: v.number(),
  },
  handler: async (ctx, { username, strokeId, points, color, size }) => {
    if (points.length < 2) return;
    await ctx.db.insert("strokes", {
      username: username.trim().toLowerCase(),
      strokeId,
      points,
      color,
      size,
    });
  },
});

export const undoLastStroke = mutation({
  args: { username: v.string() },
  handler: async (ctx, { username }) => {
    const clean = username.trim().toLowerCase();
    // Grab the most recent stroke belonging to this user
    const myLast = await ctx.db
      .query("strokes")
      .order("desc")
      .filter((q) => q.eq(q.field("username"), clean))
      .first();

    if (!myLast) return;

    // Delete all chunks sharing that strokeId (handles both normal and extra-long strokes)
    if (myLast.strokeId) {
      const chunks = await ctx.db
        .query("strokes")
        .filter((q) => q.eq(q.field("strokeId"), myLast.strokeId))
        .collect();
      for (const c of chunks) await ctx.db.delete(c._id);
    } else {
      await ctx.db.delete(myLast._id);
    }
  },
});

export const pingDrawBoard = mutation({
  args: { username: v.string(), active: v.boolean() },
  handler: async (ctx, { username, active }) => {
    const clean = username.trim().toLowerCase();
    const now = Date.now();
    const all = await ctx.db.query("draw_presence").collect();
    
    for (const p of all) {
      if (p.username === clean) {
        if (!active) await ctx.db.delete(p._id);
        else await ctx.db.patch(p._id, { lastSeen: now });
      } else if (now - p.lastSeen >= 15000) {
        await ctx.db.delete(p._id);
      }
    }
    
    if (active && !all.some((p) => p.username === clean)) {
      await ctx.db.insert("draw_presence", { username: clean, lastSeen: now, voted: false });
    }
  },
});

export const getDrawVoteStatus = query({
  handler: async (ctx) => {
    const all = await ctx.db.query("draw_presence").collect();
    const now = Date.now();
    const activeUsers = all.filter((p) => now - p.lastSeen < 15000);
    const voters = activeUsers.filter((p) => p.voted).map((p) => p.username);
    const needed = Math.max(1, Math.ceil(activeUsers.length / 2));
    return {
      activeCount: activeUsers.length,
      voters,
      needed,
    };
  },
});

export const finishClearBoard = mutation({
  handler: async (ctx) => {
    const batch = await ctx.db.query("strokes").take(1500);
    for (const s of batch) await ctx.db.delete(s._id);
    return { clearedMore: batch.length === 1500 };
  },
});

export const toggleClearVote = mutation({
  args: { username: v.string() },
  handler: async (ctx, { username }) => {
    const clean = username.trim().toLowerCase();
    const all = await ctx.db.query("draw_presence").collect();
    const now = Date.now();
    let me = all.find((p) => p.username === clean);

    if (!me) {
      const id = await ctx.db.insert("draw_presence", { username: clean, lastSeen: now, voted: true });
      me = { _id: id, username: clean, lastSeen: now, voted: true };
    } else {
      const nextVote = !me.voted;
      await ctx.db.patch(me._id, { lastSeen: now, voted: nextVote });
      me.voted = nextVote;
    }

    const activeUsers = [];
    for (const p of all) {
      if (p.username === clean) {
        activeUsers.push(me);
      } else if (now - p.lastSeen < 15000) {
        activeUsers.push(p);
      } else {
        await ctx.db.delete(p._id);
      }
    }
    if (!activeUsers.some((p) => p.username === clean)) activeUsers.push(me);

    const voteCount = activeUsers.filter((p) => p.voted).length;
    const needed = Math.max(1, Math.ceil(activeUsers.length / 2));

    if (voteCount >= needed) {
      const strokes = await ctx.db.query("strokes").take(1500);
      for (const s of strokes) await ctx.db.delete(s._id);
      for (const p of activeUsers) await ctx.db.patch(p._id, { voted: false });
      return { clearedMore: strokes.length === 1500 };
    }
    return { clearedMore: false };
  },
});

export const clearBoard = mutation({
  args: { caller: v.string() },
  handler: async (ctx, { caller }) => {
    const user = await ctx.db.query("users").filter((q) => q.eq(q.field("username"), caller.trim().toLowerCase())).first();
    const role = getEffectiveRole(user);
    if (role !== "owner" && role !== "admin") {
      throw new Error("Only Owners and Admins can force-clear the drawing board!");
    }
    const batch = await ctx.db.query("strokes").take(1500);
    for (const s of batch) await ctx.db.delete(s._id);
    const presence = await ctx.db.query("draw_presence").collect();
    for (const p of presence) await ctx.db.patch(p._id, { voted: false });
    return { clearedMore: batch.length === 1500 };
  },
});


export const getMyGroups = query({
  args: { username: v.string() },
  handler: async (ctx, { username }) => {
    const clean = username.trim().toLowerCase();
    const all = await ctx.db.query("groups").collect();
    return all.filter((g) => g.members.includes(clean));
  },
});

export const pingOnline = mutation({
  args: { username: v.string(), online: v.boolean() },
  handler: async (ctx, { username, online }) => {
    const clean = username.trim().toLowerCase();
    const existing = await ctx.db
      .query("online_presence")
      .filter((q) => q.eq(q.field("username"), clean))
      .first();

    if (!online) {
      if (existing) await ctx.db.delete(existing._id);
      return;
    }

    if (existing) {
      await ctx.db.patch(existing._id, { lastSeen: Date.now() });
    } else {
      await ctx.db.insert("online_presence", { username: clean, lastSeen: Date.now() });
    }
  },
});

export const getOnlineUsers = query({
  handler: async (ctx) => {
    const all = await ctx.db.query("online_presence").collect();
    const now = Date.now();
    return all
      .filter((u) => now - u.lastSeen < 75000)
      .map((u) => u.username);
  },
});

export const getLatestPrivateMsg = query({
  args: { username: v.string() },
  handler: async (ctx, { username }) => {
    const clean = username.trim().toLowerCase();
    const myGroups = (await ctx.db.query("groups").collect())
      .filter((g) => g.members.includes(clean))
      .map((g) => "group:" + g._id);

    const recent = await ctx.db.query("messages").order("desc").take(40);
    const match = recent.find((m) => {
      if (!m.room || m.room === "general") return false;
      if (m.room.startsWith("dm:")) {
        const parts = m.room.split(":");
        return parts[1] === clean || parts[2] === clean;
      }
      if (m.room.startsWith("group:")) {
        return myGroups.includes(m.room);
      }
      return false;
    });

    if (!match) return null;
    return {
      _id: match._id,
      username: match.username,
      room: match.room,
      content: match.content || (match.image ? "Sent a drawing" : ""),
    };
  },
});

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export const cleanupOldMessages = internalMutation({
  handler: async (ctx) => {
    const cutoff = Date.now() - THIRTY_DAYS_MS;
    // Grab up to 500 messages older than 30 days per run so it stays fast and safe
    const expired = await ctx.db
      .query("messages")
      .filter((q) => q.lt(q.field("_creationTime"), cutoff))
      .take(500);

    for (const m of expired) {
      await ctx.db.delete(m._id);
    }
  },
});

export const deleteUserAccount = mutation({
  args: { caller: v.string(), targetUsername: v.string() },
  handler: async (ctx, { caller, targetUsername }) => {
    const cleanCaller = caller.trim().toLowerCase();
    const cleanTarget = targetUsername.trim().toLowerCase();

    const callerUser = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("username"), cleanCaller))
      .first();
    if (getEffectiveRole(callerUser) !== "owner") {
      throw new Error("Only Owners can delete accounts!");
    }
    if (cleanTarget === ROOT_OWNER || cleanTarget === cleanCaller) {
      throw new Error("You cannot delete the root owner or your own account!");
    }

    const target = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("username"), cleanTarget))
      .first();
    if (!target) throw new Error(`Account "${cleanTarget}" not found!`);

    // 1. Delete user account & presence records
    await ctx.db.delete(target._id);

    const online = await ctx.db
      .query("online_presence")
      .filter((q) => q.eq(q.field("username"), cleanTarget))
      .first();
    if (online) await ctx.db.delete(online._id);

    const drawP = await ctx.db
      .query("draw_presence")
      .filter((q) => q.eq(q.field("username"), cleanTarget))
      .first();
    if (drawP) await ctx.db.delete(drawP._id);

    // 2. Remove them from any group chats
    const groups = await ctx.db.query("groups").collect();
    for (const g of groups) {
      if (g.members.includes(cleanTarget)) {
        const updated = g.members.filter((m) => m !== cleanTarget);
        if (updated.length < 2) await ctx.db.delete(g._id);
        else await ctx.db.patch(g._id, { members: updated });
      }
    }

    // 3. Delete all messages sent by them OR inside any DM room they were part of (in batches of 800)
    const batch = await ctx.db.query("messages").take(800);
    let deletedCount = 0;
    for (const m of batch) {
      const sentByTarget = m.username === cleanTarget;
      const inTargetDM = m.room && m.room.startsWith("dm:") && m.room.split(":").slice(1).includes(cleanTarget);
      if (sentByTarget || inTargetDM) {
        await ctx.db.delete(m._id);
        deletedCount++;
      }
    }
    return { moreLeft: batch.length === 800 && deletedCount > 0 };
  },
});

export const finishDeleteUserMessages = mutation({
  args: { caller: v.string(), targetUsername: v.string() },
  handler: async (ctx, { caller, targetUsername }) => {
    const cleanCaller = caller.trim().toLowerCase();
    const cleanTarget = targetUsername.trim().toLowerCase();
    const callerUser = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("username"), cleanCaller))
      .first();
    if (getEffectiveRole(callerUser) !== "owner") return { moreLeft: false };

    const all = await ctx.db.query("messages").collect();
    let deleted = 0;
    for (const m of all) {
      const sentByTarget = m.username === cleanTarget;
      const inTargetDM = m.room && m.room.startsWith("dm:") && m.room.split(":").slice(1).includes(cleanTarget);
      if (sentByTarget || inTargetDM) {
        await ctx.db.delete(m._id);
        deleted++;
        if (deleted >= 800) return { moreLeft: true };
      }
    }
    return { moreLeft: false };
  },
});


export const getActiveDMsForOwner = query({
  args: { caller: v.string() },
  handler: async (ctx, { caller }) => {
    const cleanCaller = caller.trim().toLowerCase();
    const callerUser = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("username"), cleanCaller))
      .first();
    if (getEffectiveRole(callerUser) !== "owner") return [];

    // Scan recent messages to find all active DM threads
    const recent = await ctx.db.query("messages").order("desc").take(500);
    const dmRooms = new Set();
    for (const m of recent) {
      if (m.room && m.room.startsWith("dm:")) {
        dmRooms.add(m.room);
      }
    }
    return Array.from(dmRooms).sort();
  },
});
