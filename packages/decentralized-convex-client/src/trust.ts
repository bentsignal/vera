import type {
  AnyPluginProtocol,
  PdsAnswerSource,
} from "@decentralized-convex/plugin";
import { accountDomain } from "@decentralized-convex/address";

import type { SerializedPdsRequest } from "./api.ts";
import type {
  FederationSourceSnapshot,
  FederationTargetGroup,
} from "./types.ts";
import { toError } from "./errors.ts";

// A PDS is believed only about its own accounts: those on the domains whose
// discovery led to it. Every answer a PDS gives a query gathered from
// several PDSs passes through the query's `trust` (see `Operation.trust`
// in `@decentralized-convex/plugin`) before anything combines it, so a PDS
// can't show messages, reactions, or profiles as another server's
// accounts', or replace another server's rows with its own.

type TrustRule = (
  value: unknown,
  source: PdsAnswerSource<Record<string, unknown>>,
) => unknown;

type Source = Pick<PdsAnswerSource<unknown>, "home" | "routes">;

const rules = new Map<string, TrustRule>();

function ruleKey(plugin: string, type: string) {
  return `${plugin}\u0000${type}`;
}

/** Records the `trust` of each of a protocol's queries (see `definePdsApi`). */
export function registerTrust(protocol: AnyPluginProtocol) {
  for (const [type, operation] of Object.entries(protocol.queries)) {
    if (operation.trust === undefined) continue;
    rules.set(ruleKey(protocol.name, type), (value, source) =>
      operation.trust?.(value, source),
    );
  }
}

/** A PDS answered a query it may not be believed about. */
export class UntrustedPdsAnswerError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "UntrustedPdsAnswerError";
  }
}

/** Whether `accountId` is an address on one of `domains`. */
function ownedBy(domains: ReadonlySet<string>) {
  return (accountId: string) => {
    if (typeof accountId !== "string") return false;
    const separator = accountId.lastIndexOf("@");
    if (separator <= 0) return false;
    try {
      return domains.has(accountDomain(accountId));
    } catch {
      return false;
    }
  };
}

/**
 * The domains a source speaks for: the one its PDS was discovered for, or,
 * for a target named directly (`federatedPdsQuery`), its targets' domains.
 */
export function sourceDomains(target: FederationTargetGroup) {
  if (target.domain !== undefined) return new Set([target.domain]);
  return new Set(
    target.ids.flatMap((id) => {
      try {
        return [accountDomain(id)];
      } catch {
        return [];
      }
    }),
  );
}

/**
 * What a PDS's answer is believed about: the answer with everything about
 * accounts that aren't on `domains` left out. A query without a `trust`
 * is believed only from the home PDS (`home`), which is the account's own;
 * from any other it throws, as does an answer the rule can't read.
 */
export function trustedAnswer<Result>(
  request: SerializedPdsRequest,
  value: Result,
  domains: ReadonlySet<string>,
  source: Source,
): Result {
  const rule = rules.get(ruleKey(request.plugin, request.operation.type));
  if (rule === undefined) {
    if (source.home === true) return value;
    throw new UntrustedPdsAnswerError(
      `${request.plugin}.${request.operation.type} doesn't say what another PDS is believed about`,
    );
  }
  try {
    // The rule comes from the protocol that built this request, so it returns the same type.
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
    return rule(value, {
      ...source,
      args: request.operation.args,
      owns: ownedBy(domains),
    }) as Result;
  } catch (error) {
    throw new UntrustedPdsAnswerError("A PDS's answer couldn't be read", {
      cause: toError(error),
    });
  }
}

/** Like `trustedAnswer`, or the error that stops it being believed. */
export function tryTrustedAnswer<Result>(
  request: SerializedPdsRequest,
  value: Result,
  domains: ReadonlySet<string>,
  options: Source,
):
  | { readonly data: Result; readonly status: "live" }
  | { readonly error: Error; readonly status: "error" } {
  try {
    return {
      data: trustedAnswer(request, value, domains, options),
      status: "live",
    };
  } catch (error) {
    return { error: toError(error), status: "error" };
  }
}

/** The last good answers of a routed subscription, checked against home. */
export class RoutedAnswers<Result> {
  readonly #request;
  readonly #homeKey;
  #homeRoutes = new Set<string>();
  readonly #remoteAnswers = new Map<string, Result>();

  constructor(request: SerializedPdsRequest, homeKey: string) {
    this.#request = request;
    this.#homeKey = homeKey;
  }

  forget(key: string) {
    this.#remoteAnswers.delete(key);
  }

  // A member can join or leave without changing the set of servers.
  // Recheck the last good answers (including stale ones) before publishing
  // the home update, even if the other servers never send another result.
  checkRoutes(
    routes: readonly string[],
    sources: Map<string, FederationSourceSnapshot<Result>>,
  ) {
    const next = new Set(routes);
    if (
      next.size === this.#homeRoutes.size &&
      routes.every((route) => this.#homeRoutes.has(route))
    )
      return;
    this.#homeRoutes = next;
    for (const [key, data] of this.#remoteAnswers) {
      const source = sources.get(key);
      if (source?.status !== "live" && source?.status !== "stale") continue;
      const checked = tryTrustedAnswer(
        this.#request,
        data,
        sourceDomains(source.target),
        {
          home: false,
          routes: next,
        },
      );
      sources.set(
        key,
        checked.status === "live"
          ? { ...source, data: checked.data }
          : { ...checked, target: source.target },
      );
    }
  }

  update(
    key: string,
    source: FederationSourceSnapshot<Result>,
    received:
      | { data: Result; status: "live" }
      | { error: Error; status: "error" },
  ): FederationSourceSnapshot<Result> {
    // What this PDS is believed about, before anything combines it.
    const update =
      received.status === "live"
        ? tryTrustedAnswer(
            this.#request,
            received.data,
            sourceDomains(source.target),
            { home: key === this.#homeKey, routes: this.#homeRoutes },
          )
        : received;
    if (
      key !== this.#homeKey &&
      received.status === "live" &&
      update.status === "live"
    ) {
      this.#remoteAnswers.set(key, received.data);
    }
    return update.status === "error" &&
      (source.status === "live" || source.status === "stale")
      ? {
          data: source.data,
          error: update.error,
          status: "stale",
          target: source.target,
        }
      : { ...update, target: source.target };
  }
}
