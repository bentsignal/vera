import type { Filter } from "./filters";
import type { Directory } from "./use-search";
import type { ConversationKind } from "~/features/inbox/types";

interface Chat {
  option: Extract<Filter, { op: "in" }>;
  kind: ConversationKind;
  members: ReadonlySet<string>;
  partial?: boolean;
}

/** Keep rosters out of the selected chips and message search query keys.
 * Each space supplies one shared roster even for channels outside the inbox. */
export function chatChoices({
  conversations,
  spaces,
}: Pick<Directory, "conversations" | "spaces">) {
  const chats = new Map<string, Chat>();
  const rosters = new Map(
    spaces.map((space) => [
      space.key,
      {
        members: new Set(space.members.map((member) => member.accountId)),
        partial: space.moreMembers === true,
      },
    ]),
  );
  for (const chat of conversations) {
    const roster = rosters.get(chat.account + " " + chat.spaceId);
    chats.set(chat.key, {
      option: {
        op: "in",
        value: chat.id,
        account: chat.account,
        label: chat.title,
        detail: chat.spaceName ?? chat.account,
      },
      kind: chat.kind,
      ...(roster ?? {
        members: new Set(chat.memberIds),
        partial: chat.kind === "channel",
      }),
    });
  }
  for (const space of spaces) {
    const roster = rosters.get(space.key);
    if (!roster) continue;
    for (const channel of space.channels) {
      chats.set(space.account + " " + channel.conversationId, {
        option: {
          op: "in",
          account: space.account,
          value: channel.conversationId,
          label: "#" + channel.name,
          detail: space.name,
        },
        kind: "channel",
        ...roster,
      });
    }
  }
  return chats;
}

function possibleSenders(chats: Iterable<Chat>, kind: string | undefined) {
  const members = new Set<string>(["me"]);
  const seen = new Set<ReadonlySet<string>>();
  for (const chat of chats) {
    if ((kind && kind !== chat.kind) || seen.has(chat.members)) continue;
    seen.add(chat.members);
    for (const member of chat.members) members.add(member);
  }
  return members;
}

/** Narrow suggestions, leaving fully typed addresses available for
 * searching old messages by people who have since left a group. */
export function compatibleChoices(
  choices: Filter[],
  filters: Filter[],
  chats: ReadonlyMap<string, Chat>,
) {
  const { canSend, kind, scoped, candidates } = chatScope(filters, chats);
  const op = choices[0]?.op;
  if (op === "is") {
    const available = new Set<ConversationKind>();
    for (const chat of candidates) if (canSend(chat)) available.add(chat.kind);
    return choices.filter(
      (item) => item.op === "is" && available.has(item.value),
    );
  }
  if (op === "from" && (scoped || kind)) {
    const members = possibleSenders(candidates, kind);
    return choices.filter((item) => members.has(item.value));
  }
  if (op === "in") {
    return choices.filter((item) => {
      if (item.op !== "in") return false;
      const chat = chats.get(item.account + " " + item.value);
      return chat && (!kind || kind === chat.kind) && canSend(chat);
    });
  }
  return choices;
}

function chatScope(filters: Filter[], chats: ReadonlyMap<string, Chat>) {
  const sender = filters.find((item) => item.op === "from")?.value;
  const kind = filters.find((item) => item.op === "is")?.value;
  const within = filters.find((item) => item.op === "in");
  const selected = within && chats.get(within.account + " " + within.value);
  function canSend(chat: Chat) {
    // A missing entry on a space's first page doesn't prove nonmembership.
    return (
      !sender ||
      sender === "me" ||
      chat.members.has(sender) ||
      chat.partial === true
    );
  }
  return {
    canSend,
    kind,
    scoped: within !== undefined,
    candidates: selected ? [selected] : chats.values(),
  };
}
