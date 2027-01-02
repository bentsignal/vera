import type {
  ActivityConversation,
  Message,
} from "@decentralized-convex/messages";

export interface RequestPage {
  account: string;
  afterConversation?: string;
  cursor?: string;
}
export interface Page extends RequestPage {
  found: {
    conversations: readonly ActivityConversation[];
    messages: readonly Message[];
    next: string | null;
    moreScopes?: string;
  };
}
function stream({ account, afterConversation }: RequestPage) {
  return JSON.stringify([account, afterConversation]);
}

// Each group of conversations and account has an independent time
// cursor. Only show hits that cannot be preceded by an unloaded hit.
export function mergePages(pages: readonly Page[], asked: RequestPage[]) {
  const latest = new Map(pages.map((p) => [stream(p), p]));
  const requested = new Set(asked.map(stream));
  const cursors = new Set(
    asked.map((p) => JSON.stringify([stream(p), p.cursor])),
  );
  const scopes = new Array<RequestPage>();
  let through = -Infinity;
  const next = new Array<RequestPage>();
  for (const { account, afterConversation, found } of latest.values()) {
    if (found.moreScopes) {
      const other = { account, afterConversation: found.moreScopes };
      if (!requested.has(stream(other))) scopes.push(other);
    }
    if (found.next === null) continue;
    const bound = Number(found.next.split(":")[0]);
    // Advance only the streams currently holding back older hits.
    if (bound < through) continue;
    if (bound > through) next.length = 0;
    through = bound;
    const request = { account, afterConversation, cursor: found.next };
    if (!cursors.has(JSON.stringify([stream(request), request.cursor])))
      next.push(request);
  }
  return { scopes, next, through };
}

export function hitsIn(pages: readonly Page[], through: number) {
  const seen = new Set<string>();
  const hits = pages.flatMap(({ account, found }) => {
    const conversations = new Map(
      found.conversations.map((c) => [c.conversationId, c]),
    );
    return found.messages.flatMap((message) => {
      const conversation = conversations.get(message.conversationId);
      const key = account + " " + message.messageId;
      if (!conversation || seen.has(key) || message.sentAt < through) return [];
      seen.add(key);
      return [{ account, conversation, key, message }];
    });
  });
  return hits.sort((a, b) => b.message.sentAt - a.message.sentAt);
}

export function stableOrder<T extends { key: string }>(
  shown: readonly T[],
  current: readonly T[],
) {
  const byKey = new Map(current.map((hit) => [hit.key, hit]));
  const existing = shown.flatMap(({ key }) => {
    const hit = byKey.get(key);
    byKey.delete(key);
    return hit ? [hit] : [];
  });
  return [...existing, ...byKey.values()];
}
