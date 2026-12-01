import type { FrameRenderState, PullRefreshState } from "./types.ts";

export interface StateMachineConfig {
  threshold: number;
  maxPull: number;
  holdHeight: number;
  resistance: number;
  swingFrameCount: number;
  grabFrameCount: number;
  /** Duration of one full left-right-center swing cycle in ms (default: 1240) */
  swingCycleMs: number;
  /** Duration to smoothly center the swinging hand before clenching (default: 140) */
  centeringMs: number;
  /** Duration of fist clench + cloth pinch + pull-up sequence (default: 920) */
  grabDurationMs: number;
  /** Final settle / fade duration after pull-up reaches y=0 (default: 100) */
  settleDurationMs: number;
  /** Cancel snap-back duration when released below threshold (default: 240) */
  cancelDurationMs: number;
  /** Cloth opacity multiplier (default: 1) */
  clothOpacity: number;
}

const DEFAULT_CONFIG: StateMachineConfig = {
  threshold: 128,
  maxPull: 220,
  holdHeight: 144,
  resistance: 0.88,
  swingFrameCount: 22,
  grabFrameCount: 26,
  swingCycleMs: 1240,
  centeringMs: 140,
  grabDurationMs: 920,
  settleDurationMs: 100,
  cancelDurationMs: 240,
  clothOpacity: 1,
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Asymptotic rubber-band damping curve used for iOS-style overscroll pull.
 */
export function applyRubberBand(rawDy: number, maxPull: number, resistance = 0.52): number {
  if (rawDy <= 0 || maxPull <= 0) return 0;
  const effective = rawDy * Math.max(0.05, resistance);
  return maxPull * (1 - Math.exp(-effective / maxPull));
}

/**
 * Pure, deterministic state machine driving the hand & cloth pull-to-refresh lifecycle:
 * idle -> pulling -> armed -> loading -> centering -> grabbing -> settling -> idle
 */
export class PullRefreshStateMachine {
  private cfg: StateMachineConfig;
  private state: PullRefreshState = "idle";
  private contentOffsetY = 0;
  private swingPhase = 0;
  private grabProgress = 0;
  private elapsedInState = 0;

  private centerStartPhase = 0;
  private centerTargetPhase = 0;
  private releaseStartOffset = 0;
  private pendingFinish = false;
  private finishTriggerPending = false;
  private snapToHoldPending = false;
  private snapStartOffset = 0;

  constructor(config: Partial<StateMachineConfig> = {}) {
    this.cfg = { ...DEFAULT_CONFIG, ...config };
  }

  get currentState(): PullRefreshState {
    return this.state;
  }

  updateConfig(partial: Partial<StateMachineConfig>): void {
    this.cfg = { ...this.cfg, ...partial };
  }

  /** Begin an interactive pull gesture (ignored if already refreshing/grabbing). */
  onPullStart(): boolean {
    if (this.state === "loading" || this.state === "centering" || this.state === "grabbing") {
      return false;
    }
    this.pendingFinish = false;
    this.finishTriggerPending = false;
    this.elapsedInState = 0;
    if (this.state === "settling") {
      this.state = "pulling";
    }
    return true;
  }

  /** Update raw downward finger displacement in CSS pixels. */
  onPullMove(rawDy: number): void {
    if (this.state !== "idle" && this.state !== "pulling" && this.state !== "armed") {
      return;
    }
    const damped = applyRubberBand(rawDy, this.cfg.maxPull, this.cfg.resistance);
    this.contentOffsetY = damped;
    this.swingPhase = 0;
    this.grabProgress = 0;

    if (damped <= 0.5) {
      this.state = "idle";
      this.contentOffsetY = 0;
    } else if (damped >= this.cfg.threshold) {
      this.state = "armed";
    } else {
      this.state = "pulling";
    }
  }

  /**
   * Release the pull gesture.
   * Returns `true` if threshold was reached and a refresh cycle has started.
   */
  onPullEnd(): boolean {
    if (this.state === "armed") {
      this.enterLoading(this.contentOffsetY);
      return true;
    }
    if (this.state === "pulling") {
      this.releaseStartOffset = this.contentOffsetY;
      this.elapsedInState = 0;
      this.state = "settling";
      return false;
    }
    return false;
  }

  /** Programmatically start loading (e.g. via button or imperative trigger). */
  startLoading(): void {
    this.enterLoading(this.cfg.holdHeight);
  }

  private enterLoading(fromOffset: number): void {
    this.state = "loading";
    this.elapsedInState = 0;
    this.swingPhase = 0;
    this.grabProgress = 0;
    this.pendingFinish = false;
    this.snapStartOffset = fromOffset;
    this.snapToHoldPending = Math.abs(fromOffset - this.cfg.holdHeight) > 0.5;
  }

  /**
   * Signal that async refresh work has completed.
   * Smoothly centers the swinging hand before pinching & pulling the cloth back up.
   */
  finish(): void {
    if (this.state === "loading") {
      this.beginCentering();
      return;
    }
    if (this.state === "pulling" || this.state === "armed") {
      this.pendingFinish = true;
    }
  }

  private beginCentering(): void {
    // Nearest neutral center pose in our 22-frame loop is either 0, 0.5, or 1.0
    const phase = ((this.swingPhase % 1) + 1) % 1;
    const candidates = [0, 0.5, 1];
    let best = 0;
    let bestDist = Infinity;
    for (const c of candidates) {
      const d = Math.abs(c - phase);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }

    this.centerStartPhase = phase;
    this.centerTargetPhase = best;
    this.contentOffsetY = this.cfg.holdHeight;
    this.snapToHoldPending = false;
    this.elapsedInState = 0;

    if (bestDist < 0.03) {
      this.enterGrabbing();
    } else {
      this.state = "centering";
    }
  }

  private enterGrabbing(): void {
    this.state = "grabbing";
    this.elapsedInState = 0;
    this.grabProgress = 0;
    this.swingPhase = 0;
    this.contentOffsetY = this.cfg.holdHeight;
    this.finishTriggerPending = true;
  }

  /** Advance animation timeline by `dtMs` milliseconds and return render state. */
  tick(dtMs: number): FrameRenderState {
    const dt = Math.max(0, dtMs);

    if (this.state === "loading") {
      this.elapsedInState += dt;
      if (this.snapToHoldPending) {
        const snapT = clamp(this.elapsedInState / 180, 0, 1);
        const eased = easeOutCubic(snapT);
        this.contentOffsetY =
          this.snapStartOffset + (this.cfg.holdHeight - this.snapStartOffset) * eased;
        if (snapT >= 1) {
          this.snapToHoldPending = false;
          this.contentOffsetY = this.cfg.holdHeight;
        }
      }
      this.swingPhase = (this.swingPhase + dt / Math.max(1, this.cfg.swingCycleMs)) % 1;

      if (this.pendingFinish) {
        this.pendingFinish = false;
        this.beginCentering();
      }
    } else if (this.state === "centering") {
      this.elapsedInState += dt;
      const dist = Math.abs(this.centerTargetPhase - this.centerStartPhase);
      const duration = Math.max(40, this.cfg.centeringMs * (dist / 0.25));
      const t = clamp(this.elapsedInState / duration, 0, 1);
      const eased = easeOutCubic(t);
      const interpolated =
        this.centerStartPhase + (this.centerTargetPhase - this.centerStartPhase) * eased;
      this.swingPhase = ((interpolated % 1) + 1) % 1;
      if (t >= 1) {
        this.enterGrabbing();
      }
    } else if (this.state === "grabbing") {
      this.elapsedInState += dt;
      this.grabProgress = clamp(this.elapsedInState / Math.max(1, this.cfg.grabDurationMs), 0, 1);

      // Hold content steady during fist clench & initial cloth pinch (0..0.48),
      // then yank content upward in lockstep with the fist & cloth folds (0.48..0.96).
      const yankStart = 0.48;
      const yankEnd = 0.96;
      if (this.grabProgress <= yankStart) {
        this.contentOffsetY = this.cfg.holdHeight;
      } else {
        const pullUpT = clamp((this.grabProgress - yankStart) / (yankEnd - yankStart), 0, 1);
        this.contentOffsetY = this.cfg.holdHeight * (1 - easeInOutCubic(pullUpT));
      }

      if (this.grabProgress >= 1) {
        this.contentOffsetY = 0;
        this.state = "settling";
        this.elapsedInState = 0;
        this.releaseStartOffset = 0;
      }
    } else if (this.state === "settling") {
      this.elapsedInState += dt;
      const duration =
        this.releaseStartOffset > 0 ? this.cfg.cancelDurationMs : this.cfg.settleDurationMs;
      const t = clamp(this.elapsedInState / Math.max(1, duration), 0, 1);
      this.contentOffsetY = this.releaseStartOffset * (1 - easeOutCubic(t));
      if (t >= 1) {
        this.contentOffsetY = 0;
        this.grabProgress = 0;
        this.swingPhase = 0;
        this.state = "idle";
      }
    }

    return this.snapshot();
  }

  /** Compute current FrameRenderState without advancing time. */
  snapshot(): FrameRenderState {
    const finishTriggered = this.finishTriggerPending;
    this.finishTriggerPending = false;

    const pullProgress = this.cfg.threshold > 0 ? this.contentOffsetY / this.cfg.threshold : 0;

    const swingFrameIndex =
      Math.floor((((this.swingPhase % 1) + 1) % 1) * this.cfg.swingFrameCount) %
      this.cfg.swingFrameCount;

    const grabFrameIndex = Math.min(
      this.cfg.grabFrameCount - 1,
      Math.max(0, Math.round(this.grabProgress * (this.cfg.grabFrameCount - 1))),
    );

    const clothActive = this.state === "grabbing" ? 1 : 0;

    return {
      state: this.state,
      pullProgress,
      isLoading: this.state === "loading",
      finishTriggered,
      contentOffsetY: this.contentOffsetY,
      swingPhase: this.swingPhase,
      swingFrameIndex,
      grabProgress: this.grabProgress,
      grabFrameIndex,
      clothOpacity: clothActive * this.cfg.clothOpacity,
    };
  }
}
