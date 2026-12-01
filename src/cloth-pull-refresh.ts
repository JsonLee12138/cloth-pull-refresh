import { PullGestureController } from "./gesture.ts";
import { RiveRefreshRenderer } from "./renderers/rive-renderer.ts";
import { SequenceCanvasPainter } from "./renderers/sequence-painter.ts";
import { getScrollParent, getScrollTop } from "./scroll.ts";
import { PullRefreshStateMachine } from "./state-machine.ts";
import type {
  ClothPullRefreshOptions,
  FrameRenderState,
  PullRefreshState,
  RefreshRenderer,
  RefreshTelemetry,
} from "./types.ts";

export interface SimulatePullOptions {
  /** Target raw pull distance in px before release (default: 240) */
  pullDistance?: number;
  /** Duration of the simulated downward finger drag in ms (default: 520) */
  pullDurationMs?: number;
}

export interface ClothPullRefreshDomHandles {
  scrollElement: HTMLElement;
  contentElement: HTMLElement;
  canvasElement: HTMLCanvasElement;
}

/**
 * Internal imperative controller for the 3D hand + cloth-wrinkle pull-to-refresh component.
 */
export class ClothPullRefreshController {
  private readonly handles: ClothPullRefreshDomHandles;
  private options: ClothPullRefreshOptions;
  private machine: PullRefreshStateMachine;
  private renderer: RefreshRenderer;
  private gesture: PullGestureController;
  private resizeObserver: ResizeObserver | null = null;

  private rafId: number | null = null;
  private lastTickTime = 0;
  private lastEmittedState: PullRefreshState = "idle";
  private lastEmittedOffset = -1;
  private destroyed = false;
  private simCancelToken = 0;

