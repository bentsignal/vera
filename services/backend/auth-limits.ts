// Each request moves the time a bucket will be full one interval forward.
// Only the deployment-wide bucket is independent of the caller's input.
// Separate starts from finishes so retries don't strand an issued challenge.
const signUp = {
  shared: { burst: 30, intervalMs: 10_000 },
  target: { burst: 5, intervalMs: 60_000 },
};

export const authLimits = {
  exchange: {
    shared: { burst: 120, intervalMs: 500 },
    target: { burst: 30, intervalMs: 1_000 },
  },
  check: signUp,
  finish: signUp,
};

export function takeAuthBudget(
  limit: { burst: number; intervalMs: number },
  fullAt: number | undefined,
  now: number,
) {
  const next = Math.max(now, fullAt ?? now) + limit.intervalMs;
  return next <= now + limit.burst * limit.intervalMs ? next : null;
}
