import { cronJobs } from "convex/server";

import { internal } from "./_generated/api";

const crons = cronJobs();

// Tells people how the bugs they reported to support are going.
crons.interval(
  "follow bug reports",
  { minutes: 10 },
  internal.supportReports.track,
  {},
);

// Vera's saved web search results are only for follow-ups that day.
crons.daily(
  "clear old web searches",
  { hourUTC: 9, minuteUTC: 0 },
  internal.webSearch.clearOld,
  {},
);

// The per-account upload allowance only looks back a day (files.ts).
crons.hourly(
  "clear old uploads",
  { minuteUTC: 20 },
  internal.files.clearOld,
  {},
);

// Start the one-time keyword backfill even on quiet servers. It schedules
// its own next batch and only reads its completion marker once caught up.
crons.interval(
  "index message history",
  { minutes: 10 },
  internal.searchHistory.fill,
  {},
);

export default crons;
