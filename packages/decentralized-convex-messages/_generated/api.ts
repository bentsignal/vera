/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as activity from "../activity.js";
import type * as activityScope from "../activityScope.js";
import type * as activityShapes from "../activityShapes.js";
import type * as agents from "../agents.js";
import type * as alertChoice from "../alertChoice.js";
import type * as alerts from "../alerts.js";
import type * as assistants from "../assistants.js";
import type * as badgeCache from "../badgeCache.js";
import type * as badgeClear from "../badgeClear.js";
import type * as badges from "../badges.js";
import type * as changes from "../changes.js";
import type * as channelOrder from "../channelOrder.js";
import type * as chatMessages from "../chatMessages.js";
import type * as conversations from "../conversations.js";
import type * as customEmoji from "../customEmoji.js";
import type * as customEmojiNames from "../customEmojiNames.js";
import type * as delivery from "../delivery.js";
import type * as dispatcher from "../dispatcher.js";
import type * as editMarks from "../editMarks.js";
import type * as editing from "../editing.js";
import type * as emojiHandlers from "../emojiHandlers.js";
import type * as emojiShapes from "../emojiShapes.js";
import type * as emojiTables from "../emojiTables.js";
import type * as fakeCtx from "../fakeCtx.js";
import type * as fakeIndexes from "../fakeIndexes.js";
import type * as history from "../history.js";
import type * as inbox from "../inbox.js";
import type * as inboxEntries from "../inboxEntries.js";
import type * as inboxFill from "../inboxFill.js";
import type * as inboxMembers from "../inboxMembers.js";
import type * as inboxOrder from "../inboxOrder.js";
import type * as inboxPages from "../inboxPages.js";
import type * as inboxQueries from "../inboxQueries.js";
import type * as inboxShapes from "../inboxShapes.js";
import type * as includes from "../includes.js";
import type * as index from "../index.js";
import type * as invites from "../invites.js";
import type * as joinDefaults from "../joinDefaults.js";
import type * as linkCache from "../linkCache.js";
import type * as links from "../links.js";
import type * as listeners from "../listeners.js";
import type * as mentions from "../mentions.js";
import type * as metadata from "../metadata.js";
import type * as model from "../model.js";
import type * as naming from "../naming.js";
import type * as notifications from "../notifications.js";
import type * as opengraph from "../opengraph.js";
import type * as paging from "../paging.js";
import type * as pendingInvites from "../pendingInvites.js";
import type * as personalActivity from "../personalActivity.js";
import type * as prefetchLimits from "../prefetchLimits.js";
import type * as presenceTables from "../presenceTables.js";
import type * as previews from "../previews.js";
import type * as protocol from "../protocol.js";
import type * as pushBadges from "../pushBadges.js";
import type * as pushParts from "../pushParts.js";
import type * as pushTokens from "../pushTokens.js";
import type * as queries from "../queries.js";
import type * as quickReactions from "../quickReactions.js";
import type * as reactionPush from "../reactionPush.js";
import type * as reactions from "../reactions.js";
import type * as readHandlers from "../readHandlers.js";
import type * as readStates from "../readStates.js";
import type * as readers from "../readers.js";
import type * as search from "../search.js";
import type * as searchIndex from "../searchIndex.js";
import type * as searchMerge from "../searchMerge.js";
import type * as searchScope from "../searchScope.js";
import type * as searchShapes from "../searchShapes.js";
import type * as searchTables from "../searchTables.js";
import type * as searchVectors from "../searchVectors.js";
import type * as searchWords from "../searchWords.js";
import type * as sending from "../sending.js";
import type * as sequences from "../sequences.js";
import type * as settings from "../settings.js";
import type * as shapes from "../shapes.js";
import type * as sightings from "../sightings.js";
import type * as sites from "../sites.js";
import type * as spaceHandlers from "../spaceHandlers.js";
import type * as spaceMemberCount from "../spaceMemberCount.js";
import type * as spacePermissions from "../spacePermissions.js";
import type * as spacePins from "../spacePins.js";
import type * as spaceQueries from "../spaceQueries.js";
import type * as spaceRanked from "../spaceRanked.js";
import type * as spaceReads from "../spaceReads.js";
import type * as spaceRemovals from "../spaceRemovals.js";
import type * as spaceRoleFields from "../spaceRoleFields.js";
import type * as spaceRoleOperations from "../spaceRoleOperations.js";
import type * as spaceRoles from "../spaceRoles.js";
import type * as spaceShapes from "../spaceShapes.js";
import type * as spaceTables from "../spaceTables.js";
import type * as spaceUpdateOperations from "../spaceUpdateOperations.js";
import type * as spaceUpdates from "../spaceUpdates.js";
import type * as spaces from "../spaces.js";
import type * as threadLists from "../threadLists.js";
import type * as threadOperations from "../threadOperations.js";
import type * as threads from "../threads.js";
import type * as trust from "../trust.js";
import type * as typing from "../typing.js";
import type * as unreadMarks from "../unreadMarks.js";
import type * as validation from "../validation.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import { anyApi, componentsGeneric } from "convex/server";

