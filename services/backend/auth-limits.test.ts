import assert from "node:assert/strict";
import test from "node:test";

import { authLimits, takeAuthBudget } from "./auth-limits.ts";

for (const [flow, limits] of Object.entries(authLimits)) {
  void test(`${flow} has a finite burst even across distinct targets, then refills`, () => {
    const now = 100_000;
    const { shared, target } = limits;
    let fullAt: number | undefined;
    for (let i = 0; i < shared.burst; i++) {
      // Each new target has a fresh allowance but shares the same ceiling.
      assert.ok(takeAuthBudget(target, undefined, now));
      const next = takeAuthBudget(shared, fullAt, now);
      assert.ok(next);
      fullAt = next;
    }
    assert.equal(takeAuthBudget(shared, fullAt, now), null);
    assert.equal(
      takeAuthBudget(shared, fullAt, now + shared.intervalMs - 1),
      null,
    );
    assert.ok(takeAuthBudget(shared, fullAt, now + shared.intervalMs));
    assert.ok(target.burst < shared.burst);
    const localFull = now + target.burst * target.intervalMs;
    assert.equal(takeAuthBudget(target, localFull, now), null);
    assert.equal(
      takeAuthBudget(target, localFull, localFull),
      takeAuthBudget(target, undefined, localFull),
    );
  });
}
