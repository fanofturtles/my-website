import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Runs once every 24 hours to delete messages (and shared drawings) older than 30 days
crons.daily(
  "delete messages older than 30 days",
  { hourUTC: 8, minuteUTC: 0 },
  internal.app.cleanupOldMessages
);

export default crons;
