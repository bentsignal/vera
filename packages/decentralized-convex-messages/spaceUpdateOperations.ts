import { defineOperation } from "@decentralized-convex/plugin";
import { v } from "convex/values";

/** A picture to set: its address in the host's media, or null to clear it. */
const picture = v.optional(v.union(v.null(), v.string()));

/** The writes that change a space or a channel, part of `messagesProtocol`. */
export const spaceUpdateMutations = {
  /**
   * Renames a space or changes its photo or banner (`editSpace`).
   * Pictures must be in the host's own media; null clears one.
   * `renameSpace` stays for older apps.
   */
  updateSpace: defineOperation({
    args: v.object({
      bannerUrl: picture,
      name: v.optional(v.string()),
      photoUrl: picture,
      spaceId: v.string(),
    }),
    returns: v.null(),
  }),
  /**
   * Renames a channel or changes its photo (`manageChannels`), as
   * `updateSpace` does for a space, or what people who join start with
   * (`joinShowsInInbox`, `joinMuted`; nobody's own settings change).
   */
  updateChannel: defineOperation({
    args: v.object({
      conversationId: v.string(),
      joinMuted: v.optional(v.boolean()),
      joinShowsInInbox: v.optional(v.boolean()),
      name: v.optional(v.string()),
      photoUrl: picture,
    }),
    returns: v.null(),
  }),
};
