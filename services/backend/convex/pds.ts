import { definePdsRouter } from "@decentralized-convex/server";

import { checkEmojiImage } from "../emoji-images";
import { components } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { afterPdsMutation } from "./assistantHook";
import { optionalEnvironment, requireEnvironment } from "./lib";
import { limitSends } from "./sendLimits";

export const { dispatchMutation, dispatchQuery } = definePdsRouter({
  // This PDS's own accounts; anyone else is a visitor (identity.home).
  accountDomain: () => requireEnvironment("FEDERATION_DOMAIN"),
  // Messages to Vera's assistant accounts start their replies.
  afterMutation: afterPdsMutation,
  // A custom emoji's image must be this PDS's own media; and how fast one
  // person, and one visiting server, can send.
  beforeMutation: async (ctx, request) => {
    checkEmojiImage(request, optionalEnvironment);
    await limitSends(ctx, request);
  },
  components,
  mutation,
  query,
  // Set PDS_TRACE=1 to see what each request was for in the logs (for
  // measuring what each operation costs; see scripts/perf).
  trace: () => optionalEnvironment("PDS_TRACE") === "1",
});
