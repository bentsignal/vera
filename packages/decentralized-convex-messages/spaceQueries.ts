import type { Doc } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";
import type { Space } from "./protocol.ts";
import { chosenAlerts } from "./alertChoice.ts";
import { unreadCount } from "./chatMessages.ts";
import { getMember, getSpace, getSpaceMember } from "./model.ts";
import {
  MAX_SPACES_LISTED,
  SPACE_PAGE_SIZE,
  SPACE_PERMISSIONS,
  SPACE_PREVIEW_SIZE,
} from "./protocol.ts";
import { readPlace, shownUnread } from "./readStates.ts";
import { notificationSettings } from "./settings.ts";
import { spaceMemberCount } from "./spaceMemberCount.ts";
import {
  everyonePermissions,
  memberAccess,
  spaceRoles,
} from "./spacePermissions.ts";
import { channelPins, ownPins, spacePins } from "./spacePins.ts";
import { rankedMembers } from "./spaceRanked.ts";

// Reading spaces: each lists a first page of its members and channels,
// and the rest load a page at a time, since spaces have no limit on
// either.

export async function spaces(ctx: QueryCtx, self: string) {
  const memberships = await ctx.db
    .query("spaceMembers")
    .withIndex("by_account", (index) => index.eq("accountId", self))
    .take(MAX_SPACES_LISTED);
  const found = await Promise.all(
    memberships.map(async ({ spaceId }) => {
      const space = await getSpace(ctx, spaceId);
      return space === null
        ? null
        : toSpace(ctx, space, self, SPACE_PREVIEW_SIZE);
    }),
  );
  return found
    .filter((space) => space !== null)
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function space(ctx: QueryCtx, self: string, spaceId: string) {
  const found = await getSpace(ctx, spaceId);
  return found === null ? null : toSpace(ctx, found, self);
}

/** One of a space's channels, as the caller has it. */
async function channelRow(
  ctx: QueryCtx,
  conversation: Doc<"conversations">,
  self: Doc<"spaceMembers">,
) {
  const { accountId } = self;
  const member = await getMember(ctx, conversation.conversationId, accountId);
  const chosen = chosenAlerts(member);
  const { markedUnread, readAt } = await readPlace(
    ctx,
    conversation.conversationId,
    accountId,
    member?.lastReadAt ?? self._creationTime,
  );
  return {
    alerts: chosen,
    conversationId: conversation.conversationId,
    ...(conversation.joinMuted === true ? { joinMuted: true } : {}),
    ...(conversation.joinShowsInInbox === false
      ? { joinShowsInInbox: false }
      : {}),
    muted: chosen === "none",
    name: conversation.name ?? "",
    ...(conversation.photoUrl === undefined
      ? {}
      : { photoUrl: conversation.photoUrl }),
    ...channelPins(conversation, self),
    position: conversation.position ?? 0,
    showInInbox: member?.hiddenFromInbox !== true,
    unreadCount: shownUnread(
      await unreadCount(ctx, conversation.conversationId, accountId, readAt),
      markedUnread,
    ),
  };
}

/**
 * A page of a space's channels by position, after `after`: `size`, plus
 * any at the same position as the last, and whether there are more.
 */
async function channelPage(
  ctx: QueryCtx,
  self: Doc<"spaceMembers">,
  after: number | undefined,
  size: number,
) {
  const found = await ctx.db
    .query("conversations")
    .withIndex("by_space_position", (index) => {
      const scoped = index.eq("spaceId", self.spaceId);
      return after === undefined ? scoped : scoped.gt("position", after);
    })
    .take(size * 2 + 1);
  const last = found[size - 1];
  let end = Math.min(size, found.length);
  while (
    last !== undefined &&
    end < size * 2 &&
    found[end]?.position === last.position
  ) {
    end += 1;
  }
  const page = found.slice(0, end);
  const channels = await Promise.all(
    page.map((conversation) => channelRow(ctx, conversation, self)),
  );
  channels.sort(
    (left, right) =>
      left.position - right.position || left.name.localeCompare(right.name),
  );
  const more = found.length > end;
  // Positions start at 0; one without (from before positions) counts as -1.
  return {
    channels,
    next: more ? (page.at(-1)?.position ?? -1) : null,
  };
}

/**
 * The channels the caller pinned in a space, up to `size` of them, and the
 * ones it pins for everyone (spacePins.ts).
 */
async function pinnedChannels(
  ctx: QueryCtx,
  space: Doc<"spaces">,
  self: Doc<"spaceMembers">,
  size: number | undefined,
) {
  const [own, shared] = await Promise.all([
    ownPins(ctx, self, size),
    spacePins(ctx, space),
  ]);
  function rows(channels: readonly Doc<"conversations">[]) {
    return Promise.all(channels.map((each) => channelRow(ctx, each, self)));
  }
  const [pinned, everyonePins] = await Promise.all([rows(own), rows(shared)]);
  return { everyonePins, pinnedChannels: pinned };
}

/** A search, trimmed; undefined when there's nothing to search for. */
function searchText(search: string | undefined) {
  const text = search?.trim() ?? "";
  return text.length === 0 ? undefined : text;
}

/** A space's channels whose names match `text`, best first. */
async function searchChannels(
  ctx: QueryCtx,
  self: Doc<"spaceMembers">,
  text: string,
) {
  const found = await ctx.db
    .query("conversations")
    .withSearchIndex("search_name", (search) =>
      search.search("name", text).eq("spaceId", self.spaceId),
    )
    .take(SPACE_PAGE_SIZE);
  return {
    channels: await Promise.all(
      found.map((conversation) => channelRow(ctx, conversation, self)),
    ),
    next: null,
  };
}

/** A space's members whose addresses match `text`, best first. */
async function searchMembers(ctx: QueryCtx, spaceId: string, text: string) {
  const found = await ctx.db
    .query("spaceMembers")
    .withSearchIndex("search_account", (search) =>
      search.search("accountId", text).eq("spaceId", spaceId),
    )
    .take(SPACE_PAGE_SIZE);
  return { members: found.map(toMember), next: null };
}

function toMember({ accountId, role, roleIds }: Doc<"spaceMembers">) {
  return { accountId, role, ...(roleIds === undefined ? {} : { roleIds }) };
}

/** A page of a space's members by address, after `after`. */
async function memberPage(
  ctx: QueryCtx,
  spaceId: string,
  after: string | undefined,
  size: number,
) {
  const found = await ctx.db
    .query("spaceMembers")
    .withIndex("by_space_account", (index) => {
      const scoped = index.eq("spaceId", spaceId);
      return after === undefined ? scoped : scoped.gt("accountId", after);
    })
    .take(size + 1);
  const members = found.slice(0, size).map(toMember);
  return {
    members,
    next: found.length > size ? (members.at(-1)?.accountId ?? null) : null,
  };
}

/** A space's first page of members, its ranked ones first. */
async function firstMemberPage(
  ctx: QueryCtx,
  space: Doc<"spaces">,
  size: number,
) {
  const [ranked, page] = await Promise.all([
    rankedMembers(ctx, space),
    memberPage(ctx, space.spaceId, undefined, size),
  ]);
  // Ones the page has stay in it, so its last stays where the next starts.
  const paged = new Set(page.members.map((member) => member.accountId));
  return {
    members: [
      ...ranked.filter((member) => !paged.has(member.accountId)).map(toMember),
      ...page.members,
    ],
    next: page.next,
  };
}

/**
 * The members a space lists first, with how many it has: its first page,
 * or in a list of spaces, the first `preview`.
 */
async function listedMembers(
  ctx: QueryCtx,
  space: Doc<"spaces">,
  preview: number | undefined,
) {
  const page =
    preview === undefined
      ? await firstMemberPage(ctx, space, SPACE_PAGE_SIZE)
      : await memberPage(ctx, space.spaceId, undefined, preview);
  const memberCount = spaceMemberCount(
    space,
    page.members.length,
    page.next !== null,
  );
  return {
    ...(memberCount === undefined ? {} : { memberCount }),
    members: page.members,
    ...(page.next === null ? {} : { moreMembers: true as const }),
  };
}

/** The next page of a space's members (see `spaceMembers`). */
export async function spaceMembers(
  ctx: QueryCtx,
  self: string,
  args: { after?: string; search?: string; spaceId: string },
) {
  if ((await getSpaceMember(ctx, args.spaceId, self)) === null) return null;
  const text = searchText(args.search);
  return text === undefined
    ? memberPage(ctx, args.spaceId, args.after, SPACE_PAGE_SIZE)
    : searchMembers(ctx, args.spaceId, text);
}

/** The next page of a space's channels (see `spaceChannels`). */
export async function spaceChannels(
  ctx: QueryCtx,
  self: string,
  args: { after?: number; search?: string; spaceId: string },
) {
  const member = await getSpaceMember(ctx, args.spaceId, self);
  if (member === null) return null;
  const text = searchText(args.search);
  return text === undefined
    ? channelPage(ctx, member, args.after, SPACE_PAGE_SIZE)
    : searchChannels(ctx, member, text);
}

/**
 * A space as the caller has it, with the first page of its members,
 * channels, and invited people (see `space` in the protocol), or in a
 * list of spaces, the first `preview` of those and of their own pins.
 */
export async function toSpace(
  ctx: QueryCtx,
  space: Doc<"spaces">,
  accountId: string,
  preview?: number,
): Promise<Space | null> {
  const size = preview ?? SPACE_PAGE_SIZE;
  const self = await getSpaceMember(ctx, space.spaceId, accountId);
  if (self === null) return null;
  const [members, invites, channels, settings, roles, pinned] =
    await Promise.all([
      listedMembers(ctx, space, preview),
      ctx.db
        .query("spaceInvites")
        .withIndex("by_space_account", (index) =>
          index.eq("spaceId", space.spaceId),
        )
        .take(size + 1),
      channelPage(ctx, self, undefined, size),
      notificationSettings(ctx, accountId),
      spaceRoles(ctx, space.spaceId),
      pinnedChannels(ctx, space, self, preview),
    ]);
  const alerts = chosenAlerts(self) ?? settings.channelAlerts;
  const access = memberAccess(space, self, roles);
  return {
    alerts,
    ...(space.bannerUrl === undefined ? {} : { bannerUrl: space.bannerUrl }),
    channels: channels.channels,
    everyonePermissions: everyonePermissions(space),
    invited: invites.slice(0, size).map((invite) => invite.accountId),
    joinedAt: self._creationTime,
    ...members,
    ...(channels.next === null ? {} : { moreChannels: true }),
    ...(invites.length > size ? { moreInvited: true } : {}),
    muted: alerts === "none",
    name: space.name,
    ...(space.photoUrl === undefined ? {} : { photoUrl: space.photoUrl }),
    ...pinned,
    permissions: SPACE_PERMISSIONS.filter((permission) =>
      access.permissions.has(permission),
    ),
    role: self.role,
    ...(access.roleIds.length === 0 ? {} : { roleIds: access.roleIds }),
    spaceId: space.spaceId,
    // Of the channels it lists.
    unreadCount: channels.channels.reduce(
      (total, channel) => total + channel.unreadCount,
      0,
    ),
  };
}