  constructor(handles: ClothPullRefreshDomHandles, options: ClothPullRefreshOptions = {}) {
    this.handles = handles;
    this.options = options;

    this.machine = new PullRefreshStateMachine({
      threshold: options.threshold ?? 128,
      maxPull: options.maxPull ?? 220,
      holdHeight: options.holdHeight ?? 144,
      resistance: options.resistance ?? 0.88,
      clothOpacity: options.clothOpacity ?? 1,
    });

    this.renderer = this.createRenderer(options);
    void this.renderer.mount(this.handles.canvasElement);

    this.gesture = new PullGestureController(this.handles.scrollElement, {
      canStart: () => !this.destroyed && !this.options.disabled,
      getScrollTop: () => getScrollTop(getScrollParent(this.handles.scrollElement)),
      onStart: () => {
        this.simCancelToken++;
        const accepted = this.machine.onPullStart();
        if (accepted) this.ensureLoop();
        return accepted;
      },
      onMove: (rawDy) => {
        this.machine.onPullMove(rawDy);
        this.applyFrame(this.machine.snapshot());
      },
      onEnd: () => {
        const triggered = this.machine.onPullEnd();
        this.ensureLoop();
        if (triggered) {
          void this.invokeRefreshHandler();
        }
      },
    });

    this.syncSize();
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.syncSize());
      this.resizeObserver.observe(this.handles.scrollElement);
    }

    this.applyFrame(this.machine.snapshot());
  }

  private createRenderer(options: ClothPullRefreshOptions): RefreshRenderer {
    if (options.renderer && typeof options.renderer === "object") {
      return options.renderer;
    }
    if (options.renderer === "rive") {
      if (!options.riveOptions) {
        throw new Error(
          "[cloth-pull-refresh] `riveOptions` is required when `renderer` is 'rive'.",
        );
      }
      return new RiveRefreshRenderer(options.riveOptions);
    }
    return new SequenceCanvasPainter({
      ...options.sequenceOptions,
      clothOpacity: options.clothOpacity ?? options.sequenceOptions?.clothOpacity,
    });
  }

  get state(): PullRefreshState {
    return this.machine.currentState;
  }

  setOptions(partial: Partial<ClothPullRefreshOptions>): void {
    this.options = { ...this.options, ...partial };
    this.machine.updateConfig({
      threshold: this.options.threshold ?? 128,
      maxPull: this.options.maxPull ?? 220,
      holdHeight: this.options.holdHeight ?? 144,
      resistance: this.options.resistance ?? 0.88,
      clothOpacity: this.options.clothOpacity ?? 1,
    });
    if (partial.clothOpacity !== undefined && this.renderer instanceof SequenceCanvasPainter) {
      this.renderer.setClothOpacity(partial.clothOpacity);
    }
    if (partial.topInset !== undefined || partial.maxPull !== undefined) {
      this.syncSize();
    }
  }

  /** Programmatically enter loading without invoking the refresh handler (used by controlled `loading` prop). */
  startLoading(): void {
    if (this.destroyed) return;
    if (
      this.machine.currentState === "loading" ||
      this.machine.currentState === "centering" ||
      this.machine.currentState === "grabbing"
    ) {
      return;
    }
    this.simCancelToken++;
    this.machine.startLoading();
    this.applyFrame(this.machine.snapshot());
    this.ensureLoop();
  }

  /** Signal completion of external loading to begin the centering -> cloth-grab retract sequence. */
  finishLoading(): void {
    if (this.destroyed) return;
    this.machine.finish();
    this.ensureLoop();
  }

  /** Programmatically trigger a refresh cycle directly into loading. */
  async triggerRefresh(): Promise<void> {
    if (this.destroyed) return;
    if (
      this.machine.currentState === "loading" ||
      this.machine.currentState === "centering" ||
      this.machine.currentState === "grabbing"
    ) {
      return;
    }
    this.startLoading();
    await this.invokeRefreshHandler();
  }

  /**
   * Simulate a realistic finger pull from rest -> armed -> release -> loading -> cloth grab.
   */
  async simulatePull(opts: SimulatePullOptions = {}): Promise<void> {
    if (this.destroyed || this.options.disabled) return;
    if (this.machine.currentState !== "idle") return;

    const token = ++this.simCancelToken;
    const pullDistance = opts.pullDistance ?? Math.max(240, (this.options.threshold ?? 128) * 1.9);
    const pullDurationMs = opts.pullDurationMs ?? 520;

    if (!this.machine.onPullStart()) return;
    const start = performance.now();

    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        if (this.destroyed || token !== this.simCancelToken) {
          resolve();
          return;
        }
        const t = Math.min(1, (now - start) / Math.max(1, pullDurationMs));
        const eased = 1 - Math.pow(1 - t, 2.2);
        this.machine.onPullMove(pullDistance * eased);
        this.applyFrame(this.machine.snapshot());

        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(step);
    });

    if (this.destroyed || token !== this.simCancelToken) return;
    const triggered = this.machine.onPullEnd();
    this.ensureLoop();
    if (triggered) {
      await this.invokeRefreshHandler();
    }
  }

  private async invokeRefreshHandler(): Promise<void> {
    if (this.options.controlled) {
      this.options.onPullRefreshTriggered?.();
      return;
    }
    try {
      await this.options.onRefresh?.();
    } finally {
      if (!this.destroyed) {
        this.machine.finish();
        this.ensureLoop();
      }
    }
  }

  private syncSize(): void {
    const rect = this.handles.scrollElement.getBoundingClientRect();
    const width = Math.max(1, rect.width || this.handles.scrollElement.clientWidth || 390);
    const maxCanvasHeight = Math.max(420, (this.options.maxPull ?? 220) + 200);
    const rawHeight = rect.height || this.handles.scrollElement.clientHeight || 300;
    const height = Math.max(240, Math.min(rawHeight, maxCanvasHeight));
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const topInset = this.options.topInset ?? 0;
    this.handles.canvasElement.style.top = `${topInset}px`;
    this.renderer.resize(width, Math.max(1, height - topInset), dpr);
  }

  private ensureLoop(): void {
    if (this.rafId !== null || this.destroyed) return;
    this.lastTickTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private loop = (now: number): void => {
    this.rafId = null;
    if (this.destroyed) return;

    const dt = Math.min(64, Math.max(0, now - this.lastTickTime));
    this.lastTickTime = now;

    const frame = this.machine.tick(dt);
    this.applyFrame(frame);

    const active =
      frame.state === "loading" ||
      frame.state === "centering" ||
      frame.state === "grabbing" ||
      frame.state === "settling";

    if (active) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private applyFrame(frame: FrameRenderState): void {
    this.handles.contentElement.style.transform =
      frame.contentOffsetY > 0.05 ? `translate3d(0, ${frame.contentOffsetY.toFixed(2)}px, 0)` : "";

    this.renderer.render(frame);

    if (
      this.options.onStateChange &&
      (frame.state !== this.lastEmittedState ||
        Math.abs(frame.contentOffsetY - this.lastEmittedOffset) > 0.25)
    ) {
      this.lastEmittedState = frame.state;
      this.lastEmittedOffset = frame.contentOffsetY;
      const telemetry: RefreshTelemetry = {
        state: frame.state,
        pullProgress: frame.pullProgress,
        isLoading: frame.isLoading,
        contentOffsetY: frame.contentOffsetY,
        grabProgress: frame.grabProgress,
      };
      this.options.onStateChange(telemetry);
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.simCancelToken++;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.gesture.destroy();
    this.renderer.destroy();
    this.handles.contentElement.style.transform = "";
  }
}
