import type { ResolveHost } from "./public-fetch.ts";
import { fetchPublic } from "./public-fetch.ts";

/** Stable DNS record format marker, not an ecosystem version. */
export const PDS_DISCOVERY_RECORD_FORMAT = "pds1";
export const PDS_DNS_LABEL = "_pds";

export interface PdsManifest {
  accountDomain: string;
  auth?: {
    issuer: string;
    jwksUrl: string;
  };
  capabilities?: readonly {
    id: string;
    lastChanged: string;
  }[];
  deploymentUrl: string;
  httpUrl: string;
  lastChanged: string;
  version: string;
}

export interface DiscoveredPds {
  domain: string;
  manifest: PdsManifest;
  manifestUrl: string;
}

/**
 * The domain has no PDS: its `_pds` record or domain doesn't exist, or its
 * manifest is gone (404 or 410). An answer, not a failure to get one, so
 * trying again right away won't find one either.
 */
export class PdsNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PdsNotFoundError";
  }
}

export interface DiscoverPdsOptions {
  fetch?: typeof fetch;
  /**
   * Fetch the manifest only from the public web (`fetchPublic`), as a
   * server must when someone else's domain names it.
   */
  publicOnly?: boolean;
  /** For `publicOnly`: how the manifest's host is looked up. */
  resolveHost?: ResolveHost;
  resolveTxt?: (name: string) => Promise<readonly string[]>;
}

export async function discoverPds(
  addressOrDomain: string,
  options: DiscoverPdsOptions = {},
): Promise<DiscoveredPds> {
  const domain = accountDomain(addressOrDomain);
  const fetcher = options.fetch ?? fetch;
  const records = await (options.resolveTxt === undefined
    ? resolveTxtWithDoh(`${PDS_DNS_LABEL}.${domain}`, fetcher)
    : options.resolveTxt(`${PDS_DNS_LABEL}.${domain}`));
  const manifestUrl = selectManifestUrl(records);
  const init = { headers: { accept: "application/json" } };
  const response = await (options.publicOnly === true
    ? fetchPublic(manifestUrl, init, {
        fetch: fetcher,
        httpsOnly: true,
        ...(options.resolveHost === undefined
          ? {}
          : { resolveHost: options.resolveHost }),
      })
    : fetcher(manifestUrl, init));
  const data = await readManifest(response, options.publicOnly);
  const manifest = parsePdsManifest(data);
  if (manifest.accountDomain !== domain) {
    throw new Error(
      `PDS manifest belongs to ${manifest.accountDomain}, not ${domain}`,
    );
  }
  return { domain, manifest, manifestUrl };
}

/** Bound decoded bytes even for chunked or compressed server responses. */
async function readManifest(response: Response, publicOnly?: boolean) {
  if (!response.ok) {
    await response.body?.cancel();
    const message = `PDS manifest request failed (${response.status})`;
    throw response.status === 404 || response.status === 410
      ? new PdsNotFoundError(message)
      : new Error(message);
  }
  // React Native fetch may not expose a stream. Servers always require one.
  const data: unknown = publicOnly
    ? await readServerManifest(response)
    : await response.json();
  return data;
}

async function readServerManifest(response: Response): Promise<unknown> {
  const limit = 64 * 1024;
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Missing PDS manifest");
  const bytes = new Uint8Array(limit);
  let length = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    if (chunk.value.byteLength > limit - length) {
      await reader.cancel();
      throw new Error("PDS manifest too large");
    }
    bytes.set(chunk.value, length);
    length += chunk.value.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)));
}

export function accountDomain(addressOrDomain: string) {
  const input = addressOrDomain.trim().toLowerCase();
  const separator = input.lastIndexOf("@");
  const domain = (
    separator === -1 ? input : input.slice(separator + 1)
  ).replace(/\.$/, "");
  if (!isDomain(domain)) {
    throw new Error("Enter a valid username@domain address");
  }
  return domain;
}

export function parsePdsTxtRecord(record: string) {
  const fields = Object.fromEntries(
    record
      .split(";")
      .map((field) => field.trim())
      .filter(Boolean)
      .map((field) => {
        const separator = field.indexOf("=");
        return separator === -1
          ? [field, ""]
          : [field.slice(0, separator), field.slice(separator + 1)];
      }),
  );
  if (fields.v !== PDS_DISCOVERY_RECORD_FORMAT || fields.url === undefined) {
    return null;
  }
  return requireHttpsUrl(fields.url, "PDS manifest URL");
}

export function decodeDnsTxtData(data: string) {
  const segments = [...data.matchAll(/"((?:\\.|[^"\\])*)"/g)];
  if (segments.length === 0) return data.trim();
  return segments
    .map((segment) => parseJsonString(`"${segment[1] ?? ""}"`))
    .join("");
}

function parseJsonString(value: string) {
  // JSON.parse is typed as `any`; DNS TXT segments are validated immediately.
  const parsed: unknown = JSON.parse(value);
  if (typeof parsed !== "string") throw new Error("Invalid DNS TXT segment");
  return parsed;
}

function selectManifestUrl(records: readonly string[]) {
  const matches = records
    .map(parsePdsTxtRecord)
    .filter((url): url is string => url !== null);
  if (matches.length === 0) {
    throw new PdsNotFoundError(
      `No ${PDS_DISCOVERY_RECORD_FORMAT} record found at the _pds DNS name`,
    );
  }
  if (matches.length > 1) {
    throw new Error("Multiple PDS discovery records were found");
  }
  const match = matches[0];
  if (match === undefined) throw new Error("PDS discovery failed");
  return match;
}

