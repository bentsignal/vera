import {
  defineComponentDispatchers,
  queryResult,
  routedQueryResult,
} from "@decentralized-convex/server";

import { mutation, query } from "./_generated/server.js";
import * as activity from "./activity.ts";
import * as alerts from "./alerts.ts";
import { clearBadge } from "./badgeClear.ts";
import * as conversations from "./conversations.ts";
import * as customEmoji from "./customEmoji.ts";
import * as editing from "./editing.ts";
import * as inbox from "./inbox.ts";
import * as inboxQueries from "./inboxQueries.ts";
import {
  conversationIncludes,
  inboxIncludes,
  liveCursor,
  memberEventIncludes,
  pageIncludes,
  threadPageIncludes,
} from "./includes.ts";
import * as invites from "./invites.ts";
import { cachedCards } from "./linkCache.ts";
import { isVisitor, requireAccountId } from "./model.ts";
import { prefetch } from "./previews.ts";
import { messagesProtocol } from "./protocol.ts";
import * as push from "./pushTokens.ts";
import * as quick from "./quickReactions.ts";
import * as reactions from "./reactions.ts";
import * as sending from "./sending.ts";
import * as settings from "./settings.ts";
import * as sightings from "./sightings.ts";
import * as spaceQueries from "./spaceQueries.ts";
import * as spaces from "./spaces.ts";
import * as threadLists from "./threadLists.ts";
import * as threads from "./threads.ts";
import * as typing from "./typing.ts";

