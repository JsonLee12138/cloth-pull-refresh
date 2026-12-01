import clothFoldsUrl from "./cloth-folds.webp";
import handGrabUrl from "./hand-grab.webp";
import handSwingUrl from "./hand-swing.webp";
import type { SequenceAssetConfig } from "../types.ts";

/**
 * Built-in sprite asset configuration extracted and cleaned from the reference prototype.
 * All dimensions share a 480x290 logical header stage centered horizontally on x = 240.
 */
export const DEFAULT_SEQUENCE_ASSETS: SequenceAssetConfig = {
  stageWidth: 480,
  stageHeight: 290,
  handRect: {
    x: 96,
    y: 0,
    width: 288,
    height: 204,
  },
  handSwing: {
    url: handSwingUrl,
    frameCount: 22,
    columns: 6,
    rows: 4,
    cellWidth: 180,
    cellHeight: 128,
  },
  handGrab: {
    url: handGrabUrl,
    frameCount: 26,
    columns: 6,
    rows: 5,
    cellWidth: 180,
    cellHeight: 128,
  },
  clothFolds: {
    url: clothFoldsUrl,
    frameCount: 26,
    columns: 6,
    rows: 5,
    cellWidth: 300,
    cellHeight: 182,
  },
};