/**
 * The DNS-over-HTTPS resolvers a `_pds` record is looked up with. Each is
 * asked, and the record is believed only when they agree, so one resolver
 * (or the network path to it) can't send the app to another server.
 */
const DOH_RESOLVERS = [
  "https://cloudflare-dns.com/dns-query",
  "https://dns.google/resolve",
] as const;

/** The two resolvers gave different answers for a `_pds` record. */
export class PdsDiscoveryDisagreementError extends Error {
  constructor(name: string) {
    super(`DNS resolvers gave different answers for ${name}`);
    this.name = "PdsDiscoveryDisagreementError";
  }
}

/** What one resolver says: the name's TXT records, or that it doesn't exist. */
type DohAnswer =
  | { readonly records: readonly string[] }
  | { readonly missing: true };

async function resolveTxtWithDoh(name: string, fetcher: typeof fetch) {
  const answers = await Promise.all(
    DOH_RESOLVERS.map((resolver) => askResolver(resolver, name, fetcher)),
  );
  const [first, ...others] = answers;
  if (first === undefined) throw new Error("PDS discovery failed");
  const key = answerKey(first);
  if (others.some((answer) => answerKey(answer) !== key)) {
    throw new PdsDiscoveryDisagreementError(name);
  }
  if ("missing" in first) {
    throw new PdsNotFoundError("The PDS DNS record does not exist");
  }
  return first.records;
}

/** What resolvers must agree on: whether the name exists, and its PDS records. */
function answerKey(answer: DohAnswer) {
  if ("missing" in answer) return "missing";
  const pdsRecords = answer.records
    .filter((record) => parsePdsTxtRecord(record) !== null)
    .sort();
  return JSON.stringify(pdsRecords);
}

async function askResolver(
  resolver: string,
  name: string,
  fetcher: typeof fetch,
): Promise<DohAnswer> {
  const url = new URL(resolver);
  url.searchParams.set("name", name);
  url.searchParams.set("type", "TXT");
  const response = await fetcher(url, {
    headers: { accept: "application/dns-json" },
  });
  if (!response.ok) {
    throw new Error(`DNS lookup failed (${response.status})`);
  }
  const payload: unknown = await response.json();
  // NXDOMAIN: the name doesn't exist.
  if (isRecord(payload) && payload.Status === 3) return { missing: true };
  if (!isRecord(payload) || payload.Status !== 0) {
    throw new Error("The PDS DNS record could not be resolved");
  }
  if (!Array.isArray(payload.Answer)) return { records: [] };
  return {
    records: payload.Answer.flatMap((answer) =>
      isRecord(answer) && answer.type === 16 && typeof answer.data === "string"
        ? [decodeDnsTxtData(answer.data)]
        : [],
    ),
  };
}

/** Checks that a value is a well-formed PDS manifest, such as a saved one. */
export function parsePdsManifest(value: unknown): PdsManifest {
  if (!isRecord(value)) throw new Error("The PDS manifest is not an object");
  const accountDomainValue = accountDomain(requireString(value.accountDomain));
  const auth = value.auth;
  return {
    accountDomain: accountDomainValue,
    ...(auth === undefined ? {} : { auth: parseAuth(auth) }),
    ...(value.capabilities === undefined
      ? {}
      : { capabilities: parseCapabilities(value.capabilities) }),
    deploymentUrl: requireHttpsUrl(
      requireString(value.deploymentUrl),
      "Convex deployment URL",
    ),
    httpUrl: requireHttpsUrl(requireString(value.httpUrl), "PDS HTTP URL"),
    lastChanged: requireVersion(value.lastChanged, "PDS last-changed version"),
    version: requireVersion(value.version, "PDS ecosystem version"),
  };
}

function parseAuth(value: unknown) {
  if (!isRecord(value)) throw new Error("Invalid PDS auth descriptor");
  return {
    issuer: requireHttpsUrl(requireString(value.issuer), "Auth issuer"),
    jwksUrl: requireHttpsUrl(requireString(value.jwksUrl), "JWKS URL"),
  };
}

function parseCapabilities(value: unknown) {
  if (!Array.isArray(value)) throw new Error("Invalid PDS capabilities");
  return value.map((capability) => {
    if (!isRecord(capability)) {
      throw new Error("Invalid PDS capability");
    }
    return {
      id: requireString(capability.id),
      lastChanged: requireVersion(
        capability.lastChanged,
        "capability last-changed version",
      ),
    };
  });
}

function requireVersion(value: unknown, label: string) {
  const version = requireString(value);
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
    throw new Error(`${label} is invalid`);
  }
  return version;
}

function requireHttpsUrl(input: string, label: string) {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error(`${label} is invalid`);
  }
  if (url.protocol !== "https:") throw new Error(`${label} must use HTTPS`);
  return url.toString().replace(/\/$/, "");
}

function requireString(value: unknown) {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("PDS manifest contains an invalid string");
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isDomain(value: string) {
  return (
    value.length <= 253 &&
    value.includes(".") &&
    value.split(".").every((label) => {
      return (
        label.length >= 1 &&
        label.length <= 63 &&
        /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)
      );
    })
  );
}
