import { components } from "./_generated/api";
import { internalMutation } from "./_generated/server";

// Convex crons can only call functions in the host component.
export const fill = internalMutation({
  args: {},
  handler: (ctx) => ctx.runMutation(components.messages.searchIndex.fill, {}),
});
