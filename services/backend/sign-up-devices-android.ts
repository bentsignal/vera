// Android: Google Play Integrity (sign-up-devices.ts). Google decodes the
// app's token and says whether it came from Vera as installed from Play,
// on a real, unmodified phone; its nonce ties it to the phone's Android ID
// and the username. Sign-ups are counted by that Android ID, which is scoped
// to the signing key, Android user profile and device. It survives reinstall
// in that profile, but switching profiles or resetting can give a new ID.
// (Play's own per-phone bits, "device recall", are a closed beta.)

import type {
  DeviceCheckConfig,
  GoogleSettings,
} from "./sign-up-devices-core.ts";
import {
  DeviceRefused,
  field,
  providerCall,
  sha256,
  signJwt,
  text,
} from "./sign-up-devices-core.ts";

/** How long after the app asked Google a token is still accepted. */
export const ANDROID_TOKEN_MAX_AGE_MS = 10 * 60 * 1000;

/**
 * The nonce the app puts in its request (modules/device-proof computes the
 * same), so a token can't be replayed for another phone or sign-up.
 */
export function androidNonce(androidId: string, username: string) {
  return sha256(`vera-sign-up\n${androidId.toLowerCase()}\n${username}`);
}

/** The key the phone's sign-ups are counted under: its Android ID, hashed. */
export async function androidDeviceKey(androidId: string) {
  return `android:${await sha256(`vera-device\n${androidId.toLowerCase()}`)}`;
}

function invalid(detail: string): never {
  throw new DeviceRefused("DEVICE_PROOF_INVALID", detail);
}

/** Refuses a decoded verdict that isn't Vera from Play, for this sign-up. */
export function judgeAndroidVerdict(
  verdict: unknown,
  expected: { nonce: string; now: number; packageName: string },
) {
  const details = field(verdict, "requestDetails");
  if (text(details, "requestPackageName") !== expected.packageName) {
    invalid("another app's token");
  }
  if (text(details, "nonce")?.replace(/=+$/, "") !== expected.nonce) {
    invalid("the token is for another sign-up");
  }
  const age = expected.now - Number(field(details, "timestampMillis"));
  if (!(age >= -60_000 && age <= ANDROID_TOKEN_MAX_AGE_MS)) {
    invalid("the token is too old");
  }
  const app = text(field(verdict, "appIntegrity"), "appRecognitionVerdict");
  if (app !== "PLAY_RECOGNIZED") invalid("not Vera from Google Play");
  const device = field(
    field(verdict, "deviceIntegrity"),
    "deviceRecognitionVerdict",
  );
  if (!Array.isArray(device) || !device.includes("MEETS_DEVICE_INTEGRITY")) {
    invalid("not a genuine Android phone");
  }
}

async function requestAccessToken(
  google: GoogleSettings,
  fetcher: typeof fetch,
) {
  const now = Math.floor(Date.now() / 1000);
  const assertion = await signJwt(
    {},
    {
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
      iss: google.serviceAccount.clientEmail,
      scope: "https://www.googleapis.com/auth/playintegrity",
    },
    google.serviceAccount.privateKey,
    "RS256",
  );
  return providerCall(async (signal) => {
    const response = await fetcher("https://oauth2.googleapis.com/token", {
      signal,
      body: new URLSearchParams({
        assertion,
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      }),
      method: "POST",
    });
    const payload: unknown = response.ok ? await response.json() : null;
    const token = text(payload, "access_token");
    if (token === undefined) {
      throw new DeviceRefused(
        "DEVICE_CHECK_UNAVAILABLE",
        `Google sign-in ${response.status}`,
      );
    }
    const ttl = field(payload, "expires_in");
    const seconds = typeof ttl === "number" ? Math.min(ttl, 3600) : 0;
    return { token, refreshAt: (now + seconds - 60) * 1000 };
  });
}

// One entry per warm runtime. Never persist the bearer or reuse it after
// credential rotation. Share an in-flight refresh, but never a failed one.
interface Grant {
  key: string;
  fetcher: typeof fetch;
  pending: ReturnType<typeof requestAccessToken>;
  refreshAt: number;
}
let cached: Grant | undefined;

async function accessToken(google: GoogleSettings, fetcher: typeof fetch) {
  const key = await sha256(JSON.stringify(google.serviceAccount));
  if (
    cached?.key !== key ||
    cached.fetcher !== fetcher ||
    cached.refreshAt <= Date.now()
  ) {
    cached = {
      key,
      fetcher,
      pending: requestAccessToken(google, fetcher),
      refreshAt: Infinity,
    };
  }
  const grant = cached;
  try {
    const { token, refreshAt } = await grant.pending;
    grant.refreshAt = refreshAt;
    return { token, grant };
  } catch (error) {
    if (cached === grant) cached = undefined;
    throw error;
  }
}

/**
 * Checks an Android proof with Google and returns the key its sign-ups are
 * counted under. Google decodes each token once (decoding again comes back
 * empty), so only the sign-up's start calls this.
 */
export async function androidDevice(
  config: DeviceCheckConfig,
  proof: { readonly androidId: string; readonly token: string },
  username: string,
  fetcher: typeof fetch = fetch,
) {
  const { google } = config;
  if (google === null) {
    throw new DeviceRefused(
      "DEVICE_CHECK_UNAVAILABLE",
      "Play Integrity isn't configured",
    );
  }
  const access = await accessToken(google, fetcher);
  const verdict = await providerCall(async (signal) => {
    const response = await fetcher(
      `https://playintegrity.googleapis.com/v1/${google.packageName}:decodeIntegrityToken`,
      {
        signal,
        body: JSON.stringify({ integrityToken: proof.token }),
        headers: {
          Authorization: `Bearer ${access.token}`,
          "Content-Type": "application/json",
        },
        method: "POST",
      },
    );
    if (response.status === 401 && cached === access.grant) cached = undefined;
    if (response.status === 400) invalid("Google couldn't decode the token");
    if (!response.ok) {
      throw new DeviceRefused(
        "DEVICE_CHECK_UNAVAILABLE",
        `Play Integrity ${response.status}`,
      );
    }
    return field(await response.json(), "tokenPayloadExternal");
  });
  judgeAndroidVerdict(verdict, {
    nonce: await androidNonce(proof.androidId, username),
    now: Date.now(),
    packageName: google.packageName,
  });
  return androidDeviceKey(proof.androidId);
}
