// How a sending item's corner pie moves, frame by frame: it eases toward
// the real progress without jumping, always plays its whole fill (even
// when the upload is already done), stays up for a moment, then leaves
// with a fade and a zoom. The native message list draws the same motion
// (modules/message-list, UploadPie); the dev preview uses this directly.
// Plain functions, run on the UI thread as worklets.

export interface PieTiming {
  /** The fastest a whole fill plays, in seconds. */
  readonly fillSeconds: number;
  /** The least time the pie is up, in seconds. */
  readonly minSeconds: number;
  /** How long it takes to come in and to go, in seconds. */
  readonly inSeconds: number;
  readonly outSeconds: number;
  /** How much bigger (above 1) or smaller (below 1) it ends as it goes. */
  readonly outScale: number;
}

export const DEFAULT_PIE = {
  fillSeconds: 0.6,
  inSeconds: 0.2,
  minSeconds: 0.9,
  outScale: 1.35,
  outSeconds: 0.3,
} satisfies PieTiming;

export interface PieState {
  /** Seconds since the pie appeared. */
  readonly age: number;
  /** What's drawn, from 0 to 1. */
  readonly shown: number;
  /** The real progress, from 0 to 1. */
  readonly target: number;
  /** Set when the upload ended. */
  readonly ended?: "failed" | "sent";
  /** When it started to go (its `age` then), once it has. */
  readonly leavingAt?: number;
}

export function startPie() {
  "worklet";
  return { age: 0, shown: 0, target: 0 } satisfies PieState;
}

/** One frame `dt` seconds on. */
export function stepPie(
  state: PieState,
  dt: number,
  timing: PieTiming = DEFAULT_PIE,
) {
  "worklet";
  const age = state.age + dt;
  const target = state.ended === "sent" ? 1 : state.target;
  // Eases out toward the target, no faster than a whole fill allows, and
  // eases in for its first moments.
  const maxSpeed = 1 / timing.fillSeconds;
  const easeIn = Math.min(1, age / 0.25);
  const speed = Math.min(maxSpeed, Math.max(0, target - state.shown) * 6);
  let shown = Math.min(target, state.shown + speed * (0.3 + 0.7 * easeIn) * dt);
  if (target - shown < 0.004) shown = target;
  let leavingAt = state.leavingAt;
  if (leavingAt === undefined) {
    if (state.ended === "failed") leavingAt = age;
    else if (state.ended === "sent" && shown >= 1) {
      leavingAt = Math.max(age, timing.minSeconds);
    }
  }
  return { ...state, age, leavingAt, shown, target } satisfies PieState;
}

/** How it's drawn now: its opacity and scale. */
export function pieLook(state: PieState, timing: PieTiming = DEFAULT_PIE) {
  "worklet";
  const coming = Math.min(1, state.age / timing.inSeconds);
  const enter = 1 - (1 - coming) * (1 - coming);
  if (state.leavingAt === undefined || state.age < state.leavingAt) {
    return { opacity: enter, scale: 0.6 + 0.4 * enter };
  }
  const going = Math.min(1, (state.age - state.leavingAt) / timing.outSeconds);
  const leave = going * going;
  return {
    opacity: enter * (1 - leave),
    scale: 1 + (timing.outScale - 1) * leave,
  };
}

/** Whether it has finished going. */
export function pieGone(state: PieState, timing: PieTiming = DEFAULT_PIE) {
  "worklet";
  return (
    state.leavingAt !== undefined &&
    state.age >= state.leavingAt + timing.outSeconds
  );
}
