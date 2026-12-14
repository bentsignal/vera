import type { Infer } from "convex/values";
import {
  defineOperation,
  definePluginProtocol,
} from "@decentralized-convex/plugin";
import { v } from "convex/values";

import { decentralizedConvexPackage } from "./metadata.ts";

export const accountProfile = v.object({
  accountId: v.string(),
  /**
   * Whether the account's PDS vouches that it speaks for the PDS itself,
   * such as its support account. A PDS sets this only for its own
   * accounts. Missing from older PDSs.
   */
  affiliated: v.optional(v.boolean()),
  avatarUrl: v.union(v.null(), v.string()),
  /**
   * Whether a program runs the account (a bot), which apps label. A PDS
   * sets this only for its own accounts. Missing from older PDSs and for
   * people.
   */
  bot: v.optional(v.boolean()),
  displayName: v.string(),
});

export type AccountProfile = Infer<typeof accountProfile>;

export const accountsProtocol = definePluginProtocol({
  lastChanged: decentralizedConvexPackage.lastChanged,
  name: "accounts",
  mutations: {
    upsertMyProfile: defineOperation({
      args: v.object({
        // Omitted fields keep their stored value; null explicitly removes a photo.
        avatarUrl: v.optional(v.union(v.null(), v.string())),
        displayName: v.optional(v.string()),
        // Initialization must never overwrite a profile created by another request.
        createOnly: v.optional(v.boolean()),
      }),
      returns: accountProfile,
    }),
  },
  queries: {
    getMyProfile: defineOperation({
      args: v.object({}),
      returns: v.union(v.null(), accountProfile),
    }),
    getProfile: defineOperation({
      args: v.object({ accountId: v.string() }),
      returns: v.union(v.null(), accountProfile),
      // Believed only from the account's own PDS, and only as the profile
      // asked for.
      trust: (profile, { args, owns }) =>
        profile !== null &&
        owns(profile.accountId) &&
        profile.accountId === args.accountId.trim().toLowerCase()
          ? profile
          : null,
    }),
  },
  requires: {},
});
