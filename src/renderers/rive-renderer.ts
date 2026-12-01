import type {
  FrameRenderState,
  RefreshRenderer,
  RiveInputInstance,
  RiveInstanceLike,
  RiveModuleLike,
  RiveRendererOptions,
} from "../types.ts";

/**
 * Rive State Machine adapter matching the interactive pull-to-refresh contract:
 * - `pullProgress` (number input)
 * - `isLoading` (boolean input)
 * - `finish` (trigger input)
 */
export class RiveRefreshRenderer implements RefreshRenderer {
  private readonly options: RiveRendererOptions;
  private readonly stateMachineName: string;
  private readonly pullInputName: string;
  private readonly loadingInputName: string;
  private readonly finishInputName: string;
  private readonly pullProgressScale: number;

  private canvas: HTMLCanvasElement | null = null;
  private instance: RiveInstanceLike | null = null;
  private pullInput: RiveInputInstance | null = null;
  private loadingInput: RiveInputInstance | null = null;
  private finishInput: RiveInputInstance | null = null;
  private lastFrame: FrameRenderState | null = null;
  private destroyed = false;

  constructor(options: RiveRendererOptions) {
    this.options = options;
    this.stateMachineName = options.stateMachine ?? "PullToRefresh";
    this.pullInputName = options.inputNames?.pullProgress ?? "pullProgress";
    this.loadingInputName = options.inputNames?.isLoading ?? "isLoading";
    this.finishInputName = options.inputNames?.finish ?? "finish";
    this.pullProgressScale = options.pullProgressScale ?? 1;
  }

  async mount(canvas: HTMLCanvasElement): Promise<void> {
    this.canvas = canvas;

    let riveMod: RiveModuleLike | undefined = this.options.riveModule;
    if (!riveMod) {
      try {
        riveMod = (await import("@rive-app/canvas")) as unknown as RiveModuleLike;
      } catch (err) {
        this.options.onError?.(err);
        console.warn(
          "[cloth-pull-refresh] Could not load @rive-app/canvas. Install it or pass options.riveModule.",
          err,
        );
        return;
      }
    }

    if (this.destroyed) return;

    this.instance = new riveMod.Rive({
      src: this.options.src,
      canvas,
      stateMachines: this.stateMachineName,
      autoplay: true,
      onLoad: () => {
        if (this.destroyed || !this.instance) return;
        this.bindInputs();
        this.instance.resizeDrawingSurfaceToCanvas?.();
        if (this.lastFrame) {
          this.syncInputs(this.lastFrame);
        }
      },
      onLoadError: (err) => {
        this.options.onError?.(err);
      },
    });
  }

  private bindInputs(): void {
    if (!this.instance) return;
    const inputs = this.instance.stateMachineInputs(this.stateMachineName) ?? [];
    this.pullInput = inputs.find((item) => item.name === this.pullInputName) ?? null;
    this.loadingInput = inputs.find((item) => item.name === this.loadingInputName) ?? null;
    this.finishInput = inputs.find((item) => item.name === this.finishInputName) ?? null;
  }

  resize(width: number, height: number, dpr: number): void {
    if (this.canvas) {
      this.canvas.width = Math.round(Math.max(1, width) * Math.max(1, dpr));
      this.canvas.height = Math.round(Math.max(1, height) * Math.max(1, dpr));
      this.canvas.style.width = `${width}px`;
      this.canvas.style.height = `${height}px`;
    }
    this.instance?.resizeDrawingSurfaceToCanvas?.();
  }

  render(frame: FrameRenderState): void {
    this.lastFrame = frame;
    this.syncInputs(frame);
  }

  private syncInputs(frame: FrameRenderState): void {
    if (this.pullInput) {
      this.pullInput.value = frame.pullProgress * this.pullProgressScale;
    }
    if (this.loadingInput) {
      this.loadingInput.value = frame.isLoading;
    }
    if (frame.finishTriggered && this.finishInput?.fire) {
      this.finishInput.fire();
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.instance?.cleanup();
    this.instance = null;
    this.pullInput = null;
    this.loadingInput = null;
    this.finishInput = null;
    this.canvas = null;
    this.lastFrame = null;
  }
}
