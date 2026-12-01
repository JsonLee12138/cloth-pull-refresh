import { describe, expect, test } from "vite-plus/test";
import { applyRubberBand, PullRefreshStateMachine } from "../src/state-machine.ts";

describe("applyRubberBand", () => {
  test("returns 0 for non-positive displacement", () => {
    expect(applyRubberBand(0, 196)).toBe(0);
    expect(applyRubberBand(-24, 196)).toBe(0);
  });

  test("is monotonically increasing and bounded by maxPull", () => {
    const a = applyRubberBand(50, 196, 0.56);
    const b = applyRubberBand(150, 196, 0.56);
    const c = applyRubberBand(900, 196, 0.56);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(c).toBeLessThan(196);
  });
});

describe("PullRefreshStateMachine", () => {
  test("cancels smoothly back to idle when released below threshold", () => {
    const sm = new PullRefreshStateMachine({ threshold: 132, maxPull: 196 });
    expect(sm.onPullStart()).toBe(true);
    sm.onPullMove(80);
    expect(sm.currentState).toBe("pulling");

    const triggered = sm.onPullEnd();
    expect(triggered).toBe(false);
    expect(sm.currentState).toBe("settling");

    const frame = sm.tick(300);
    expect(frame.state).toBe("idle");
    expect(frame.contentOffsetY).toBe(0);
  });

  test("executes full lifecycle idle -> pulling -> armed -> loading -> centering -> grabbing -> settling -> idle", () => {
    const sm = new PullRefreshStateMachine({
      threshold: 100,
      maxPull: 180,
      holdHeight: 110,
      resistance: 1,
      swingCycleMs: 1000,
      centeringMs: 140,
      grabDurationMs: 900,
      settleDurationMs: 100,
    });

    sm.onPullStart();
    // Since resistance=1, maxPull=180 -> 180*(1-exp(-raw/180)) >= 100 needs raw >= 147
    sm.onPullMove(160);
    expect(sm.currentState).toBe("armed");

    expect(sm.onPullEnd()).toBe(true);
    expect(sm.currentState).toBe("loading");

    // Advance into mid-swing (phase ~ 0.25, far from center 0 or 0.5)
    let snap = sm.tick(250);
    expect(snap.isLoading).toBe(true);
    expect(snap.swingPhase).toBeCloseTo(0.25, 2);

    // Calling finish mid-swing should enter centering first before grabbing
    sm.finish();
    expect(sm.currentState).toBe("centering");

    // Step through centering
    snap = sm.tick(200);
    expect(snap.state).toBe("grabbing");
    expect(snap.finishTriggered).toBe(true);
    expect(snap.clothOpacity).toBe(1);

    // Early in grabbing (grabProgress < 0.48), content remains held at holdHeight
    snap = sm.tick(300);
    expect(snap.grabProgress).toBeLessThan(0.48);
    expect(snap.contentOffsetY).toBe(110);

    // Late in grabbing, content yanks upward smoothly toward 0
    snap = sm.tick(500);
    expect(snap.grabProgress).toBeGreaterThan(0.8);
    expect(snap.contentOffsetY).toBeLessThan(40);

    // Finish grabbing -> settling -> idle
    snap = sm.tick(150);
    expect(snap.state).toBe("settling");
    snap = sm.tick(150);
    expect(snap.state).toBe("idle");
    expect(snap.contentOffsetY).toBe(0);
    expect(snap.clothOpacity).toBe(0);
  });

  test("ignores pull gestures while already loading or grabbing", () => {
    const sm = new PullRefreshStateMachine();
    sm.startLoading();
    expect(sm.currentState).toBe("loading");
    expect(sm.onPullStart()).toBe(false);
  });
});
