import { pdsSessionQueryKey } from "@decentralized-convex/tanstack-query";
import { api } from "@vera/backend/api";

import { liveSession } from "~/features/session/account-session";
import { semanticQuery } from "./message-pages";
import { useSearchQueries } from "./use-search-query";

// Convex vector search is an action. Only IDs come back here. Message
// bodies still come through the same live PDS query as lexical matches.
async function candidates(
  account: string,
  text: string,
  conversationId?: string,
) {
  const session = liveSession(account);
  if (!session) return [];
  const convex = await session.convex();
  return convex.action(api.messageSearch.related, { text, conversationId });
}

export function useRelated(
  accounts: string[],
  text: string,
  conversationId?: string,
) {
  const enabled = semanticQuery(text);
  const result = useSearchQueries({
    queries: accounts.map((account) => ({
      queryKey: [
        ...pdsSessionQueryKey(account),
        "related",
        conversationId,
        text,
      ],
      enabled,
      retry: false,
      staleTime: Infinity,
      gcTime: 0,
      queryFn: async () => {
        const related = await Promise.race([
          candidates(account, text, conversationId).catch(() => []),
          new Promise<string[]>((resolve) =>
            setTimeout(() => resolve([]), 1600),
          ),
        ]);
        return { account, related };
      },
    })),
  });
  return {
    ready: !enabled || !result.isLoading,
    requests:
      enabled && !result.isLoading
        ? result.data.flatMap((item) => (item?.related.length ? [item] : []))
        : [],
  };
}
