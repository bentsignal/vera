import type { QuickReaction } from "@decentralized-convex/messages";
import type { PdsOptimisticLocalStore } from "@decentralized-convex/tanstack-query";
import { Alert } from "react-native";
// eslint-disable-next-line no-restricted-imports -- The reaction bar opens over any conversation; there's no route loader to preload it from.
import { useMutation, useQuery } from "@tanstack/react-query";
import { MAX_QUICK_REACTIONS } from "@decentralized-convex/messages";
import { pdsMutation, pdsQuery } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import type { Picked } from "./emoji-catalog";
import { emojiToken } from "./custom-emoji";
import { QUICK_REACTIONS } from "~/features/messaging/reactions";
import { pdsResultOr } from "~/features/messaging/results";
import { selectionTick } from "~/lib/native-extras";

// Your quick reactions: the row offered first when reacting. They're kept
// on your home PDS (`quickReactions`), so every device shows the same
// ones, in the order you put them.

/** Until you change them: the app's own. */
const DEFAULT_QUICK = QUICK_REACTIONS.map((emoji) => ({ emoji }));

function showQuick(store: PdsOptimisticLocalStore, reactions: QuickReaction[]) {
  const request = pds.messages.quickReactions({});
  if (store.getQuery(request) !== undefined) {
    store.setQuery(request, { reactions });
  }
}

/**
 * An account's quick reactions, and a way to replace them that shows at
 * once. `editable` is false while they load and on a server older than
 * quick reactions, which offers the app's own.
 */
export function useQuickReactions(session: string) {
  const { data } = useQuery(
    pdsQuery({
      args: {},
      options: {
        // The home PDS answers; one that can't is older than quick
        // reactions.
        select: (result) => {
          const answer = pdsResultOr(result, null);
          if (answer === undefined) return undefined;
          return {
            chosen: answer?.[0]?.reactions ?? null,
            supported: answer !== null,
          };
        },
      },
      query: pds.messages.quickReactions,
      session,
    }),
  );
  const save = useMutation(
    pdsMutation({
      mutation: pds.messages.setQuickReactions,
      optimisticUpdate: (store, { reactions }) => showQuick(store, reactions),
      session,
    }),
  );
  return {
    editable: data?.supported === true,
    reactions: data?.chosen ?? DEFAULT_QUICK,
    /** Replaces them, showing the change right away. */
    set: (next: readonly Picked[], onFailed?: () => void) => {
      save.mutate(
        {
          reactions: next.map(({ custom, emoji }) =>
            custom === undefined ? { emoji } : { custom, emoji },
          ),
        },
        {
          onError: () => {
            onFailed?.();
            Alert.alert(
              "Couldn't Change Quick Reactions",
              "Try again in a moment.",
            );
          },
        },
      );
    },
  };
}

/** Adds an emoji to your quick reactions, or takes it out if it's there. */
export function toggleQuick(
  quick: {
    reactions: readonly Picked[];
    set: (next: readonly Picked[]) => void;
  },
  picked: Picked,
) {
  selectionTick();
  const key = emojiToken(picked);
  if (quick.reactions.some((each) => emojiToken(each) === key)) {
    quick.set(quick.reactions.filter((each) => emojiToken(each) !== key));
  } else if (quick.reactions.length >= MAX_QUICK_REACTIONS) {
    Alert.alert(
      "Quick Reactions Are Full",
      `Remove one to add another; there's room for ${String(MAX_QUICK_REACTIONS)}.`,
    );
  } else {
    quick.set([...quick.reactions, picked]);
  }
}
