import type { FunctionReturnType } from "convex/server";
// eslint-disable-next-line no-restricted-imports -- Expo Router has no route loaders to preload suspense queries.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@vera/backend/api";
import { ConvexError } from "convex/values";

import { useAccount } from "~/features/messaging/account";

// The bots the signed-in account owns (services/backend/convex/ownedBots.ts,
// docs/bot-api.md). They live on the account's home PDS as host functions,
// not a plugin, so they're read over `session.convex()` and kept in
// TanStack Query under the account's address. Changes show at once and roll
// back if the server refuses; making a bot or a token waits for the server,
// which is the only one that can make the token.

export type OwnedBot = FunctionReturnType<typeof api.ownedBots.mine>[number];
export type BotAccess = OwnedBot["access"];

function botsKey(address: string) {
  return ["ownedBots", address] as const;
}

/** What `select` takes of the account's bots; undefined while loading. */
function useBotsQuery<T>(select: (bots: OwnedBot[]) => T) {
  const { address, session } = useAccount();
  const { data } = useQuery({
    queryFn: async () => {
      const convex = await session.convex();
      return convex.query(api.ownedBots.mine, {});
    },
    queryKey: botsKey(address),
    select,
  });
  return data;
}

/** The signed-in account's bots, oldest first; undefined while loading. */
export function useOwnedBots() {
  return useBotsQuery((bots) => bots);
}

/** One of the signed-in account's bots, by address. */
export function useOwnedBot(address: string) {
  return useBotsQuery((bots) => bots.find((bot) => bot.address === address));
}

/** The error code a host function failed with, if it said. */
export function errorCode(error: unknown) {
  if (!(error instanceof ConvexError)) return null;
  const code = codeOf(error.data);
  return typeof code === "string" ? code : null;
}

/** `value`, typed as unknown, so reading it checks what it is. */
function opaque(value: unknown) {
  return value;
}

function codeOf(data: unknown) {
  return typeof data === "object" && data !== null
    ? opaque(Reflect.get(data, "code"))
    : undefined;
}

type Convex = Awaited<
  ReturnType<ReturnType<typeof useAccount>["session"]["convex"]>
>;

/**
 * A change to one bot, shown in the list right away (`apply`) and taken
 * back if the server refuses it.
 */
function useBotChange<Args extends { bot: string }>(
  run: (convex: Convex, args: Args) => Promise<unknown>,
  apply: (bot: OwnedBot, args: Args) => OwnedBot,
) {
  const { address, session } = useAccount();
  const queryClient = useQueryClient();
  const key = botsKey(address);
  return useMutation({
    mutationFn: async (args: Args) => run(await session.convex(), args),
    onError: (_error, _args, context?: { before?: OwnedBot[] }) => {
      if (context?.before !== undefined) {
        queryClient.setQueryData(key, context.before);
      }
    },
    onMutate: async (args: Args) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<OwnedBot[]>(key);
      queryClient.setQueryData<OwnedBot[]>(key, (bots) =>
        bots?.map((bot) => (bot.address === args.bot ? apply(bot, args) : bot)),
      );
      return { before };
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

/** Everything the owner can do to their bots. */
export function useBotActions() {
  const { address, session } = useAccount();
  const queryClient = useQueryClient();
  const key = botsKey(address);

  const revokeToken = useBotChange(
    (convex, args: { bot: string }) =>
      convex.mutation(api.ownedBots.revokeToken, args),
    (bot) => ({ ...bot, hasToken: false, tokenIssuedAt: null }),
  );
  const setAccess = useBotChange(
    (convex, args: { access: BotAccess; bot: string }) =>
      convex.mutation(api.ownedBots.setAccess, args),
    (bot, { access }) => ({ ...bot, access }),
  );
  const allow = useBotChange(
    (convex, args: { accountId: string; bot: string }) =>
      convex.mutation(api.ownedBots.allow, args),
    (bot, { accountId }) => ({
      ...bot,
      allowed: [
        ...bot.allowed.filter((account) => account !== accountId),
        accountId,
      ],
    }),
  );
  const disallow = useBotChange(
    (convex, args: { accountId: string; bot: string }) =>
      convex.mutation(api.ownedBots.disallow, args),
    (bot, { accountId }) => ({
      ...bot,
      allowed: bot.allowed.filter((account) => account !== accountId),
    }),
  );

  return {
    allow: (bot: string, accountId: string) =>
      allow.mutateAsync({ accountId, bot }),
    /**
     * Makes a bot and returns its address and token. Only the server can
     * make the token, so this waits for it; the bot joins the list then.
     */
    create: async (username: string, displayName: string) => {
      const convex = await session.convex();
      const made = await convex.action(api.ownedBots.create, {
        displayName,
        username,
      });
      queryClient.setQueryData<OwnedBot[]>(key, (bots) => [
        ...(bots ?? []).filter((bot) => bot.address !== made.address),
        {
          access: "allowed",
          address: made.address,
          allowed: [],
          displayName: displayName.trim(),
          hasToken: true,
          tokenIssuedAt: Date.now(),
        },
      ]);
      void queryClient.invalidateQueries({ queryKey: key });
      return made;
    },
    disallow: (bot: string, accountId: string) =>
      disallow.mutateAsync({ accountId, bot }),
    /**
     * Gives a bot a new token, which replaces the old one, and returns it.
     * Only the server can make it, so this waits for it.
     */
    newToken: async (bot: string) => {
      const convex = await session.convex();
      const { token } = await convex.action(api.ownedBots.newToken, { bot });
      queryClient.setQueryData<OwnedBot[]>(key, (bots) =>
        bots?.map((each) =>
          each.address === bot
            ? { ...each, hasToken: true, tokenIssuedAt: Date.now() }
            : each,
        ),
      );
      void queryClient.invalidateQueries({ queryKey: key });
      return token;
    },
    revokeToken: (bot: string) => revokeToken.mutateAsync({ bot }),
    setAccess: (bot: string, access: BotAccess) =>
      setAccess.mutateAsync({ access, bot }),
  };
}
