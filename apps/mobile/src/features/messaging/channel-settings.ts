import type { AlertLevel, Conversation } from "@decentralized-convex/messages";
import type { PdsOptimisticLocalStore } from "@decentralized-convex/tanstack-query";
import { useMutation } from "@tanstack/react-query";
import { channelName } from "@decentralized-convex/messages";
import { pdsMutation } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import { useAccount } from "./account";
import {
  showMoveChannel,
  showPin,
  showPinForEveryone,
  showPinOrder,
  showPinOrderForEveryone,
  updateChannel,
} from "./channel-cache";
import { removeFromInboxLists } from "./inbox-rows";
import { updateSpace } from "./space-cache";

// A channel's own settings (Show in Inbox, its alerts, its name, pinning
// it to its space's page, deleting it) and a space's alerts, each shown
// the moment it's changed.

type Store = PdsOptimisticLocalStore;

/** Changes a conversation in every loaded inbox and on its own. */
function updateConversation(
  store: Store,
  conversationId: string,
  change: (item: Conversation) => Conversation | null,
) {
  for (const { request, value } of store.getAllQueries(pds.messages.inbox)) {
    if (value === undefined) continue;
    store.setQuery(
      request,
      value.flatMap((item) => {
        if (item.conversationId !== conversationId) return [item];
        const changed = change(item);
        return changed === null ? [] : [changed];
      }),
    );
  }
  const request = pds.messages.conversation({ conversationId });
  const conversation = store.getQuery(request);
  if (conversation != null) {
    const changed = change(conversation);
    if (changed !== null) store.setQuery(request, changed);
    // Out of the inbox (left, or a channel left out of it).
    else removeFromInboxLists(store, (id) => id === conversationId);
  }
}

/** Shows a conversation muted or not, in its space and the inbox. */
export function showSetMuted(
  store: Store,
  args: { conversationId: string; muted: boolean },
) {
  showSetAlerts(store, {
    alerts: args.muted ? "none" : "all",
    conversationId: args.conversationId,
  });
}

/** Shows what a conversation alerts about, in its space and the inbox. */
export function showSetAlerts(
  store: Store,
  args: { alerts: AlertLevel; conversationId: string },
) {
  const { alerts, conversationId } = args;
  const muted = alerts === "none";
  updateChannel(store, conversationId, (channel) => ({
    ...channel,
    alerts,
    muted,
  }));
  updateConversation(store, conversationId, (item) => ({
    ...item,
    alerts,
    muted,
  }));
}

/** Shows a conversation marked unread, in its space and the inbox. */
export function showMarkedUnread(
  store: Store,
  { conversationId }: { conversationId: string },
) {
  function marked<Item extends { unreadCount: number }>(item: Item) {
    return { ...item, unreadCount: Math.max(item.unreadCount, 1) };
  }
  updateChannel(store, conversationId, marked);
  updateConversation(store, conversationId, marked);
}

function showShowInInbox(
  store: Store,
  args: { conversationId: string; show: boolean },
) {
  const { conversationId, show } = args;
  updateChannel(store, conversationId, (channel) => ({
    ...channel,
    showInInbox: show,
  }));
  // Shown again, it comes back with the PDS's next inbox.
  if (!show) updateConversation(store, conversationId, () => null);
}

/**
 * Shows a channel's new name, photo, or settings for new members, in its
 * space and the inbox.
 */
export function showUpdateChannel(
  store: Store,
  args: {
    conversationId: string;
    joinMuted?: boolean;
    joinShowsInInbox?: boolean;
    name?: string;
    photoUrl?: string | null;
  },
) {
  const name = args.name === undefined ? {} : { name: channelName(args.name) };
  const photo =
    args.photoUrl === undefined ? {} : { photoUrl: args.photoUrl ?? undefined };
  updateChannel(store, args.conversationId, (channel) => ({
    ...channel,
    ...name,
    ...photo,
    ...(args.joinMuted === undefined ? {} : { joinMuted: args.joinMuted }),
    ...(args.joinShowsInInbox === undefined
      ? {}
      : { joinShowsInInbox: args.joinShowsInInbox }),
  }));
  updateConversation(store, args.conversationId, (item) => ({
    ...item,
    ...name,
    ...photo,
  }));
}

function showDelete(store: Store, args: { conversationId: string }) {
  updateChannel(store, args.conversationId, () => null);
  updateConversation(store, args.conversationId, () => null);
}

function showSpaceAlerts(
  store: Store,
  args: { alerts: AlertLevel; spaceId: string },
) {
  updateSpace(store, args.spaceId, (space) => ({
    ...space,
    alerts: args.alerts,
    muted: args.alerts === "none",
  }));
}

/** Channel and space settings as the scoped account. */
export function useChannelSettings() {
  const { address: session } = useAccount();
  return {
    deleteChannel: useMutation(
      pdsMutation({
        mutation: pds.messages.deleteChannel,
        optimisticUpdate: showDelete,
        session,
      }),
    ),
    moveChannel: useMutation(
      pdsMutation({
        mutation: pds.messages.moveChannel,
        optimisticUpdate: showMoveChannel,
        session,
      }),
    ),
    orderPins: useMutation(
      pdsMutation({
        mutation: pds.messages.orderPins,
        optimisticUpdate: showPinOrder,
        session,
      }),
    ),
    orderPinsForEveryone: useMutation(
      pdsMutation({
        mutation: pds.messages.orderPinsForEveryone,
        optimisticUpdate: showPinOrderForEveryone,
        session,
      }),
    ),
    pinChannel: useMutation(
      pdsMutation({
        mutation: pds.messages.pinChannel,
        optimisticUpdate: showPin,
        session,
      }),
    ),
    pinChannelForEveryone: useMutation(
      pdsMutation({
        mutation: pds.messages.pinChannelForEveryone,
        optimisticUpdate: showPinForEveryone,
        session,
      }),
    ),
    setAlerts: useMutation(
      pdsMutation({
        mutation: pds.messages.setAlerts,
        optimisticUpdate: showSetAlerts,
        session,
      }),
    ),
    setShowInInbox: useMutation(
      pdsMutation({
        mutation: pds.messages.setShowInInbox,
        optimisticUpdate: showShowInInbox,
        session,
      }),
    ),
    setSpaceAlerts: useMutation(
      pdsMutation({
        mutation: pds.messages.setSpaceAlerts,
        optimisticUpdate: showSpaceAlerts,
        session,
      }),
    ),
  };
}