const fullApi: ApiFromModules<{
  activity: typeof activity;
  activityScope: typeof activityScope;
  activityShapes: typeof activityShapes;
  agents: typeof agents;
  alertChoice: typeof alertChoice;
  alerts: typeof alerts;
  assistants: typeof assistants;
  badgeCache: typeof badgeCache;
  badgeClear: typeof badgeClear;
  badges: typeof badges;
  changes: typeof changes;
  channelOrder: typeof channelOrder;
  chatMessages: typeof chatMessages;
  conversations: typeof conversations;
  customEmoji: typeof customEmoji;
  customEmojiNames: typeof customEmojiNames;
  delivery: typeof delivery;
  dispatcher: typeof dispatcher;
  editMarks: typeof editMarks;
  editing: typeof editing;
  emojiHandlers: typeof emojiHandlers;
  emojiShapes: typeof emojiShapes;
  emojiTables: typeof emojiTables;
  fakeCtx: typeof fakeCtx;
  fakeIndexes: typeof fakeIndexes;
  history: typeof history;
  inbox: typeof inbox;
  inboxEntries: typeof inboxEntries;
  inboxFill: typeof inboxFill;
  inboxMembers: typeof inboxMembers;
  inboxOrder: typeof inboxOrder;
  inboxPages: typeof inboxPages;
  inboxQueries: typeof inboxQueries;
  inboxShapes: typeof inboxShapes;
  includes: typeof includes;
  index: typeof index;
  invites: typeof invites;
  joinDefaults: typeof joinDefaults;
  linkCache: typeof linkCache;
  links: typeof links;
  listeners: typeof listeners;
  mentions: typeof mentions;
  metadata: typeof metadata;
  model: typeof model;
  naming: typeof naming;
  notifications: typeof notifications;
  opengraph: typeof opengraph;
  paging: typeof paging;
  pendingInvites: typeof pendingInvites;
  personalActivity: typeof personalActivity;
  prefetchLimits: typeof prefetchLimits;
  presenceTables: typeof presenceTables;
  previews: typeof previews;
  protocol: typeof protocol;
  pushBadges: typeof pushBadges;
  pushParts: typeof pushParts;
  pushTokens: typeof pushTokens;
  queries: typeof queries;
  quickReactions: typeof quickReactions;
  reactionPush: typeof reactionPush;
  reactions: typeof reactions;
  readHandlers: typeof readHandlers;
  readStates: typeof readStates;
  readers: typeof readers;
  search: typeof search;
  searchIndex: typeof searchIndex;
  searchMerge: typeof searchMerge;
  searchScope: typeof searchScope;
  searchShapes: typeof searchShapes;
  searchTables: typeof searchTables;
  searchVectors: typeof searchVectors;
  searchWords: typeof searchWords;
  sending: typeof sending;
  sequences: typeof sequences;
  settings: typeof settings;
  shapes: typeof shapes;
  sightings: typeof sightings;
  sites: typeof sites;
  spaceHandlers: typeof spaceHandlers;
  spaceMemberCount: typeof spaceMemberCount;
  spacePermissions: typeof spacePermissions;
  spacePins: typeof spacePins;
  spaceQueries: typeof spaceQueries;
  spaceRanked: typeof spaceRanked;
  spaceReads: typeof spaceReads;
  spaceRemovals: typeof spaceRemovals;
  spaceRoleFields: typeof spaceRoleFields;
  spaceRoleOperations: typeof spaceRoleOperations;
  spaceRoles: typeof spaceRoles;
  spaceShapes: typeof spaceShapes;
  spaceTables: typeof spaceTables;
  spaceUpdateOperations: typeof spaceUpdateOperations;
  spaceUpdates: typeof spaceUpdates;
  spaces: typeof spaces;
  threadLists: typeof threadLists;
  threadOperations: typeof threadOperations;
  threads: typeof threads;
  trust: typeof trust;
  typing: typeof typing;
  unreadMarks: typeof unreadMarks;
  validation: typeof validation;
}> = anyApi as any;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
> = anyApi as any;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
> = anyApi as any;

export const components = componentsGeneric() as unknown as {};
