/* eslint-disable */
/**
 * Generated `ComponentApi` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type { FunctionReference } from "convex/server";

/**
 * A utility for referencing a Convex component's exposed API.
 *
 * Useful when expecting a parameter like `components.myComponent`.
 * Usage:
 * ```ts
 * async function myFunction(ctx: QueryCtx, component: ComponentApi) {
 *   return ctx.runQuery(component.someFile.someQuery, { ...args });
 * }
 * ```
 */
export type ComponentApi<Name extends string | undefined = string | undefined> =
  {
    assistants: {
      reply: FunctionReference<
        "mutation",
        "internal",
        {
          assistantId: string;
          assistantName: string;
          body: string;
          callerId: string;
          conversationId: string;
          inReplyTo: string;
          messageId: string;
        },
        any,
        Name
      >;
      setAssistant: FunctionReference<
        "mutation",
        "internal",
        { accountId: string; assistant: boolean },
        null,
        Name
      >;
      setTyping: FunctionReference<
        "mutation",
        "internal",
        {
          assistantId: string;
          callerId: string;
          conversationId: string;
          inReplyTo: string;
          typing: boolean;
        },
        null,
        Name
      >;
      summonContext: FunctionReference<
        "query",
        "internal",
        {
          assistantId: string;
          before?: number;
          callerId: string;
          conversationId: string;
          messageId: string;
        },
        any,
        Name
      >;
      threadTyping: FunctionReference<
        "query",
        "internal",
        {
          assistantId: string;
          callerId: string;
          conversationId: string;
          messageId: string;
        },
        Array<string>,
        Name
      >;
    };
    dispatcher: {
      dispatchMutation: FunctionReference<
        "mutation",
        "internal",
        {
          identity: null | {
            accountId?: string;
            email?: string;
            home?: string;
            issuer: string;
            name?: string;
            subject: string;
            tokenIdentifier: string;
          };
          lastChanged: "0.1.0";
          operation:
            | { args: { accountId: string }; type: "openDirect" }
            | {
                args: {
                  conversationId?: string;
                  members: Array<string>;
                  name?: string;
                };
                type: "createGroup";
              }
            | {
                args: { conversationId: string; name: string };
                type: "renameGroup";
              }
            | {
                args: { conversationId: string; members: Array<string> };
                type: "addGroupMembers";
              }
            | { args: { conversationId: string }; type: "leaveConversation" }
            | {
                args: {
                  attachments: Array<{
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  }>;
                  body: string;
                  conversationId: string;
                  emoji?: Array<{ id: string; name: string; url: string }>;
                  mentions?: Array<{ accountId: string; name: string }>;
                  messageId: string;
                  threadId?: string;
                  threadOnly?: boolean;
                };
                type: "send";
              }
            | {
                args: {
                  body: string;
                  conversationId: string;
                  emoji?: Array<{ id: string; name: string; url: string }>;
                  mentions?: Array<{ accountId: string; name: string }>;
                  messageId: string;
                };
                type: "editMessage";
              }
            | {
                args: { conversationId: string; messageId: string };
                type: "deleteMessage";
              }
            | {
                args: {
                  conversationId: string;
                  readAt: number;
                  threadId: string;
                };
                type: "markThreadRead";
              }
            | {
                args: { conversationId: string; threadId: string };
                type: "markThreadUnread";
              }
            | {
                args: {
                  conversationId: string;
                  followed: boolean;
                  threadId: string;
                };
                type: "setThreadFollowed";
              }
            | { args: { urls: Array<string> }; type: "prefetchLinkPreviews" }
            | {
                args: {
                  attachment?: number;
                  conversationId: string;
                  custom?: { id: string; url: string };
                  emoji: string;
                  link?: number;
                  messageId: string;
                  on: boolean;
                };
                type: "react";
              }
            | {
                args: {
                  id: string;
                  name: string;
                  spaceId?: string;
                  url: string;
                };
                type: "addCustomEmoji";
              }
            | { args: { id: string }; type: "removeCustomEmoji" }
            | {
                args: {
                  reactions: Array<{
                    custom?: { id: string; url: string };
                    emoji: string;
                  }>;
                };
                type: "setQuickReactions";
              }
            | {
                args: {
                  conversationId: string;
                  threadId?: string;
                  typing: boolean;
                };
                type: "setTyping";
              }
            | {
                args: { items: Array<{ key: string; through: number }> };
                type: "markActivitySeen";
              }
            | {
                args: { conversationId: string; readAt: number };
                type: "markRead";
              }
            | { args: { conversationId: string }; type: "markUnread" }
            | {
                args: { conversationId: string; threadId?: string };
                type: "setReading";
              }
            | { args: {}; type: "clearBadge" }
            | {
                args: { conversationId: string; muted: boolean };
                type: "setMuted";
              }
            | {
                args: {
                  alerts: "all" | "mentions" | "none";
                  conversationId: string;
                };
                type: "setAlerts";
              }
            | {
                args: { muted: boolean; spaceId: string };
                type: "setSpaceMuted";
              }
            | {
                args: { alerts: "all" | "mentions" | "none"; spaceId: string };
                type: "setSpaceAlerts";
              }
            | {
                args: {
                  channelAlerts?: "all" | "mentions" | "none";
                  channels?: boolean;
                  directMessages?: boolean;
                  enabled?: boolean;
                  groupAlerts?: "all" | "mentions" | "none";
                  groups?: boolean;
                  invites?: boolean;
                  keywords?: Array<string>;
                  reactions?: boolean;
                  replies?: boolean;
                  threadReplies?: boolean;
                  yourName?: boolean;
                };
                type: "setNotificationSettings";
              }
            | {
                args: { conversationId: string; pinned: boolean };
                type: "setPinned";
              }
            | {
                args: { conversationId: string; show: boolean };
                type: "setShowInInbox";
              }
            | {
                args: {
                  generalChannelId?: string;
                  name: string;
                  spaceId?: string;
                };
                type: "createSpace";
              }
            | { args: { name: string; spaceId: string }; type: "renameSpace" }
            | {
                args: { members: Array<string>; spaceId: string };
                type: "addSpaceMembers";
              }
            | {
                args: { members: Array<string>; spaceId: string };
                type: "inviteToSpace";
              }
            | { args: { spaceId: string }; type: "acceptSpaceInvite" }
            | { args: { spaceId: string }; type: "declineSpaceInvite" }
            | {
                args: { expiresIn?: number; spaceId: string };
                type: "createSpaceInviteLink";
              }
            | {
                args: { code: string; expiresIn?: number };
                type: "setSpaceInviteLinkExpiry";
              }
            | { args: { code: string }; type: "revokeSpaceInviteLink" }
            | { args: { code: string }; type: "joinSpaceWithLink" }
            | {
                args: { accountId: string; spaceId: string };
                type: "removeSpaceMember";
              }
            | {
                args: {
                  admin?: boolean;
                  color?: string;
                  name: string;
                  permissions: Array<string>;
                  roleId?: string;
                  spaceId: string;
                };
                type: "createSpaceRole";
              }
            | {
                args: {
                  admin?: boolean;
                  color?: null | string;
                  name?: string;
                  permissions?: Array<string>;
                  position?: number;
                  roleId: string;
                };
                type: "updateSpaceRole";
              }
            | { args: { roleId: string }; type: "deleteSpaceRole" }
            | {
                args: {
                  accountId: string;
                  on: boolean;
                  roleId: string;
                  spaceId: string;
                };
                type: "setSpaceMemberRole";
              }
            | {
                args: { permissions: Array<string>; spaceId: string };
                type: "setEveryonePermissions";
              }
            | {
                args: { conversationIds: Array<string>; spaceId: string };
                type: "orderPins";
              }
            | {
                args: { conversationIds: Array<string>; spaceId: string };
                type: "orderPinsForEveryone";
              }
            | {
                args: { after: null | string; conversationId: string };
                type: "moveChannel";
              }
            | {
                args: {
                  bannerUrl?: null | string;
                  name?: string;
                  photoUrl?: null | string;
                  spaceId: string;
                };
                type: "updateSpace";
              }
            | {
                args: {
                  conversationId: string;
                  joinMuted?: boolean;
                  joinShowsInInbox?: boolean;
                  name?: string;
                  photoUrl?: null | string;
                };
                type: "updateChannel";
              }
            | {
                args: {
                  conversationId?: string;
                  joinMuted?: boolean;
                  joinShowsInInbox?: boolean;
                  name: string;
                  photoUrl?: string;
                  spaceId: string;
                };
                type: "createChannel";
              }
            | {
                args: { conversationId: string; name: string };
                type: "renameChannel";
              }
            | {
                args: { conversationId: string; pinned: boolean };
                type: "pinChannel";
              }
            | {
                args: { conversationId: string; pinned: boolean };
                type: "pinChannelForEveryone";
              }
            | { args: { conversationId: string }; type: "deleteChannel" }
            | {
                args: {
                  inbox?: Array<"chats" | "channels" | "threads">;
                  threads?: boolean;
                  token: string;
                };
                type: "registerPushToken";
              }
            | { args: { token: string }; type: "unregisterPushToken" };
          version: string;
        },
        | {
            routes?: Array<string>;
            type: "openDirect";
            value: { conversationId: string };
          }
        | {
            routes?: Array<string>;
            type: "createGroup";
            value: { conversationId: string };
          }
        | { routes?: Array<string>; type: "renameGroup"; value: null }
        | { routes?: Array<string>; type: "addGroupMembers"; value: null }
        | { routes?: Array<string>; type: "leaveConversation"; value: null }
        | {
            routes?: Array<string>;
            type: "send";
            value: {
              attachments: Array<{
                durationMs?: number;
                height?: number;
                kind: "image" | "video" | "file";
                mimeType: string;
                name: string;
                size: number;
                thumbnailUrl?: string;
                url: string;
                width?: number;
              }>;
              authorId: string;
              authorName: string;
              body: string;
              conversationId: string;
              deletedAt?: number;
              editedAt?: number;
              emoji?: Array<{ id: string; name: string; url: string }>;
              linkPreview: null | {
                description?: string;
                imageUrl?: string;
                siteName?: string;
                title?: string;
                url: string;
                video?: {
                  durationMs?: number;
                  height?: number;
                  url: string;
                  width?: number;
                };
              };
              linkPreviews?: Array<{
                link: string;
                preview?: null | {
                  description?: string;
                  imageUrl?: string;
                  siteName?: string;
                  title?: string;
                  url: string;
                  video?: {
                    durationMs?: number;
                    height?: number;
                    url: string;
                    width?: number;
                  };
                };
              }>;
              mentions?: Array<{ accountId: string; name: string }>;
              messageId: string;
              quote?: {
                attachment?: {
                  durationMs?: number;
                  height?: number;
                  kind: "image" | "video" | "file";
                  mimeType: string;
                  name: string;
                  size: number;
                  thumbnailUrl?: string;
                  url: string;
                  width?: number;
                };
                authorId: string;
                body: string;
                deleted?: boolean;
                messageId?: string;
              };
              sentAt: number;
              threadId?: string;
              threadOnly?: boolean;
            };
          }
        | {
            routes?: Array<string>;
            type: "editMessage";
            value: {
              attachments: Array<{
                durationMs?: number;
                height?: number;
                kind: "image" | "video" | "file";
                mimeType: string;
                name: string;
                size: number;
                thumbnailUrl?: string;
                url: string;
                width?: number;
              }>;
              authorId: string;
              authorName: string;
              body: string;
              conversationId: string;
              deletedAt?: number;
              editedAt?: number;
              emoji?: Array<{ id: string; name: string; url: string }>;
              linkPreview: null | {
                description?: string;
                imageUrl?: string;
                siteName?: string;
                title?: string;
                url: string;
                video?: {
                  durationMs?: number;
                  height?: number;
                  url: string;
                  width?: number;
                };
              };
              linkPreviews?: Array<{
                link: string;
                preview?: null | {
                  description?: string;
                  imageUrl?: string;
                  siteName?: string;
                  title?: string;
                  url: string;
                  video?: {
                    durationMs?: number;
                    height?: number;
                    url: string;
                    width?: number;
                  };
                };
              }>;
              mentions?: Array<{ accountId: string; name: string }>;
              messageId: string;
              quote?: {
                attachment?: {
                  durationMs?: number;
                  height?: number;
                  kind: "image" | "video" | "file";
                  mimeType: string;
                  name: string;
                  size: number;
                  thumbnailUrl?: string;
                  url: string;
                  width?: number;
                };
                authorId: string;
                body: string;
                deleted?: boolean;
                messageId?: string;
              };
              sentAt: number;
              threadId?: string;
              threadOnly?: boolean;
            };
          }
        | { routes?: Array<string>; type: "deleteMessage"; value: null }
        | { routes?: Array<string>; type: "markThreadRead"; value: null }
        | { routes?: Array<string>; type: "markThreadUnread"; value: null }
        | { routes?: Array<string>; type: "setThreadFollowed"; value: null }
        | { routes?: Array<string>; type: "prefetchLinkPreviews"; value: null }
        | { routes?: Array<string>; type: "react"; value: null }
        | { routes?: Array<string>; type: "addCustomEmoji"; value: null }
        | { routes?: Array<string>; type: "removeCustomEmoji"; value: null }
        | { routes?: Array<string>; type: "setQuickReactions"; value: null }
        | { routes?: Array<string>; type: "setTyping"; value: null }
        | { routes?: Array<string>; type: "markActivitySeen"; value: null }
        | { routes?: Array<string>; type: "markRead"; value: null }
        | { routes?: Array<string>; type: "markUnread"; value: null }
        | { routes?: Array<string>; type: "setReading"; value: null }
        | { routes?: Array<string>; type: "clearBadge"; value: null }
        | { routes?: Array<string>; type: "setMuted"; value: null }
        | { routes?: Array<string>; type: "setAlerts"; value: null }
        | { routes?: Array<string>; type: "setSpaceMuted"; value: null }
        | { routes?: Array<string>; type: "setSpaceAlerts"; value: null }
        | {
            routes?: Array<string>;
            type: "setNotificationSettings";
            value: null;
          }
        | { routes?: Array<string>; type: "setPinned"; value: null }
        | { routes?: Array<string>; type: "setShowInInbox"; value: null }
        | {
            routes?: Array<string>;
            type: "createSpace";
            value: { spaceId: string };
          }
        | { routes?: Array<string>; type: "renameSpace"; value: null }
        | { routes?: Array<string>; type: "addSpaceMembers"; value: null }
        | { routes?: Array<string>; type: "inviteToSpace"; value: null }
        | { routes?: Array<string>; type: "acceptSpaceInvite"; value: null }
        | { routes?: Array<string>; type: "declineSpaceInvite"; value: null }
        | {
            routes?: Array<string>;
            type: "createSpaceInviteLink";
            value: {
              code: string;
              createdAt: number;
              createdBy: string;
              expiresAt: null | number;
            };
          }
        | {
            routes?: Array<string>;
            type: "setSpaceInviteLinkExpiry";
            value: {
              code: string;
              createdAt: number;
              createdBy: string;
              expiresAt: null | number;
            };
          }
        | { routes?: Array<string>; type: "revokeSpaceInviteLink"; value: null }
        | {
            routes?: Array<string>;
            type: "joinSpaceWithLink";
            value: { spaceId: string };
          }
        | { routes?: Array<string>; type: "removeSpaceMember"; value: null }
        | {
            routes?: Array<string>;
            type: "createSpaceRole";
            value: { roleId: string };
          }
        | { routes?: Array<string>; type: "updateSpaceRole"; value: null }
        | { routes?: Array<string>; type: "deleteSpaceRole"; value: null }
        | { routes?: Array<string>; type: "setSpaceMemberRole"; value: null }
        | {
            routes?: Array<string>;
            type: "setEveryonePermissions";
            value: null;
          }
        | { routes?: Array<string>; type: "orderPins"; value: null }
        | { routes?: Array<string>; type: "orderPinsForEveryone"; value: null }
        | { routes?: Array<string>; type: "moveChannel"; value: null }
        | { routes?: Array<string>; type: "updateSpace"; value: null }
        | { routes?: Array<string>; type: "updateChannel"; value: null }
        | {
            routes?: Array<string>;
            type: "createChannel";
            value: { conversationId: string };
          }
        | { routes?: Array<string>; type: "renameChannel"; value: null }
        | { routes?: Array<string>; type: "pinChannel"; value: null }
        | { routes?: Array<string>; type: "pinChannelForEveryone"; value: null }
        | { routes?: Array<string>; type: "deleteChannel"; value: null }
        | { routes?: Array<string>; type: "registerPushToken"; value: null }
        | { routes?: Array<string>; type: "unregisterPushToken"; value: null },
        Name
      >;
      dispatchQueries: FunctionReference<
        "query",
        "internal",
        {
          identity: null | {
            accountId?: string;
            email?: string;
            home?: string;
            issuer: string;
            name?: string;
            subject: string;
            tokenIdentifier: string;
          };
          requests: Array<{
            lastChanged: string;
            operation: { args: any; type: string };
            plugin: string;
            version: string;
          }>;
        },
        Array<
          | null
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "inbox";
              value: Array<{
                alerts?: "all" | "mentions" | "none";
                changedAt?: number;
                conversationId: string;
                kind: "direct" | "group" | "channel";
                lastMessage: null | {
                  attachments: Array<{
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  }>;
                  authorId: string;
                  authorName: string;
                  body: string;
                  conversationId: string;
                  deletedAt?: number;
                  editedAt?: number;
                  emoji?: Array<{ id: string; name: string; url: string }>;
                  linkPreview: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                  linkPreviews?: Array<{
                    link: string;
                    preview?: null | {
                      description?: string;
                      imageUrl?: string;
                      siteName?: string;
                      title?: string;
                      url: string;
                      video?: {
                        durationMs?: number;
                        height?: number;
                        url: string;
                        width?: number;
                      };
                    };
                  }>;
                  mentions?: Array<{ accountId: string; name: string }>;
                  messageId: string;
                  quote?: {
                    attachment?: {
                      durationMs?: number;
                      height?: number;
                      kind: "image" | "video" | "file";
                      mimeType: string;
                      name: string;
                      size: number;
                      thumbnailUrl?: string;
                      url: string;
                      width?: number;
                    };
                    authorId: string;
                    body: string;
                    deleted?: boolean;
                    messageId?: string;
                  };
                  sentAt: number;
                  threadId?: string;
                  threadOnly?: boolean;
                };
                members: Array<string>;
                muted: boolean;
                name: null | string;
                photoUrl?: string;
                pinnedAt?: number;
                readAt?: number;
                showInInbox?: boolean;
                spaceId: null | string;
                spaceName?: string;
                unreadCount: number;
                updatedAt: number;
              }>;
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "inboxPage";
              value: {
                conversationIds: Array<string>;
                next: null | number;
                pinned: Array<string>;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "inboxConversations";
              value: Array<string>;
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "activity";
              value:
                | Array<
                    | {
                        at: number;
                        authors: Array<string>;
                        conversation: {
                          conversationId: string;
                          kind: "direct" | "group" | "channel";
                          members: Array<string>;
                          name: null | string;
                          spaceId: null | string;
                          spaceName?: string;
                        };
                        count: number;
                        key: string;
                        kind: "messages";
                        latest: {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        seenAt?: number;
                        seenThrough?: number;
                      }
                    | {
                        at: number;
                        conversation: {
                          conversationId: string;
                          kind: "direct" | "group" | "channel";
                          members: Array<string>;
                          name: null | string;
                          spaceId: null | string;
                          spaceName?: string;
                        };
                        key: string;
                        kind: "reactions";
                        message: {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        reactions: Array<{
                          accountId: string;
                          attachment?: number;
                          custom?: { id: string; url: string };
                          emoji: string;
                          link?: number;
                          messageId: string;
                          reactedAt: number;
                        }>;
                        seenAt?: number;
                        seenThrough?: number;
                      }
                    | {
                        at: number;
                        conversation: {
                          conversationId: string;
                          kind: "direct" | "group" | "channel";
                          members: Array<string>;
                          name: null | string;
                          spaceId: null | string;
                          spaceName?: string;
                        };
                        key: string;
                        kind: "mention";
                        message: {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        said?:
                          | { kind: "name" }
                          | { keyword: string; kind: "keyword" };
                        seenAt?: number;
                        seenThrough?: number;
                      }
                    | {
                        at: number;
                        conversation: {
                          conversationId: string;
                          kind: "direct" | "group" | "channel";
                          members: Array<string>;
                          name: null | string;
                          spaceId: null | string;
                          spaceName?: string;
                        };
                        key: string;
                        kind: "reply";
                        message: {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        seenAt?: number;
                        seenThrough?: number;
                      }
                    | {
                        at: number;
                        authors: Array<string>;
                        conversation: {
                          conversationId: string;
                          kind: "direct" | "group" | "channel";
                          members: Array<string>;
                          name: null | string;
                          spaceId: null | string;
                          spaceName?: string;
                        };
                        count: number;
                        key: string;
                        kind: "thread";
                        latest: {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        root: null | {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        seenAt?: number;
                        seenThrough?: number;
                        threadId: string;
                      }
                  >
                | {
                    conversations: Array<{
                      conversationId: string;
                      kind: "direct" | "group" | "channel";
                      members: Array<string>;
                      name: null | string;
                      spaceId: null | string;
                      spaceName?: string;
                    }>;
                    items: Array<
                      | {
                          at: number;
                          authors: Array<string>;
                          conversationId: string;
                          count: number;
                          key: string;
                          kind: "messages";
                          latest: {
                            attachments: Array<{
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            }>;
                            authorId: string;
                            authorName: string;
                            body: string;
                            conversationId: string;
                            deletedAt?: number;
                            editedAt?: number;
                            emoji?: Array<{
                              id: string;
                              name: string;
                              url: string;
                            }>;
                            linkPreview: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                            linkPreviews?: Array<{
                              link: string;
                              preview?: null | {
                                description?: string;
                                imageUrl?: string;
                                siteName?: string;
                                title?: string;
                                url: string;
                                video?: {
                                  durationMs?: number;
                                  height?: number;
                                  url: string;
                                  width?: number;
                                };
                              };
                            }>;
                            mentions?: Array<{
                              accountId: string;
                              name: string;
                            }>;
                            messageId: string;
                            quote?: {
                              attachment?: {
                                durationMs?: number;
                                height?: number;
                                kind: "image" | "video" | "file";
                                mimeType: string;
                                name: string;
                                size: number;
                                thumbnailUrl?: string;
                                url: string;
                                width?: number;
                              };
                              authorId: string;
                              body: string;
                              deleted?: boolean;
                              messageId?: string;
                            };
                            sentAt: number;
                            threadId?: string;
                            threadOnly?: boolean;
                          };
                          seenAt?: number;
                          seenThrough?: number;
                        }
                      | {
                          at: number;
                          conversationId: string;
                          key: string;
                          kind: "reactions";
                          message: {
                            attachments: Array<{
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            }>;
                            authorId: string;
                            authorName: string;
                            body: string;
                            conversationId: string;
                            deletedAt?: number;
                            editedAt?: number;
                            emoji?: Array<{
                              id: string;
                              name: string;
                              url: string;
                            }>;
                            linkPreview: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                            linkPreviews?: Array<{
                              link: string;
                              preview?: null | {
                                description?: string;
                                imageUrl?: string;
                                siteName?: string;
                                title?: string;
                                url: string;
                                video?: {
                                  durationMs?: number;
                                  height?: number;
                                  url: string;
                                  width?: number;
                                };
                              };
                            }>;
                            mentions?: Array<{
                              accountId: string;
                              name: string;
                            }>;
                            messageId: string;
                            quote?: {
                              attachment?: {
                                durationMs?: number;
                                height?: number;
                                kind: "image" | "video" | "file";
                                mimeType: string;
                                name: string;
                                size: number;
                                thumbnailUrl?: string;
                                url: string;
                                width?: number;
                              };
                              authorId: string;
                              body: string;
                              deleted?: boolean;
                              messageId?: string;
                            };
                            sentAt: number;
                            threadId?: string;
                            threadOnly?: boolean;
                          };
                          reactions: Array<{
                            accountId: string;
                            attachment?: number;
                            custom?: { id: string; url: string };
                            emoji: string;
                            link?: number;
                            messageId: string;
                            reactedAt: number;
                          }>;
                          seenAt?: number;
                          seenThrough?: number;
                        }
                      | {
                          at: number;
                          conversationId: string;
                          key: string;
                          kind: "mention";
                          message: {
                            attachments: Array<{
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            }>;
                            authorId: string;
                            authorName: string;
                            body: string;
                            conversationId: string;
                            deletedAt?: number;
                            editedAt?: number;
                            emoji?: Array<{
                              id: string;
                              name: string;
                              url: string;
                            }>;
                            linkPreview: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                            linkPreviews?: Array<{
                              link: string;
                              preview?: null | {
                                description?: string;
                                imageUrl?: string;
                                siteName?: string;
                                title?: string;
                                url: string;
                                video?: {
                                  durationMs?: number;
                                  height?: number;
                                  url: string;
                                  width?: number;
                                };
                              };
                            }>;
                            mentions?: Array<{
                              accountId: string;
                              name: string;
                            }>;
                            messageId: string;
                            quote?: {
                              attachment?: {
                                durationMs?: number;
                                height?: number;
                                kind: "image" | "video" | "file";
                                mimeType: string;
                                name: string;
                                size: number;
                                thumbnailUrl?: string;
                                url: string;
                                width?: number;
                              };
                              authorId: string;
                              body: string;
                              deleted?: boolean;
                              messageId?: string;
                            };
                            sentAt: number;
                            threadId?: string;
                            threadOnly?: boolean;
                          };
                          said?:
                            | { kind: "name" }
                            | { keyword: string; kind: "keyword" };
                          seenAt?: number;
                          seenThrough?: number;
                        }
                      | {
                          at: number;
                          conversationId: string;
                          key: string;
                          kind: "reply";
                          message: {
                            attachments: Array<{
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            }>;
                            authorId: string;
                            authorName: string;
                            body: string;
                            conversationId: string;
                            deletedAt?: number;
                            editedAt?: number;
                            emoji?: Array<{
                              id: string;
                              name: string;
                              url: string;
                            }>;
                            linkPreview: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                            linkPreviews?: Array<{
                              link: string;
                              preview?: null | {
                                description?: string;
                                imageUrl?: string;
                                siteName?: string;
                                title?: string;
                                url: string;
                                video?: {
                                  durationMs?: number;
                                  height?: number;
                                  url: string;
                                  width?: number;
                                };
                              };
                            }>;
                            mentions?: Array<{
                              accountId: string;
                              name: string;
                            }>;
                            messageId: string;
                            quote?: {
                              attachment?: {
                                durationMs?: number;
                                height?: number;
                                kind: "image" | "video" | "file";
                                mimeType: string;
                                name: string;
                                size: number;
                                thumbnailUrl?: string;
                                url: string;
                                width?: number;
                              };
                              authorId: string;
                              body: string;
                              deleted?: boolean;
                              messageId?: string;
                            };
                            sentAt: number;
                            threadId?: string;
                            threadOnly?: boolean;
                          };
                          seenAt?: number;
                          seenThrough?: number;
                        }
                      | {
                          at: number;
                          authors: Array<string>;
                          conversationId: string;
                          count: number;
                          key: string;
                          kind: "thread";
                          latest: {
                            attachments: Array<{
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            }>;
                            authorId: string;
                            authorName: string;
                            body: string;
                            conversationId: string;
                            deletedAt?: number;
                            editedAt?: number;
                            emoji?: Array<{
                              id: string;
                              name: string;
                              url: string;
                            }>;
                            linkPreview: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                            linkPreviews?: Array<{
                              link: string;
                              preview?: null | {
                                description?: string;
                                imageUrl?: string;
                                siteName?: string;
                                title?: string;
                                url: string;
                                video?: {
                                  durationMs?: number;
                                  height?: number;
                                  url: string;
                                  width?: number;
                                };
                              };
                            }>;
                            mentions?: Array<{
                              accountId: string;
                              name: string;
                            }>;
                            messageId: string;
                            quote?: {
                              attachment?: {
                                durationMs?: number;
                                height?: number;
                                kind: "image" | "video" | "file";
                                mimeType: string;
                                name: string;
                                size: number;
                                thumbnailUrl?: string;
                                url: string;
                                width?: number;
                              };
                              authorId: string;
                              body: string;
                              deleted?: boolean;
                              messageId?: string;
                            };
                            sentAt: number;
                            threadId?: string;
                            threadOnly?: boolean;
                          };
                          root: null | {
                            attachments: Array<{
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            }>;
                            authorId: string;
                            authorName: string;
                            body: string;
                            conversationId: string;
                            deletedAt?: number;
                            editedAt?: number;
                            emoji?: Array<{
                              id: string;
                              name: string;
                              url: string;
                            }>;
                            linkPreview: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                            linkPreviews?: Array<{
                              link: string;
                              preview?: null | {
                                description?: string;
                                imageUrl?: string;
                                siteName?: string;
                                title?: string;
                                url: string;
                                video?: {
                                  durationMs?: number;
                                  height?: number;
                                  url: string;
                                  width?: number;
                                };
                              };
                            }>;
                            mentions?: Array<{
                              accountId: string;
                              name: string;
                            }>;
                            messageId: string;
                            quote?: {
                              attachment?: {
                                durationMs?: number;
                                height?: number;
                                kind: "image" | "video" | "file";
                                mimeType: string;
                                name: string;
                                size: number;
                                thumbnailUrl?: string;
                                url: string;
                                width?: number;
                              };
                              authorId: string;
                              body: string;
                              deleted?: boolean;
                              messageId?: string;
                            };
                            sentAt: number;
                            threadId?: string;
                            threadOnly?: boolean;
                          };
                          seenAt?: number;
                          seenThrough?: number;
                          threadId: string;
                        }
                    >;
                  };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "notificationSettings";
              value: {
                channelAlerts?: "all" | "mentions" | "none";
                channels: boolean;
                directMessages: boolean;
                enabled: boolean;
                groupAlerts?: "all" | "mentions" | "none";
                groups: boolean;
                invites: boolean;
                keywords?: Array<string>;
                reactions: boolean;
                replies?: boolean;
                threadReplies?: boolean;
                yourName?: boolean;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "conversation";
              value: null | {
                alerts?: "all" | "mentions" | "none";
                changedAt?: number;
                conversationId: string;
                kind: "direct" | "group" | "channel";
                lastMessage: null | {
                  attachments: Array<{
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  }>;
                  authorId: string;
                  authorName: string;
                  body: string;
                  conversationId: string;
                  deletedAt?: number;
                  editedAt?: number;
                  emoji?: Array<{ id: string; name: string; url: string }>;
                  linkPreview: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                  linkPreviews?: Array<{
                    link: string;
                    preview?: null | {
                      description?: string;
                      imageUrl?: string;
                      siteName?: string;
                      title?: string;
                      url: string;
                      video?: {
                        durationMs?: number;
                        height?: number;
                        url: string;
                        width?: number;
                      };
                    };
                  }>;
                  mentions?: Array<{ accountId: string; name: string }>;
                  messageId: string;
                  quote?: {
                    attachment?: {
                      durationMs?: number;
                      height?: number;
                      kind: "image" | "video" | "file";
                      mimeType: string;
                      name: string;
                      size: number;
                      thumbnailUrl?: string;
                      url: string;
                      width?: number;
                    };
                    authorId: string;
                    body: string;
                    deleted?: boolean;
                    messageId?: string;
                  };
                  sentAt: number;
                  threadId?: string;
                  threadOnly?: boolean;
                };
                members: Array<string>;
                muted: boolean;
                name: null | string;
                photoUrl?: string;
                pinnedAt?: number;
                readAt?: number;
                showInInbox?: boolean;
                spaceId: null | string;
                spaceName?: string;
                unreadCount: number;
                updatedAt: number;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "list";
              value: {
                hasNewer: boolean;
                hasOlder: boolean;
                messages: Array<{
                  attachments: Array<{
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  }>;
                  authorId: string;
                  authorName: string;
                  body: string;
                  conversationId: string;
                  deletedAt?: number;
                  editedAt?: number;
                  emoji?: Array<{ id: string; name: string; url: string }>;
                  linkPreview: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                  linkPreviews?: Array<{
                    link: string;
                    preview?: null | {
                      description?: string;
                      imageUrl?: string;
                      siteName?: string;
                      title?: string;
                      url: string;
                      video?: {
                        durationMs?: number;
                        height?: number;
                        url: string;
                        width?: number;
                      };
                    };
                  }>;
                  mentions?: Array<{ accountId: string; name: string }>;
                  messageId: string;
                  quote?: {
                    attachment?: {
                      durationMs?: number;
                      height?: number;
                      kind: "image" | "video" | "file";
                      mimeType: string;
                      name: string;
                      size: number;
                      thumbnailUrl?: string;
                      url: string;
                      width?: number;
                    };
                    authorId: string;
                    body: string;
                    deleted?: boolean;
                    messageId?: string;
                  };
                  sentAt: number;
                  threadId?: string;
                  threadOnly?: boolean;
                }>;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "searchMessages";
              value: {
                conversations: Array<{
                  conversationId: string;
                  kind: "direct" | "group" | "channel";
                  members: Array<string>;
                  name: null | string;
                  spaceId: null | string;
                  spaceName?: string;
                }>;
                messages: Array<{
                  attachments: Array<{
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  }>;
                  authorId: string;
                  authorName: string;
                  body: string;
                  conversationId: string;
                  deletedAt?: number;
                  editedAt?: number;
                  emoji?: Array<{ id: string; name: string; url: string }>;
                  linkPreview: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                  linkPreviews?: Array<{
                    link: string;
                    preview?: null | {
                      description?: string;
                      imageUrl?: string;
                      siteName?: string;
                      title?: string;
                      url: string;
                      video?: {
                        durationMs?: number;
                        height?: number;
                        url: string;
                        width?: number;
                      };
                    };
                  }>;
                  mentions?: Array<{ accountId: string; name: string }>;
                  messageId: string;
                  quote?: {
                    attachment?: {
                      durationMs?: number;
                      height?: number;
                      kind: "image" | "video" | "file";
                      mimeType: string;
                      name: string;
                      size: number;
                      thumbnailUrl?: string;
                      url: string;
                      width?: number;
                    };
                    authorId: string;
                    body: string;
                    deleted?: boolean;
                    messageId?: string;
                  };
                  sentAt: number;
                  threadId?: string;
                  threadOnly?: boolean;
                }>;
                moreScopes?: string;
                next: string | null;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "memberEvents";
              value: Array<{
                accountId: string;
                at: number;
                by?: string;
                eventId: string;
                kind: "joined" | "left";
              }>;
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "reactions";
              value: Array<{
                accountId: string;
                attachment?: number;
                custom?: { id: string; url: string };
                emoji: string;
                link?: number;
                messageId: string;
                reactedAt: number;
              }>;
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "quickReactions";
              value: null | {
                reactions: Array<{
                  custom?: { id: string; url: string };
                  emoji: string;
                }>;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "customEmoji";
              value: {
                emoji: Array<{
                  addedAt: number;
                  addedBy: string;
                  id: string;
                  name: string;
                  url: string;
                }>;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "typing";
              value: Array<{
                accountId: string;
                expiresIn: number;
                startedAt: number;
                typedAt: number;
              }>;
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "thread";
              value: {
                hasNewer: boolean;
                hasOlder: boolean;
                messages: Array<{
                  attachments: Array<{
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  }>;
                  authorId: string;
                  authorName: string;
                  body: string;
                  conversationId: string;
                  deletedAt?: number;
                  editedAt?: number;
                  emoji?: Array<{ id: string; name: string; url: string }>;
                  linkPreview: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                  linkPreviews?: Array<{
                    link: string;
                    preview?: null | {
                      description?: string;
                      imageUrl?: string;
                      siteName?: string;
                      title?: string;
                      url: string;
                      video?: {
                        durationMs?: number;
                        height?: number;
                        url: string;
                        width?: number;
                      };
                    };
                  }>;
                  mentions?: Array<{ accountId: string; name: string }>;
                  messageId: string;
                  quote?: {
                    attachment?: {
                      durationMs?: number;
                      height?: number;
                      kind: "image" | "video" | "file";
                      mimeType: string;
                      name: string;
                      size: number;
                      thumbnailUrl?: string;
                      url: string;
                      width?: number;
                    };
                    authorId: string;
                    body: string;
                    deleted?: boolean;
                    messageId?: string;
                  };
                  sentAt: number;
                  threadId?: string;
                  threadOnly?: boolean;
                }>;
                root: null | {
                  attachments: Array<{
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  }>;
                  authorId: string;
                  authorName: string;
                  body: string;
                  conversationId: string;
                  deletedAt?: number;
                  editedAt?: number;
                  emoji?: Array<{ id: string; name: string; url: string }>;
                  linkPreview: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                  linkPreviews?: Array<{
                    link: string;
                    preview?: null | {
                      description?: string;
                      imageUrl?: string;
                      siteName?: string;
                      title?: string;
                      url: string;
                      video?: {
                        durationMs?: number;
                        height?: number;
                        url: string;
                        width?: number;
                      };
                    };
                  }>;
                  mentions?: Array<{ accountId: string; name: string }>;
                  messageId: string;
                  quote?: {
                    attachment?: {
                      durationMs?: number;
                      height?: number;
                      kind: "image" | "video" | "file";
                      mimeType: string;
                      name: string;
                      size: number;
                      thumbnailUrl?: string;
                      url: string;
                      width?: number;
                    };
                    authorId: string;
                    body: string;
                    deleted?: boolean;
                    messageId?: string;
                  };
                  sentAt: number;
                  threadId?: string;
                  threadOnly?: boolean;
                };
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "threadSummaries";
              value: Array<{
                lastReplyAt: number;
                repliers: Array<string>;
                replyCount: number;
                threadId: string;
              }>;
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "threads";
              value: {
                hasMore: boolean;
                threads: Array<{
                  conversationId: string;
                  following: boolean;
                  lastReadAt: null | number;
                  lastReplyAt: number;
                  repliers: Array<string>;
                  replyCount: number;
                  root: null | {
                    attachments: Array<{
                      durationMs?: number;
                      height?: number;
                      kind: "image" | "video" | "file";
                      mimeType: string;
                      name: string;
                      size: number;
                      thumbnailUrl?: string;
                      url: string;
                      width?: number;
                    }>;
                    authorId: string;
                    authorName: string;
                    body: string;
                    conversationId: string;
                    deletedAt?: number;
                    editedAt?: number;
                    emoji?: Array<{ id: string; name: string; url: string }>;
                    linkPreview: null | {
                      description?: string;
                      imageUrl?: string;
                      siteName?: string;
                      title?: string;
                      url: string;
                      video?: {
                        durationMs?: number;
                        height?: number;
                        url: string;
                        width?: number;
                      };
                    };
                    linkPreviews?: Array<{
                      link: string;
                      preview?: null | {
                        description?: string;
                        imageUrl?: string;
                        siteName?: string;
                        title?: string;
                        url: string;
                        video?: {
                          durationMs?: number;
                          height?: number;
                          url: string;
                          width?: number;
                        };
                      };
                    }>;
                    mentions?: Array<{ accountId: string; name: string }>;
                    messageId: string;
                    quote?: {
                      attachment?: {
                        durationMs?: number;
                        height?: number;
                        kind: "image" | "video" | "file";
                        mimeType: string;
                        name: string;
                        size: number;
                        thumbnailUrl?: string;
                        url: string;
                        width?: number;
                      };
                      authorId: string;
                      body: string;
                      deleted?: boolean;
                      messageId?: string;
                    };
                    sentAt: number;
                    threadId?: string;
                    threadOnly?: boolean;
                  };
                  threadId: string;
                  unreadCount: number;
                }>;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "inboxThreads";
              value: Array<{
                conversation: {
                  conversationId: string;
                  kind: "direct" | "group" | "channel";
                  members: Array<string>;
                  name: null | string;
                  spaceId: null | string;
                  spaceName?: string;
                };
                conversationId: string;
                following: boolean;
                lastReadAt: null | number;
                lastReplyAt: number;
                latest: null | {
                  attachments: Array<{
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  }>;
                  authorId: string;
                  authorName: string;
                  body: string;
                  conversationId: string;
                  deletedAt?: number;
                  editedAt?: number;
                  emoji?: Array<{ id: string; name: string; url: string }>;
                  linkPreview: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                  linkPreviews?: Array<{
                    link: string;
                    preview?: null | {
                      description?: string;
                      imageUrl?: string;
                      siteName?: string;
                      title?: string;
                      url: string;
                      video?: {
                        durationMs?: number;
                        height?: number;
                        url: string;
                        width?: number;
                      };
                    };
                  }>;
                  mentions?: Array<{ accountId: string; name: string }>;
                  messageId: string;
                  quote?: {
                    attachment?: {
                      durationMs?: number;
                      height?: number;
                      kind: "image" | "video" | "file";
                      mimeType: string;
                      name: string;
                      size: number;
                      thumbnailUrl?: string;
                      url: string;
                      width?: number;
                    };
                    authorId: string;
                    body: string;
                    deleted?: boolean;
                    messageId?: string;
                  };
                  sentAt: number;
                  threadId?: string;
                  threadOnly?: boolean;
                };
                repliers: Array<string>;
                replyCount: number;
                root: null | {
                  attachments: Array<{
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  }>;
                  authorId: string;
                  authorName: string;
                  body: string;
                  conversationId: string;
                  deletedAt?: number;
                  editedAt?: number;
                  emoji?: Array<{ id: string; name: string; url: string }>;
                  linkPreview: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                  linkPreviews?: Array<{
                    link: string;
                    preview?: null | {
                      description?: string;
                      imageUrl?: string;
                      siteName?: string;
                      title?: string;
                      url: string;
                      video?: {
                        durationMs?: number;
                        height?: number;
                        url: string;
                        width?: number;
                      };
                    };
                  }>;
                  mentions?: Array<{ accountId: string; name: string }>;
                  messageId: string;
                  quote?: {
                    attachment?: {
                      durationMs?: number;
                      height?: number;
                      kind: "image" | "video" | "file";
                      mimeType: string;
                      name: string;
                      size: number;
                      thumbnailUrl?: string;
                      url: string;
                      width?: number;
                    };
                    authorId: string;
                    body: string;
                    deleted?: boolean;
                    messageId?: string;
                  };
                  sentAt: number;
                  threadId?: string;
                  threadOnly?: boolean;
                };
                threadId: string;
                unreadCount: number;
              }>;
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "threadState";
              value: { following: boolean; lastReadAt: null | number };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "linkPreviews";
              value: Array<{
                link: string;
                preview?: null | {
                  description?: string;
                  imageUrl?: string;
                  siteName?: string;
                  title?: string;
                  url: string;
                  video?: {
                    durationMs?: number;
                    height?: number;
                    url: string;
                    width?: number;
                  };
                };
              }>;
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "spaces";
              value: Array<{
                alerts?: "all" | "mentions" | "none";
                bannerUrl?: string;
                channels: Array<{
                  alerts?: "all" | "mentions" | "none";
                  conversationId: string;
                  joinMuted?: boolean;
                  joinShowsInInbox?: boolean;
                  muted?: boolean;
                  name: string;
                  photoUrl?: string;
                  pinned?: boolean;
                  pinnedForEveryone?: boolean;
                  position: number;
                  showInInbox?: boolean;
                  unreadCount: number;
                }>;
                everyonePermissions?: Array<string>;
                everyonePins?: Array<{
                  alerts?: "all" | "mentions" | "none";
                  conversationId: string;
                  joinMuted?: boolean;
                  joinShowsInInbox?: boolean;
                  muted?: boolean;
                  name: string;
                  photoUrl?: string;
                  pinned?: boolean;
                  pinnedForEveryone?: boolean;
                  position: number;
                  showInInbox?: boolean;
                  unreadCount: number;
                }>;
                invited?: Array<string>;
                joinedAt?: number;
                memberCount?: number;
                members: Array<{
                  accountId: string;
                  role: "owner" | "member";
                  roleIds?: Array<string>;
                }>;
                moreChannels?: boolean;
                moreInvited?: boolean;
                moreMembers?: boolean;
                muted?: boolean;
                name: string;
                permissions?: Array<string>;
                photoUrl?: string;
                pinnedChannels?: Array<{
                  alerts?: "all" | "mentions" | "none";
                  conversationId: string;
                  joinMuted?: boolean;
                  joinShowsInInbox?: boolean;
                  muted?: boolean;
                  name: string;
                  photoUrl?: string;
                  pinned?: boolean;
                  pinnedForEveryone?: boolean;
                  position: number;
                  showInInbox?: boolean;
                  unreadCount: number;
                }>;
                role: "owner" | "member";
                roleIds?: Array<string>;
                spaceId: string;
                unreadCount: number;
              }>;
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "space";
              value: null | {
                alerts?: "all" | "mentions" | "none";
                bannerUrl?: string;
                channels: Array<{
                  alerts?: "all" | "mentions" | "none";
                  conversationId: string;
                  joinMuted?: boolean;
                  joinShowsInInbox?: boolean;
                  muted?: boolean;
                  name: string;
                  photoUrl?: string;
                  pinned?: boolean;
                  pinnedForEveryone?: boolean;
                  position: number;
                  showInInbox?: boolean;
                  unreadCount: number;
                }>;
                everyonePermissions?: Array<string>;
                everyonePins?: Array<{
                  alerts?: "all" | "mentions" | "none";
                  conversationId: string;
                  joinMuted?: boolean;
                  joinShowsInInbox?: boolean;
                  muted?: boolean;
                  name: string;
                  photoUrl?: string;
                  pinned?: boolean;
                  pinnedForEveryone?: boolean;
                  position: number;
                  showInInbox?: boolean;
                  unreadCount: number;
                }>;
                invited?: Array<string>;
                joinedAt?: number;
                memberCount?: number;
                members: Array<{
                  accountId: string;
                  role: "owner" | "member";
                  roleIds?: Array<string>;
                }>;
                moreChannels?: boolean;
                moreInvited?: boolean;
                moreMembers?: boolean;
                muted?: boolean;
                name: string;
                permissions?: Array<string>;
                photoUrl?: string;
                pinnedChannels?: Array<{
                  alerts?: "all" | "mentions" | "none";
                  conversationId: string;
                  joinMuted?: boolean;
                  joinShowsInInbox?: boolean;
                  muted?: boolean;
                  name: string;
                  photoUrl?: string;
                  pinned?: boolean;
                  pinnedForEveryone?: boolean;
                  position: number;
                  showInInbox?: boolean;
                  unreadCount: number;
                }>;
                role: "owner" | "member";
                roleIds?: Array<string>;
                spaceId: string;
                unreadCount: number;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "spaceMembers";
              value: null | {
                members: Array<{
                  accountId: string;
                  role: "owner" | "member";
                  roleIds?: Array<string>;
                }>;
                next: null | string;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "spaceChannels";
              value: null | {
                channels: Array<{
                  alerts?: "all" | "mentions" | "none";
                  conversationId: string;
                  joinMuted?: boolean;
                  joinShowsInInbox?: boolean;
                  muted?: boolean;
                  name: string;
                  photoUrl?: string;
                  pinned?: boolean;
                  pinnedForEveryone?: boolean;
                  position: number;
                  showInInbox?: boolean;
                  unreadCount: number;
                }>;
                next: null | number;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "spaceRoles";
              value: null | {
                roles: Array<{
                  admin: boolean;
                  color?: string;
                  name: string;
                  permissions: Array<string>;
                  position: number;
                  roleId: string;
                }>;
              };
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "spaceInvites";
              value: Array<{
                invitedAt: number;
                invitedBy: string;
                memberCount: number;
                name: string;
                photoUrl?: string;
                spaceId: string;
              }>;
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "spaceInviteLinks";
              value: Array<{
                code: string;
                createdAt: number;
                createdBy: string;
                expiresAt: null | number;
              }>;
            }
          | {
              answered?: Array<{
                request: {
                  lastChanged: string;
                  operation: { args: any; type: string };
                  plugin: string;
                  version: string;
                };
                routes?: Array<string>;
                value: any;
              }>;
              include?: Array<{
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              }>;
              routes?: Array<string>;
              type: "spaceInviteLinkPreview";
              value: null | {
                expiresAt: null | number;
                isMember: boolean;
                memberCount: number;
                name: string;
                photoUrl?: string;
                spaceId: string;
              };
            }
        >,
        Name
      >;
      dispatchQuery: FunctionReference<
        "query",
        "internal",
        {
          identity: null | {
            accountId?: string;
            email?: string;
            home?: string;
            issuer: string;
            name?: string;
            subject: string;
            tokenIdentifier: string;
          };
          include?: boolean;
          lastChanged: "0.1.0";
          operation:
            | { args: { channels?: boolean }; type: "inbox" }
            | {
                args: { before?: number; channels?: boolean; limit?: number };
                type: "inboxPage";
              }
            | { args: { channels?: boolean }; type: "inboxConversations" }
            | {
                args: {
                  aboutYou?: boolean;
                  compact?: boolean;
                  mentions?: boolean;
                  threads?: boolean;
                };
                type: "activity";
              }
            | { args: {}; type: "notificationSettings" }
            | { args: { conversationId: string }; type: "conversation" }
            | {
                args: {
                  after?: number;
                  around?: string;
                  before?: number;
                  conversationId: string;
                  limit?: number;
                };
                type: "list";
              }
            | {
                args: {
                  afterConversation?: string;
                  conversationId?: string;
                  cursor?: string;
                  related?: Array<string>;
                  text: string;
                };
                type: "searchMessages";
              }
            | { args: { conversationId: string }; type: "memberEvents" }
            | {
                args: {
                  conversationId: string;
                  messageIds?: Array<string>;
                  since?: number;
                };
                type: "reactions";
              }
            | { args: {}; type: "quickReactions" }
            | { args: { spaceId?: string }; type: "customEmoji" }
            | {
                args: { conversationId: string; threadId?: string };
                type: "typing";
              }
            | {
                args: {
                  after?: number;
                  before?: number;
                  conversationId: string;
                  limit?: number;
                  threadId: string;
                };
                type: "thread";
              }
            | {
                args: {
                  conversationId: string;
                  messageIds?: Array<string>;
                  since?: number;
                };
                type: "threadSummaries";
              }
            | {
                args: {
                  before?: number;
                  conversationId: string;
                  limit?: number;
                  mine?: boolean;
                };
                type: "threads";
              }
            | { args: {}; type: "inboxThreads" }
            | {
                args: { conversationId: string; threadId: string };
                type: "threadState";
              }
            | { args: { urls: Array<string> }; type: "linkPreviews" }
            | { args: {}; type: "spaces" }
            | { args: { spaceId: string }; type: "space" }
            | {
                args: { after?: string; search?: string; spaceId: string };
                type: "spaceMembers";
              }
            | {
                args: { after?: number; search?: string; spaceId: string };
                type: "spaceChannels";
              }
            | { args: { spaceId: string }; type: "spaceRoles" }
            | { args: {}; type: "spaceInvites" }
            | { args: { spaceId: string }; type: "spaceInviteLinks" }
            | { args: { code: string }; type: "spaceInviteLinkPreview" };
          version: string;
        },
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "inbox";
            value: Array<{
              alerts?: "all" | "mentions" | "none";
              changedAt?: number;
              conversationId: string;
              kind: "direct" | "group" | "channel";
              lastMessage: null | {
                attachments: Array<{
                  durationMs?: number;
                  height?: number;
                  kind: "image" | "video" | "file";
                  mimeType: string;
                  name: string;
                  size: number;
                  thumbnailUrl?: string;
                  url: string;
                  width?: number;
                }>;
                authorId: string;
                authorName: string;
                body: string;
                conversationId: string;
                deletedAt?: number;
                editedAt?: number;
                emoji?: Array<{ id: string; name: string; url: string }>;
                linkPreview: null | {
                  description?: string;
                  imageUrl?: string;
                  siteName?: string;
                  title?: string;
                  url: string;
                  video?: {
                    durationMs?: number;
                    height?: number;
                    url: string;
                    width?: number;
                  };
                };
                linkPreviews?: Array<{
                  link: string;
                  preview?: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                }>;
                mentions?: Array<{ accountId: string; name: string }>;
                messageId: string;
                quote?: {
                  attachment?: {
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  };
                  authorId: string;
                  body: string;
                  deleted?: boolean;
                  messageId?: string;
                };
                sentAt: number;
                threadId?: string;
                threadOnly?: boolean;
              };
              members: Array<string>;
              muted: boolean;
              name: null | string;
              photoUrl?: string;
              pinnedAt?: number;
              readAt?: number;
              showInInbox?: boolean;
              spaceId: null | string;
              spaceName?: string;
              unreadCount: number;
              updatedAt: number;
            }>;
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "inboxPage";
            value: {
              conversationIds: Array<string>;
              next: null | number;
              pinned: Array<string>;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "inboxConversations";
            value: Array<string>;
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "activity";
            value:
              | Array<
                  | {
                      at: number;
                      authors: Array<string>;
                      conversation: {
                        conversationId: string;
                        kind: "direct" | "group" | "channel";
                        members: Array<string>;
                        name: null | string;
                        spaceId: null | string;
                        spaceName?: string;
                      };
                      count: number;
                      key: string;
                      kind: "messages";
                      latest: {
                        attachments: Array<{
                          durationMs?: number;
                          height?: number;
                          kind: "image" | "video" | "file";
                          mimeType: string;
                          name: string;
                          size: number;
                          thumbnailUrl?: string;
                          url: string;
                          width?: number;
                        }>;
                        authorId: string;
                        authorName: string;
                        body: string;
                        conversationId: string;
                        deletedAt?: number;
                        editedAt?: number;
                        emoji?: Array<{
                          id: string;
                          name: string;
                          url: string;
                        }>;
                        linkPreview: null | {
                          description?: string;
                          imageUrl?: string;
                          siteName?: string;
                          title?: string;
                          url: string;
                          video?: {
                            durationMs?: number;
                            height?: number;
                            url: string;
                            width?: number;
                          };
                        };
                        linkPreviews?: Array<{
                          link: string;
                          preview?: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                        }>;
                        mentions?: Array<{ accountId: string; name: string }>;
                        messageId: string;
                        quote?: {
                          attachment?: {
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          };
                          authorId: string;
                          body: string;
                          deleted?: boolean;
                          messageId?: string;
                        };
                        sentAt: number;
                        threadId?: string;
                        threadOnly?: boolean;
                      };
                      seenAt?: number;
                      seenThrough?: number;
                    }
                  | {
                      at: number;
                      conversation: {
                        conversationId: string;
                        kind: "direct" | "group" | "channel";
                        members: Array<string>;
                        name: null | string;
                        spaceId: null | string;
                        spaceName?: string;
                      };
                      key: string;
                      kind: "reactions";
                      message: {
                        attachments: Array<{
                          durationMs?: number;
                          height?: number;
                          kind: "image" | "video" | "file";
                          mimeType: string;
                          name: string;
                          size: number;
                          thumbnailUrl?: string;
                          url: string;
                          width?: number;
                        }>;
                        authorId: string;
                        authorName: string;
                        body: string;
                        conversationId: string;
                        deletedAt?: number;
                        editedAt?: number;
                        emoji?: Array<{
                          id: string;
                          name: string;
                          url: string;
                        }>;
                        linkPreview: null | {
                          description?: string;
                          imageUrl?: string;
                          siteName?: string;
                          title?: string;
                          url: string;
                          video?: {
                            durationMs?: number;
                            height?: number;
                            url: string;
                            width?: number;
                          };
                        };
                        linkPreviews?: Array<{
                          link: string;
                          preview?: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                        }>;
                        mentions?: Array<{ accountId: string; name: string }>;
                        messageId: string;
                        quote?: {
                          attachment?: {
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          };
                          authorId: string;
                          body: string;
                          deleted?: boolean;
                          messageId?: string;
                        };
                        sentAt: number;
                        threadId?: string;
                        threadOnly?: boolean;
                      };
                      reactions: Array<{
                        accountId: string;
                        attachment?: number;
                        custom?: { id: string; url: string };
                        emoji: string;
                        link?: number;
                        messageId: string;
                        reactedAt: number;
                      }>;
                      seenAt?: number;
                      seenThrough?: number;
                    }
                  | {
                      at: number;
                      conversation: {
                        conversationId: string;
                        kind: "direct" | "group" | "channel";
                        members: Array<string>;
                        name: null | string;
                        spaceId: null | string;
                        spaceName?: string;
                      };
                      key: string;
                      kind: "mention";
                      message: {
                        attachments: Array<{
                          durationMs?: number;
                          height?: number;
                          kind: "image" | "video" | "file";
                          mimeType: string;
                          name: string;
                          size: number;
                          thumbnailUrl?: string;
                          url: string;
                          width?: number;
                        }>;
                        authorId: string;
                        authorName: string;
                        body: string;
                        conversationId: string;
                        deletedAt?: number;
                        editedAt?: number;
                        emoji?: Array<{
                          id: string;
                          name: string;
                          url: string;
                        }>;
                        linkPreview: null | {
                          description?: string;
                          imageUrl?: string;
                          siteName?: string;
                          title?: string;
                          url: string;
                          video?: {
                            durationMs?: number;
                            height?: number;
                            url: string;
                            width?: number;
                          };
                        };
                        linkPreviews?: Array<{
                          link: string;
                          preview?: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                        }>;
                        mentions?: Array<{ accountId: string; name: string }>;
                        messageId: string;
                        quote?: {
                          attachment?: {
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          };
                          authorId: string;
                          body: string;
                          deleted?: boolean;
                          messageId?: string;
                        };
                        sentAt: number;
                        threadId?: string;
                        threadOnly?: boolean;
                      };
                      said?:
                        | { kind: "name" }
                        | { keyword: string; kind: "keyword" };
                      seenAt?: number;
                      seenThrough?: number;
                    }
                  | {
                      at: number;
                      conversation: {
                        conversationId: string;
                        kind: "direct" | "group" | "channel";
                        members: Array<string>;
                        name: null | string;
                        spaceId: null | string;
                        spaceName?: string;
                      };
                      key: string;
                      kind: "reply";
                      message: {
                        attachments: Array<{
                          durationMs?: number;
                          height?: number;
                          kind: "image" | "video" | "file";
                          mimeType: string;
                          name: string;
                          size: number;
                          thumbnailUrl?: string;
                          url: string;
                          width?: number;
                        }>;
                        authorId: string;
                        authorName: string;
                        body: string;
                        conversationId: string;
                        deletedAt?: number;
                        editedAt?: number;
                        emoji?: Array<{
                          id: string;
                          name: string;
                          url: string;
                        }>;
                        linkPreview: null | {
                          description?: string;
                          imageUrl?: string;
                          siteName?: string;
                          title?: string;
                          url: string;
                          video?: {
                            durationMs?: number;
                            height?: number;
                            url: string;
                            width?: number;
                          };
                        };
                        linkPreviews?: Array<{
                          link: string;
                          preview?: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                        }>;
                        mentions?: Array<{ accountId: string; name: string }>;
                        messageId: string;
                        quote?: {
                          attachment?: {
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          };
                          authorId: string;
                          body: string;
                          deleted?: boolean;
                          messageId?: string;
                        };
                        sentAt: number;
                        threadId?: string;
                        threadOnly?: boolean;
                      };
                      seenAt?: number;
                      seenThrough?: number;
                    }
                  | {
                      at: number;
                      authors: Array<string>;
                      conversation: {
                        conversationId: string;
                        kind: "direct" | "group" | "channel";
                        members: Array<string>;
                        name: null | string;
                        spaceId: null | string;
                        spaceName?: string;
                      };
                      count: number;
                      key: string;
                      kind: "thread";
                      latest: {
                        attachments: Array<{
                          durationMs?: number;
                          height?: number;
                          kind: "image" | "video" | "file";
                          mimeType: string;
                          name: string;
                          size: number;
                          thumbnailUrl?: string;
                          url: string;
                          width?: number;
                        }>;
                        authorId: string;
                        authorName: string;
                        body: string;
                        conversationId: string;
                        deletedAt?: number;
                        editedAt?: number;
                        emoji?: Array<{
                          id: string;
                          name: string;
                          url: string;
                        }>;
                        linkPreview: null | {
                          description?: string;
                          imageUrl?: string;
                          siteName?: string;
                          title?: string;
                          url: string;
                          video?: {
                            durationMs?: number;
                            height?: number;
                            url: string;
                            width?: number;
                          };
                        };
                        linkPreviews?: Array<{
                          link: string;
                          preview?: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                        }>;
                        mentions?: Array<{ accountId: string; name: string }>;
                        messageId: string;
                        quote?: {
                          attachment?: {
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          };
                          authorId: string;
                          body: string;
                          deleted?: boolean;
                          messageId?: string;
                        };
                        sentAt: number;
                        threadId?: string;
                        threadOnly?: boolean;
                      };
                      root: null | {
                        attachments: Array<{
                          durationMs?: number;
                          height?: number;
                          kind: "image" | "video" | "file";
                          mimeType: string;
                          name: string;
                          size: number;
                          thumbnailUrl?: string;
                          url: string;
                          width?: number;
                        }>;
                        authorId: string;
                        authorName: string;
                        body: string;
                        conversationId: string;
                        deletedAt?: number;
                        editedAt?: number;
                        emoji?: Array<{
                          id: string;
                          name: string;
                          url: string;
                        }>;
                        linkPreview: null | {
                          description?: string;
                          imageUrl?: string;
                          siteName?: string;
                          title?: string;
                          url: string;
                          video?: {
                            durationMs?: number;
                            height?: number;
                            url: string;
                            width?: number;
                          };
                        };
                        linkPreviews?: Array<{
                          link: string;
                          preview?: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                        }>;
                        mentions?: Array<{ accountId: string; name: string }>;
                        messageId: string;
                        quote?: {
                          attachment?: {
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          };
                          authorId: string;
                          body: string;
                          deleted?: boolean;
                          messageId?: string;
                        };
                        sentAt: number;
                        threadId?: string;
                        threadOnly?: boolean;
                      };
                      seenAt?: number;
                      seenThrough?: number;
                      threadId: string;
                    }
                >
              | {
                  conversations: Array<{
                    conversationId: string;
                    kind: "direct" | "group" | "channel";
                    members: Array<string>;
                    name: null | string;
                    spaceId: null | string;
                    spaceName?: string;
                  }>;
                  items: Array<
                    | {
                        at: number;
                        authors: Array<string>;
                        conversationId: string;
                        count: number;
                        key: string;
                        kind: "messages";
                        latest: {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        seenAt?: number;
                        seenThrough?: number;
                      }
                    | {
                        at: number;
                        conversationId: string;
                        key: string;
                        kind: "reactions";
                        message: {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        reactions: Array<{
                          accountId: string;
                          attachment?: number;
                          custom?: { id: string; url: string };
                          emoji: string;
                          link?: number;
                          messageId: string;
                          reactedAt: number;
                        }>;
                        seenAt?: number;
                        seenThrough?: number;
                      }
                    | {
                        at: number;
                        conversationId: string;
                        key: string;
                        kind: "mention";
                        message: {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        said?:
                          | { kind: "name" }
                          | { keyword: string; kind: "keyword" };
                        seenAt?: number;
                        seenThrough?: number;
                      }
                    | {
                        at: number;
                        conversationId: string;
                        key: string;
                        kind: "reply";
                        message: {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        seenAt?: number;
                        seenThrough?: number;
                      }
                    | {
                        at: number;
                        authors: Array<string>;
                        conversationId: string;
                        count: number;
                        key: string;
                        kind: "thread";
                        latest: {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        root: null | {
                          attachments: Array<{
                            durationMs?: number;
                            height?: number;
                            kind: "image" | "video" | "file";
                            mimeType: string;
                            name: string;
                            size: number;
                            thumbnailUrl?: string;
                            url: string;
                            width?: number;
                          }>;
                          authorId: string;
                          authorName: string;
                          body: string;
                          conversationId: string;
                          deletedAt?: number;
                          editedAt?: number;
                          emoji?: Array<{
                            id: string;
                            name: string;
                            url: string;
                          }>;
                          linkPreview: null | {
                            description?: string;
                            imageUrl?: string;
                            siteName?: string;
                            title?: string;
                            url: string;
                            video?: {
                              durationMs?: number;
                              height?: number;
                              url: string;
                              width?: number;
                            };
                          };
                          linkPreviews?: Array<{
                            link: string;
                            preview?: null | {
                              description?: string;
                              imageUrl?: string;
                              siteName?: string;
                              title?: string;
                              url: string;
                              video?: {
                                durationMs?: number;
                                height?: number;
                                url: string;
                                width?: number;
                              };
                            };
                          }>;
                          mentions?: Array<{ accountId: string; name: string }>;
                          messageId: string;
                          quote?: {
                            attachment?: {
                              durationMs?: number;
                              height?: number;
                              kind: "image" | "video" | "file";
                              mimeType: string;
                              name: string;
                              size: number;
                              thumbnailUrl?: string;
                              url: string;
                              width?: number;
                            };
                            authorId: string;
                            body: string;
                            deleted?: boolean;
                            messageId?: string;
                          };
                          sentAt: number;
                          threadId?: string;
                          threadOnly?: boolean;
                        };
                        seenAt?: number;
                        seenThrough?: number;
                        threadId: string;
                      }
                  >;
                };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "notificationSettings";
            value: {
              channelAlerts?: "all" | "mentions" | "none";
              channels: boolean;
              directMessages: boolean;
              enabled: boolean;
              groupAlerts?: "all" | "mentions" | "none";
              groups: boolean;
              invites: boolean;
              keywords?: Array<string>;
              reactions: boolean;
              replies?: boolean;
              threadReplies?: boolean;
              yourName?: boolean;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "conversation";
            value: null | {
              alerts?: "all" | "mentions" | "none";
              changedAt?: number;
              conversationId: string;
              kind: "direct" | "group" | "channel";
              lastMessage: null | {
                attachments: Array<{
                  durationMs?: number;
                  height?: number;
                  kind: "image" | "video" | "file";
                  mimeType: string;
                  name: string;
                  size: number;
                  thumbnailUrl?: string;
                  url: string;
                  width?: number;
                }>;
                authorId: string;
                authorName: string;
                body: string;
                conversationId: string;
                deletedAt?: number;
                editedAt?: number;
                emoji?: Array<{ id: string; name: string; url: string }>;
                linkPreview: null | {
                  description?: string;
                  imageUrl?: string;
                  siteName?: string;
                  title?: string;
                  url: string;
                  video?: {
                    durationMs?: number;
                    height?: number;
                    url: string;
                    width?: number;
                  };
                };
                linkPreviews?: Array<{
                  link: string;
                  preview?: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                }>;
                mentions?: Array<{ accountId: string; name: string }>;
                messageId: string;
                quote?: {
                  attachment?: {
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  };
                  authorId: string;
                  body: string;
                  deleted?: boolean;
                  messageId?: string;
                };
                sentAt: number;
                threadId?: string;
                threadOnly?: boolean;
              };
              members: Array<string>;
              muted: boolean;
              name: null | string;
              photoUrl?: string;
              pinnedAt?: number;
              readAt?: number;
              showInInbox?: boolean;
              spaceId: null | string;
              spaceName?: string;
              unreadCount: number;
              updatedAt: number;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "list";
            value: {
              hasNewer: boolean;
              hasOlder: boolean;
              messages: Array<{
                attachments: Array<{
                  durationMs?: number;
                  height?: number;
                  kind: "image" | "video" | "file";
                  mimeType: string;
                  name: string;
                  size: number;
                  thumbnailUrl?: string;
                  url: string;
                  width?: number;
                }>;
                authorId: string;
                authorName: string;
                body: string;
                conversationId: string;
                deletedAt?: number;
                editedAt?: number;
                emoji?: Array<{ id: string; name: string; url: string }>;
                linkPreview: null | {
                  description?: string;
                  imageUrl?: string;
                  siteName?: string;
                  title?: string;
                  url: string;
                  video?: {
                    durationMs?: number;
                    height?: number;
                    url: string;
                    width?: number;
                  };
                };
                linkPreviews?: Array<{
                  link: string;
                  preview?: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                }>;
                mentions?: Array<{ accountId: string; name: string }>;
                messageId: string;
                quote?: {
                  attachment?: {
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  };
                  authorId: string;
                  body: string;
                  deleted?: boolean;
                  messageId?: string;
                };
                sentAt: number;
                threadId?: string;
                threadOnly?: boolean;
              }>;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "searchMessages";
            value: {
              conversations: Array<{
                conversationId: string;
                kind: "direct" | "group" | "channel";
                members: Array<string>;
                name: null | string;
                spaceId: null | string;
                spaceName?: string;
              }>;
              messages: Array<{
                attachments: Array<{
                  durationMs?: number;
                  height?: number;
                  kind: "image" | "video" | "file";
                  mimeType: string;
                  name: string;
                  size: number;
                  thumbnailUrl?: string;
                  url: string;
                  width?: number;
                }>;
                authorId: string;
                authorName: string;
                body: string;
                conversationId: string;
                deletedAt?: number;
                editedAt?: number;
                emoji?: Array<{ id: string; name: string; url: string }>;
                linkPreview: null | {
                  description?: string;
                  imageUrl?: string;
                  siteName?: string;
                  title?: string;
                  url: string;
                  video?: {
                    durationMs?: number;
                    height?: number;
                    url: string;
                    width?: number;
                  };
                };
                linkPreviews?: Array<{
                  link: string;
                  preview?: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                }>;
                mentions?: Array<{ accountId: string; name: string }>;
                messageId: string;
                quote?: {
                  attachment?: {
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  };
                  authorId: string;
                  body: string;
                  deleted?: boolean;
                  messageId?: string;
                };
                sentAt: number;
                threadId?: string;
                threadOnly?: boolean;
              }>;
              moreScopes?: string;
              next: string | null;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "memberEvents";
            value: Array<{
              accountId: string;
              at: number;
              by?: string;
              eventId: string;
              kind: "joined" | "left";
            }>;
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "reactions";
            value: Array<{
              accountId: string;
              attachment?: number;
              custom?: { id: string; url: string };
              emoji: string;
              link?: number;
              messageId: string;
              reactedAt: number;
            }>;
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "quickReactions";
            value: null | {
              reactions: Array<{
                custom?: { id: string; url: string };
                emoji: string;
              }>;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "customEmoji";
            value: {
              emoji: Array<{
                addedAt: number;
                addedBy: string;
                id: string;
                name: string;
                url: string;
              }>;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "typing";
            value: Array<{
              accountId: string;
              expiresIn: number;
              startedAt: number;
              typedAt: number;
            }>;
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "thread";
            value: {
              hasNewer: boolean;
              hasOlder: boolean;
              messages: Array<{
                attachments: Array<{
                  durationMs?: number;
                  height?: number;
                  kind: "image" | "video" | "file";
                  mimeType: string;
                  name: string;
                  size: number;
                  thumbnailUrl?: string;
                  url: string;
                  width?: number;
                }>;
                authorId: string;
                authorName: string;
                body: string;
                conversationId: string;
                deletedAt?: number;
                editedAt?: number;
                emoji?: Array<{ id: string; name: string; url: string }>;
                linkPreview: null | {
                  description?: string;
                  imageUrl?: string;
                  siteName?: string;
                  title?: string;
                  url: string;
                  video?: {
                    durationMs?: number;
                    height?: number;
                    url: string;
                    width?: number;
                  };
                };
                linkPreviews?: Array<{
                  link: string;
                  preview?: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                }>;
                mentions?: Array<{ accountId: string; name: string }>;
                messageId: string;
                quote?: {
                  attachment?: {
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  };
                  authorId: string;
                  body: string;
                  deleted?: boolean;
                  messageId?: string;
                };
                sentAt: number;
                threadId?: string;
                threadOnly?: boolean;
              }>;
              root: null | {
                attachments: Array<{
                  durationMs?: number;
                  height?: number;
                  kind: "image" | "video" | "file";
                  mimeType: string;
                  name: string;
                  size: number;
                  thumbnailUrl?: string;
                  url: string;
                  width?: number;
                }>;
                authorId: string;
                authorName: string;
                body: string;
                conversationId: string;
                deletedAt?: number;
                editedAt?: number;
                emoji?: Array<{ id: string; name: string; url: string }>;
                linkPreview: null | {
                  description?: string;
                  imageUrl?: string;
                  siteName?: string;
                  title?: string;
                  url: string;
                  video?: {
                    durationMs?: number;
                    height?: number;
                    url: string;
                    width?: number;
                  };
                };
                linkPreviews?: Array<{
                  link: string;
                  preview?: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                }>;
                mentions?: Array<{ accountId: string; name: string }>;
                messageId: string;
                quote?: {
                  attachment?: {
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  };
                  authorId: string;
                  body: string;
                  deleted?: boolean;
                  messageId?: string;
                };
                sentAt: number;
                threadId?: string;
                threadOnly?: boolean;
              };
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "threadSummaries";
            value: Array<{
              lastReplyAt: number;
              repliers: Array<string>;
              replyCount: number;
              threadId: string;
            }>;
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "threads";
            value: {
              hasMore: boolean;
              threads: Array<{
                conversationId: string;
                following: boolean;
                lastReadAt: null | number;
                lastReplyAt: number;
                repliers: Array<string>;
                replyCount: number;
                root: null | {
                  attachments: Array<{
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  }>;
                  authorId: string;
                  authorName: string;
                  body: string;
                  conversationId: string;
                  deletedAt?: number;
                  editedAt?: number;
                  emoji?: Array<{ id: string; name: string; url: string }>;
                  linkPreview: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                  linkPreviews?: Array<{
                    link: string;
                    preview?: null | {
                      description?: string;
                      imageUrl?: string;
                      siteName?: string;
                      title?: string;
                      url: string;
                      video?: {
                        durationMs?: number;
                        height?: number;
                        url: string;
                        width?: number;
                      };
                    };
                  }>;
                  mentions?: Array<{ accountId: string; name: string }>;
                  messageId: string;
                  quote?: {
                    attachment?: {
                      durationMs?: number;
                      height?: number;
                      kind: "image" | "video" | "file";
                      mimeType: string;
                      name: string;
                      size: number;
                      thumbnailUrl?: string;
                      url: string;
                      width?: number;
                    };
                    authorId: string;
                    body: string;
                    deleted?: boolean;
                    messageId?: string;
                  };
                  sentAt: number;
                  threadId?: string;
                  threadOnly?: boolean;
                };
                threadId: string;
                unreadCount: number;
              }>;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "inboxThreads";
            value: Array<{
              conversation: {
                conversationId: string;
                kind: "direct" | "group" | "channel";
                members: Array<string>;
                name: null | string;
                spaceId: null | string;
                spaceName?: string;
              };
              conversationId: string;
              following: boolean;
              lastReadAt: null | number;
              lastReplyAt: number;
              latest: null | {
                attachments: Array<{
                  durationMs?: number;
                  height?: number;
                  kind: "image" | "video" | "file";
                  mimeType: string;
                  name: string;
                  size: number;
                  thumbnailUrl?: string;
                  url: string;
                  width?: number;
                }>;
                authorId: string;
                authorName: string;
                body: string;
                conversationId: string;
                deletedAt?: number;
                editedAt?: number;
                emoji?: Array<{ id: string; name: string; url: string }>;
                linkPreview: null | {
                  description?: string;
                  imageUrl?: string;
                  siteName?: string;
                  title?: string;
                  url: string;
                  video?: {
                    durationMs?: number;
                    height?: number;
                    url: string;
                    width?: number;
                  };
                };
                linkPreviews?: Array<{
                  link: string;
                  preview?: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                }>;
                mentions?: Array<{ accountId: string; name: string }>;
                messageId: string;
                quote?: {
                  attachment?: {
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  };
                  authorId: string;
                  body: string;
                  deleted?: boolean;
                  messageId?: string;
                };
                sentAt: number;
                threadId?: string;
                threadOnly?: boolean;
              };
              repliers: Array<string>;
              replyCount: number;
              root: null | {
                attachments: Array<{
                  durationMs?: number;
                  height?: number;
                  kind: "image" | "video" | "file";
                  mimeType: string;
                  name: string;
                  size: number;
                  thumbnailUrl?: string;
                  url: string;
                  width?: number;
                }>;
                authorId: string;
                authorName: string;
                body: string;
                conversationId: string;
                deletedAt?: number;
                editedAt?: number;
                emoji?: Array<{ id: string; name: string; url: string }>;
                linkPreview: null | {
                  description?: string;
                  imageUrl?: string;
                  siteName?: string;
                  title?: string;
                  url: string;
                  video?: {
                    durationMs?: number;
                    height?: number;
                    url: string;
                    width?: number;
                  };
                };
                linkPreviews?: Array<{
                  link: string;
                  preview?: null | {
                    description?: string;
                    imageUrl?: string;
                    siteName?: string;
                    title?: string;
                    url: string;
                    video?: {
                      durationMs?: number;
                      height?: number;
                      url: string;
                      width?: number;
                    };
                  };
                }>;
                mentions?: Array<{ accountId: string; name: string }>;
                messageId: string;
                quote?: {
                  attachment?: {
                    durationMs?: number;
                    height?: number;
                    kind: "image" | "video" | "file";
                    mimeType: string;
                    name: string;
                    size: number;
                    thumbnailUrl?: string;
                    url: string;
                    width?: number;
                  };
                  authorId: string;
                  body: string;
                  deleted?: boolean;
                  messageId?: string;
                };
                sentAt: number;
                threadId?: string;
                threadOnly?: boolean;
              };
              threadId: string;
              unreadCount: number;
            }>;
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "threadState";
            value: { following: boolean; lastReadAt: null | number };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "linkPreviews";
            value: Array<{
              link: string;
              preview?: null | {
                description?: string;
                imageUrl?: string;
                siteName?: string;
                title?: string;
                url: string;
                video?: {
                  durationMs?: number;
                  height?: number;
                  url: string;
                  width?: number;
                };
              };
            }>;
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "spaces";
            value: Array<{
              alerts?: "all" | "mentions" | "none";
              bannerUrl?: string;
              channels: Array<{
                alerts?: "all" | "mentions" | "none";
                conversationId: string;
                joinMuted?: boolean;
                joinShowsInInbox?: boolean;
                muted?: boolean;
                name: string;
                photoUrl?: string;
                pinned?: boolean;
                pinnedForEveryone?: boolean;
                position: number;
                showInInbox?: boolean;
                unreadCount: number;
              }>;
              everyonePermissions?: Array<string>;
              everyonePins?: Array<{
                alerts?: "all" | "mentions" | "none";
                conversationId: string;
                joinMuted?: boolean;
                joinShowsInInbox?: boolean;
                muted?: boolean;
                name: string;
                photoUrl?: string;
                pinned?: boolean;
                pinnedForEveryone?: boolean;
                position: number;
                showInInbox?: boolean;
                unreadCount: number;
              }>;
              invited?: Array<string>;
              joinedAt?: number;
              memberCount?: number;
              members: Array<{
                accountId: string;
                role: "owner" | "member";
                roleIds?: Array<string>;
              }>;
              moreChannels?: boolean;
              moreInvited?: boolean;
              moreMembers?: boolean;
              muted?: boolean;
              name: string;
              permissions?: Array<string>;
              photoUrl?: string;
              pinnedChannels?: Array<{
                alerts?: "all" | "mentions" | "none";
                conversationId: string;
                joinMuted?: boolean;
                joinShowsInInbox?: boolean;
                muted?: boolean;
                name: string;
                photoUrl?: string;
                pinned?: boolean;
                pinnedForEveryone?: boolean;
                position: number;
                showInInbox?: boolean;
                unreadCount: number;
              }>;
              role: "owner" | "member";
              roleIds?: Array<string>;
              spaceId: string;
              unreadCount: number;
            }>;
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "space";
            value: null | {
              alerts?: "all" | "mentions" | "none";
              bannerUrl?: string;
              channels: Array<{
                alerts?: "all" | "mentions" | "none";
                conversationId: string;
                joinMuted?: boolean;
                joinShowsInInbox?: boolean;
                muted?: boolean;
                name: string;
                photoUrl?: string;
                pinned?: boolean;
                pinnedForEveryone?: boolean;
                position: number;
                showInInbox?: boolean;
                unreadCount: number;
              }>;
              everyonePermissions?: Array<string>;
              everyonePins?: Array<{
                alerts?: "all" | "mentions" | "none";
                conversationId: string;
                joinMuted?: boolean;
                joinShowsInInbox?: boolean;
                muted?: boolean;
                name: string;
                photoUrl?: string;
                pinned?: boolean;
                pinnedForEveryone?: boolean;
                position: number;
                showInInbox?: boolean;
                unreadCount: number;
              }>;
              invited?: Array<string>;
              joinedAt?: number;
              memberCount?: number;
              members: Array<{
                accountId: string;
                role: "owner" | "member";
                roleIds?: Array<string>;
              }>;
              moreChannels?: boolean;
              moreInvited?: boolean;
              moreMembers?: boolean;
              muted?: boolean;
              name: string;
              permissions?: Array<string>;
              photoUrl?: string;
              pinnedChannels?: Array<{
                alerts?: "all" | "mentions" | "none";
                conversationId: string;
                joinMuted?: boolean;
                joinShowsInInbox?: boolean;
                muted?: boolean;
                name: string;
                photoUrl?: string;
                pinned?: boolean;
                pinnedForEveryone?: boolean;
                position: number;
                showInInbox?: boolean;
                unreadCount: number;
              }>;
              role: "owner" | "member";
              roleIds?: Array<string>;
              spaceId: string;
              unreadCount: number;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "spaceMembers";
            value: null | {
              members: Array<{
                accountId: string;
                role: "owner" | "member";
                roleIds?: Array<string>;
              }>;
              next: null | string;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "spaceChannels";
            value: null | {
              channels: Array<{
                alerts?: "all" | "mentions" | "none";
                conversationId: string;
                joinMuted?: boolean;
                joinShowsInInbox?: boolean;
                muted?: boolean;
                name: string;
                photoUrl?: string;
                pinned?: boolean;
                pinnedForEveryone?: boolean;
                position: number;
                showInInbox?: boolean;
                unreadCount: number;
              }>;
              next: null | number;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "spaceRoles";
            value: null | {
              roles: Array<{
                admin: boolean;
                color?: string;
                name: string;
                permissions: Array<string>;
                position: number;
                roleId: string;
              }>;
            };
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "spaceInvites";
            value: Array<{
              invitedAt: number;
              invitedBy: string;
              memberCount: number;
              name: string;
              photoUrl?: string;
              spaceId: string;
            }>;
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "spaceInviteLinks";
            value: Array<{
              code: string;
              createdAt: number;
              createdBy: string;
              expiresAt: null | number;
            }>;
          }
        | {
            answered?: Array<{
              request: {
                lastChanged: string;
                operation: { args: any; type: string };
                plugin: string;
                version: string;
              };
              routes?: Array<string>;
              value: any;
            }>;
            include?: Array<{
              lastChanged: string;
              operation: { args: any; type: string };
              plugin: string;
              version: string;
            }>;
            routes?: Array<string>;
            type: "spaceInviteLinkPreview";
            value: null | {
              expiresAt: null | number;
              isMember: boolean;
              memberCount: number;
              name: string;
              photoUrl?: string;
              spaceId: string;
            };
          },
        Name
      >;
    };
    history: {
      deleteConversation: FunctionReference<
        "mutation",
        "internal",
        { conversationId: string },
        { done: boolean },
        Name
      >;
      importHistory: FunctionReference<
        "mutation",
        "internal",
        {
          conversationId: string;
          messages: Array<{
            attachments: Array<{
              durationMs?: number;
              height?: number;
              kind: "image" | "video" | "file";
              mimeType: string;
              name: string;
              size: number;
              thumbnailUrl?: string;
              url: string;
              width?: number;
            }>;
            authorId: string;
            authorName: string;
            body: string;
            editedAt?: number;
            linkPreview?: {
              description?: string;
              imageUrl?: string;
              siteName?: string;
              title?: string;
              url: string;
              video?: {
                durationMs?: number;
                height?: number;
                url: string;
                width?: number;
              };
            };
            linkPreviews?: Array<{
              link: string;
              preview?: null | {
                description?: string;
                imageUrl?: string;
                siteName?: string;
                title?: string;
                url: string;
                video?: {
                  durationMs?: number;
                  height?: number;
                  url: string;
                  width?: number;
                };
              };
            }>;
            messageId: string;
            sentAt: number;
          }>;
        },
        any,
        Name
      >;
    };
    searchIndex: {
      fill: FunctionReference<"mutation", "internal", {}, boolean, Name>;
    };
    searchVectors: {
      nearest: FunctionReference<
        "action",
        "internal",
        { conversationId?: string; self: string; vector: Array<number> },
        Array<string>,
        Name
      >;
      pending: FunctionReference<
        "query",
        "internal",
        {},
        Array<{ source: string; text: string }>,
        Name
      >;
      save: FunctionReference<
        "mutation",
        "internal",
        { items: Array<{ embedding: Array<number>; source: string }> },
        null,
        Name
      >;
    };
  };
