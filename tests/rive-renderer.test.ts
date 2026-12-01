import { describe, expect, test, vi } from "vite-plus/test";
import { RiveRefreshRenderer } from "../src/renderers/rive-renderer.ts";
import type { FrameRenderState, RiveInputInstance, RiveModuleLike } from "../src/types.ts";

function makeFrame(overrides: Partial<FrameRenderState> = {}): FrameRenderState {
  return {
    state: "idle",
    pullProgress: 0,
    isLoading: false,
    finishTriggered: false,
    contentOffsetY: 0,
    swingPhase: 0,
    swingFrameIndex: 0,
    grabProgress: 0,
    grabFrameIndex: 0,
    clothOpacity: 0,
    ...overrides,
  };
}

describe("RiveRefreshRenderer", () => {
  test("binds pullProgress, isLoading, and fires finish trigger", async () => {
    const fireSpy = vi.fn();
    const inputs: RiveInputInstance[] = [
      { name: "pullProgress", value: 0 },
      { name: "isLoading", value: false },
      { name: "finish", fire: fireSpy },
    ];
    const cleanupSpy = vi.fn();

    let capturedOnLoad: (() => void) | undefined;
    const mockRiveModule: RiveModuleLike = {
      Rive: class {
        constructor(params: { onLoad?: () => void }) {
          capturedOnLoad = params.onLoad;
        }
        stateMachineInputs() {
          return inputs;
        }
        resizeDrawingSurfaceToCanvas() {}
        cleanup() {
          cleanupSpy();
        }
      } as unknown as RiveModuleLike["Rive"],
    };

    const renderer = new RiveRefreshRenderer({
      src: "/fake.riv",
      stateMachine: "PullToRefresh",
      pullProgressScale: 100,
      riveModule: mockRiveModule,
    });

    const fakeCanvas = { width: 0, height: 0, style: {} } as HTMLCanvasElement;
    await renderer.mount(fakeCanvas);
    capturedOnLoad?.();

    renderer.render(makeFrame({ state: "pulling", pullProgress: 0.75 }));
    expect(inputs[0].value).toBe(75);
    expect(inputs[1].value).toBe(false);
    expect(fireSpy).not.toHaveBeenCalled();

    renderer.render(makeFrame({ state: "loading", pullProgress: 1, isLoading: true }));
    expect(inputs[1].value).toBe(true);

    renderer.render(
      makeFrame({
        state: "grabbing",
        pullProgress: 1,
        isLoading: false,
        finishTriggered: true,
      }),
    );
    expect(inputs[1].value).toBe(false);
    expect(fireSpy).toHaveBeenCalledTimes(1);

    renderer.destroy();
    expect(cleanupSpy).toHaveBeenCalledTimes(1);
  });
});