export const { dispatchMutation, dispatchQueries, dispatchQuery } =
  defineComponentDispatchers({
    handlers: {
      mutations: {
        acceptSpaceInvite: (ctx, { args, identity }) =>
          invites.acceptSpaceInvite(ctx, requireAccountId(identity), args),
        addCustomEmoji: (ctx, { args, identity }) =>
          customEmoji.addCustomEmoji(ctx, requireAccountId(identity), args),
        addGroupMembers: (ctx, { args, identity }) =>
          conversations.addGroupMembers(ctx, requireAccountId(identity), args),
        addSpaceMembers: (ctx, { args, identity }) =>
          spaces.addSpaceMembers(ctx, requireAccountId(identity), args),
        clearBadge: (ctx, { identity }) =>
          clearBadge(ctx, requireAccountId(identity)),
        createChannel: (ctx, { args, identity }) =>
          spaces.createChannel(ctx, requireAccountId(identity), args),
        createGroup: (ctx, { args, identity }) =>
          conversations.createGroup(ctx, requireAccountId(identity), args),
        createSpace: (ctx, { args, identity }) =>
          spaces.createSpace(ctx, requireAccountId(identity), args),
        createSpaceInviteLink: (ctx, { args, identity }) =>
          invites.createSpaceInviteLink(ctx, requireAccountId(identity), args),
        declineSpaceInvite: (ctx, { args, identity }) =>
          invites.declineSpaceInvite(ctx, requireAccountId(identity), args),
        deleteMessage: (ctx, { args, identity }) =>
          editing.deleteMessage(ctx, requireAccountId(identity), args),
        editMessage: (ctx, { args, identity }) =>
          editing.editMessage(
            ctx,
            requireAccountId(identity),
            args,
            (ctx, messageId, body, now) =>
              sending.startLinkCards(ctx, messageId, body, now, {
                fetchesLinks: !isVisitor(identity),
              }),
          ),
        deleteChannel: (ctx, { args, identity }) =>
          spaces.deleteChannel(ctx, requireAccountId(identity), args),
        inviteToSpace: (ctx, { args, identity }) =>
          invites.inviteToSpace(ctx, requireAccountId(identity), args),
        joinSpaceWithLink: (ctx, { args, identity }) =>
          invites.joinSpaceWithLink(ctx, requireAccountId(identity), args),
        leaveConversation: (ctx, { args, identity }) =>
          conversations.leaveConversation(
            ctx,
            requireAccountId(identity),
            args,
          ),
        markActivitySeen: (ctx, { args, identity }) =>
          sightings.markActivitySeen(ctx, requireAccountId(identity), args),
        markRead: (ctx, { args, identity }) =>
          conversations.markRead(ctx, requireAccountId(identity), args),
        markThreadRead: (ctx, { args, identity }) =>
          threads.markThreadRead(ctx, requireAccountId(identity), args),
        openDirect: (ctx, { args, identity }) =>
          conversations.openDirect(ctx, requireAccountId(identity), args),
        prefetchLinkPreviews: (ctx, { args, identity }) =>
          prefetch(ctx, identity, args.urls),
        react: (ctx, { args, identity }) => {
          const self = requireAccountId(identity);
          const name = identity?.name?.trim() ?? self.split("@")[0] ?? self;
          return reactions.react(ctx, self, name, args);
        },
        registerPushToken: (ctx, { args, identity }) =>
          push.registerPushToken(ctx, requireAccountId(identity), args),
        removeSpaceMember: (ctx, { args, identity }) =>
          spaces.removeSpaceMember(ctx, requireAccountId(identity), args),
        renameChannel: (ctx, { args, identity }) =>
          spaces.renameChannel(ctx, requireAccountId(identity), args),
        renameGroup: (ctx, { args, identity }) =>
          conversations.renameGroup(ctx, requireAccountId(identity), args),
        renameSpace: (ctx, { args, identity }) =>
          spaces.renameSpace(ctx, requireAccountId(identity), args),
        setSpaceInviteLinkExpiry: (ctx, { args, identity }) =>
          invites.setSpaceInviteLinkExpiry(
            ctx,
            requireAccountId(identity),
            args,
          ),
        revokeSpaceInviteLink: (ctx, { args, identity }) =>
          invites.revokeSpaceInviteLink(ctx, requireAccountId(identity), args),
        send: (ctx, { args, identity }) => {
          const self = requireAccountId(identity);
          const authorName =
            identity?.name?.trim() ?? self.split("@")[0] ?? self;
          // A visitor's own server fetches their previews.
          const fetchesLinks = !isVisitor(identity);
          return sending.send(ctx, self, authorName, args, { fetchesLinks });
        },
        removeCustomEmoji: (ctx, { args, identity }) =>
          customEmoji.removeCustomEmoji(ctx, requireAccountId(identity), args),
        setAlerts: (ctx, { args, identity }) =>
          alerts.setAlerts(ctx, requireAccountId(identity), args),
        setMuted: (ctx, { args, identity }) =>
          alerts.setMuted(ctx, requireAccountId(identity), args),
        setNotificationSettings: (ctx, { args, identity }) =>
          settings.setNotificationSettings(
            ctx,
            requireAccountId(identity),
            args,
          ),
        setQuickReactions: (ctx, { args, identity }) =>
          quick.setQuickReactions(ctx, requireAccountId(identity), args),
        setSpaceAlerts: (ctx, { args, identity }) =>
          alerts.setSpaceAlerts(ctx, requireAccountId(identity), args),
        setSpaceMuted: (ctx, { args, identity }) =>
          alerts.setSpaceMuted(ctx, requireAccountId(identity), args),
        setTyping: (ctx, { args, identity }) =>
          typing.setTyping(ctx, requireAccountId(identity), args),
        setThreadFollowed: (ctx, { args, identity }) =>
          threads.setThreadFollowed(ctx, requireAccountId(identity), args),
        setPinned: (ctx, { args, identity }) =>
          inbox.setPinned(ctx, requireAccountId(identity), args),
        setShowInInbox: (ctx, { args, identity }) =>
          inbox.setShowInInbox(ctx, requireAccountId(identity), args),
        unregisterPushToken: (ctx, { args, identity }) =>
          push.unregisterPushToken(ctx, requireAccountId(identity), args.token),
      },
      queries: {
        activity: async (ctx, { args, identity }) => {
          const items = await activity.activity(
            ctx,
            requireAccountId(identity),
            args,
          );
          return args.compact === true ? activity.compacted(items) : items;
        },
        conversation: async (ctx, { args, identity }) => {
          const self = requireAccountId(identity);
          const found = await conversations.conversation(ctx, self, args);
          const events =
            found?.kind === "group"
              ? await conversations.memberEvents(ctx, self, args)
              : [];
          return queryResult(found, {
            include: conversationIncludes(found, events),
          });
        },
        inbox: async (ctx, { args, identity }) => {
          const self = requireAccountId(identity);
          const found = await inbox.inbox(ctx, self, args);
          return queryResult(found, { include: inboxIncludes(self, found) });
        },
        inboxConversations: (ctx, { args, identity }) =>
          inboxQueries.inboxConversations(
            ctx,
            requireAccountId(identity),
            args,
          ),
        inboxPage: (ctx, { args, identity }) =>
          inboxQueries.inboxPage(ctx, requireAccountId(identity), args),
        inboxThreads: (ctx, { identity }) =>
          threadLists.inboxThreads(ctx, requireAccountId(identity)),
        list: async (ctx, { args, identity }) => {
          const { page, routes } = await conversations.list(
            ctx,
            requireAccountId(identity),
            args,
          );
          return queryResult(page, {
            include: () =>
              pageIncludes(
                ctx,
                args.conversationId,
                page.messages,
                liveCursor(args, page),
              ),
            routes,
          });
        },
        memberEvents: async (ctx, { args, identity }) => {
          const events = await conversations.memberEvents(
            ctx,
            requireAccountId(identity),
            args,
          );
          return queryResult(events, { include: memberEventIncludes(events) });
        },
        notificationSettings: (ctx, { identity }) =>
          settings.notificationSettings(ctx, requireAccountId(identity)),
        linkPreviews: (ctx, { args, identity }) => {
          requireAccountId(identity);
          return cachedCards(ctx, args.urls, Date.now());
        },
        customEmoji: (ctx, { args, identity }) =>
          customEmoji.customEmoji(ctx, requireAccountId(identity), args),
        quickReactions: (ctx, { identity }) =>
          quick.quickReactions(ctx, requireAccountId(identity)),
        reactions: async (ctx, { args, identity }) => {
          const found = await reactions.reactions(
            ctx,
            requireAccountId(identity),
            args,
          );
          return routedQueryResult(found.reactions, found.routes);
        },
        space: (ctx, { args, identity }) =>
          spaceQueries.space(ctx, requireAccountId(identity), args.spaceId),
        thread: async (ctx, { args, identity }) => {
          const found = await threads.thread(
            ctx,
            requireAccountId(identity),
            args,
          );
          return queryResult(found.page, {
            include: () =>
              threadPageIncludes(
                ctx,
                args,
                found.page.root,
                found.page.messages,
                liveCursor(args, found.page),
              ),
            routes: found.routes,
          });
        },
        threads: async (ctx, { args, identity }) => {
          const found = await threadLists.threads(
            ctx,
            requireAccountId(identity),
            args,
          );
          return routedQueryResult(found.page, found.routes);
        },
        threadState: (ctx, { args, identity }) =>
          threads.threadState(ctx, requireAccountId(identity), args),
        threadSummaries: async (ctx, { args, identity }) => {
          const found = await threads.threadSummaries(
            ctx,
            requireAccountId(identity),
            args,
          );
          return routedQueryResult(found.summaries, found.routes);
        },
        typing: async (ctx, { args, identity }) => {
          const found = await typing.typing(
            ctx,
            requireAccountId(identity),
            args,
          );
          return routedQueryResult(found.typists, found.routes);
        },
        spaceInviteLinkPreview: (ctx, { args, identity }) =>
          invites.spaceInviteLinkPreview(
            ctx,
            requireAccountId(identity),
            args.code,
          ),
        spaceInviteLinks: (ctx, { args, identity }) =>
          invites.spaceInviteLinks(
            ctx,
            requireAccountId(identity),
            args.spaceId,
          ),
        spaceChannels: (ctx, { args, identity }) =>
          spaceQueries.spaceChannels(ctx, requireAccountId(identity), args),
        spaceMembers: (ctx, { args, identity }) =>
          spaceQueries.spaceMembers(ctx, requireAccountId(identity), args),
        spaceInvites: (ctx, { identity }) =>
          invites.spaceInvites(ctx, requireAccountId(identity)),
        spaces: (ctx, { identity }) =>
          spaceQueries.spaces(ctx, requireAccountId(identity)),
      },
    },
    mutation,
    protocol: messagesProtocol,
    query,
  });
