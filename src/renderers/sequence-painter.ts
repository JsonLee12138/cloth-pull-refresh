import { DEFAULT_SEQUENCE_ASSETS } from "../assets/default-sprites.ts";
import type {
  FrameRenderState,
  RefreshRenderer,
  SequenceAssetConfig,
  SequencePainterOptions,
  SpriteGridSpec,
} from "../types.ts";

type DecodedSource = ImageBitmap | HTMLImageElement | HTMLCanvasElement;

const bitmapCache = new Map<string, Promise<DecodedSource>>();

/**
 * Convert a white-background grayscale multiply sheet (`#FFFFFF` = no shadow)
 * into an alpha-channel shadow sheet (`alpha = 255 - lum`) so it blends identically
 * to `multiply` over any DOM background color from within a transparent canvas.
 */
function buildAlphaClothSheet(source: DecodedSource): DecodedSource {
  if (typeof document === "undefined") return source;
  const w = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const h = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (!w || !h) return source;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return source;

  ctx.drawImage(source, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
    const shadowAlpha = Math.max(0, Math.min(255, Math.round(255 - lum)));
    // Subtle neutral slate tint so cloth fold shadows feel crisp rather than muddy
    d[i] = 16;
    d[i + 1] = 18;
    d[i + 2] = 24;
    d[i + 3] = shadowAlpha;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

async function decodeSpriteSource(url: string): Promise<DecodedSource> {
  const cached = bitmapCache.get(url);
  if (cached) return cached;

  const promise = (async (): Promise<DecodedSource> => {
    if (typeof createImageBitmap === "function" && typeof fetch === "function") {
      try {
        const res = await fetch(url);
        const blob = await res.blob();
        return await createImageBitmap(blob);
      } catch {
        // Fall through to HTMLImageElement loader for restricted/data URLs
      }
    }

    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = url;
    });
  })();

  bitmapCache.set(url, promise);
  return promise;
}

/**
 * Pre-decoded Sprite Sequence + Canvas 2D Painter.
 * Layer 1 (Cloth Folds): offscreen gradient feather mask + `multiply` composite.
 * Layer 2 (3D Hand): crisp `source-over` draw on top of the cloth layer.
 */
export class SequenceCanvasPainter implements RefreshRenderer {
  private readonly assets: SequenceAssetConfig;
  private clothOpacity: number;
  private readonly featherRatio: number;
  private readonly maxStageWidth: number;

  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private scratchCanvas: HTMLCanvasElement | null = null;
  private scratchCtx: CanvasRenderingContext2D | null = null;

  private width = 0;
  private height = 0;
  private dpr = 1;
  private lastFrame: FrameRenderState | null = null;
  private destroyed = false;

  private swingSheet: DecodedSource | null = null;
  private grabSheet: DecodedSource | null = null;
  private clothSheet: DecodedSource | null = null;

  constructor(options: SequencePainterOptions = {}) {
    this.assets = options.assets ?? DEFAULT_SEQUENCE_ASSETS;
    this.clothOpacity = options.clothOpacity ?? 1;
    this.featherRatio = options.featherRatio ?? 0.14;
    this.maxStageWidth = options.maxStageWidth ?? 430;
  }

  setClothOpacity(opacity: number): void {
    this.clothOpacity = Math.max(0, Math.min(1, opacity));
    if (this.lastFrame) {
      this.render({
        ...this.lastFrame,
        clothOpacity: this.lastFrame.state === "grabbing" ? this.clothOpacity : 0,
      });
    }
  }

  async mount(canvas: HTMLCanvasElement): Promise<void> {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    if (typeof document !== "undefined") {
      this.scratchCanvas = document.createElement("canvas");
      this.scratchCtx = this.scratchCanvas.getContext("2d");
    }

    const [swing, grab, cloth] = await Promise.all([
      decodeSpriteSource(this.assets.handSwing.url),
      decodeSpriteSource(this.assets.handGrab.url),
      decodeSpriteSource(this.assets.clothFolds.url),
    ]);

    if (this.destroyed) return;
    this.swingSheet = swing;
    this.grabSheet = grab;
    this.clothSheet = buildAlphaClothSheet(cloth);

    if (this.lastFrame) {
      this.render(this.lastFrame);
    }
  }

  resize(width: number, height: number, dpr: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = Math.max(1, dpr);

    if (this.canvas) {
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
    }

    if (this.lastFrame) {
      this.render(this.lastFrame);
    }
  }

  render(frame: FrameRenderState): void {
    this.lastFrame = frame;
    const ctx = this.ctx;
    if (!ctx || this.width <= 0 || this.height <= 0) return;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    if (frame.state === "idle") {
      ctx.restore();
      return;
    }

    const stageW = Math.min(this.width, this.maxStageWidth);
    const scale = stageW / this.assets.stageWidth;
    const drawStageW = this.assets.stageWidth * scale;
    const drawStageH = this.assets.stageHeight * scale;
    const stageLeft = (this.width - drawStageW) / 2;

    const effectiveClothOpacity =
      frame.state === "grabbing"
        ? Math.max(0, Math.min(1, frame.clothOpacity * this.clothOpacity))
        : 0;

    // Pass 1: Cloth wrinkles (feathered via ShaderMask-like gradient + multiply blend)
    if (effectiveClothOpacity > 0.005 && this.clothSheet) {
      this.drawFeatheredCloth(
        ctx,
        this.clothSheet,
        this.assets.clothFolds,
        frame.grabFrameIndex,
        stageLeft,
        drawStageW,
        drawStageH,
        effectiveClothOpacity,
      );
    }

    // Pass 2: 3D Hand (source-over)
    const handLeft = stageLeft + this.assets.handRect.x * scale;
    const handW = this.assets.handRect.width * scale;
    const handH = this.assets.handRect.height * scale;

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;

    if (
      frame.state === "pulling" ||
      frame.state === "armed" ||
      (frame.state === "settling" && frame.contentOffsetY > 0.5)
    ) {
      if (this.swingSheet) {
        const clamped = Math.min(1.25, Math.max(0, frame.pullProgress));
        const slideT = Math.min(1, clamped);
        const overscrollY = Math.max(0, clamped - 1) * 18 * scale;
        // Ease hand out from behind top edge / Dynamic Island as user pulls
        const handY = -handH * (1 - slideT) + overscrollY;
        ctx.globalAlpha = Math.min(1, slideT * 1.45);
        this.drawCell(
          ctx,
          this.swingSheet,
          this.assets.handSwing,
          0,
          handLeft,
          handY,
          handW,
          handH,
        );
      }
    } else if (frame.state === "loading" || frame.state === "centering") {
      if (this.swingSheet) {
        this.drawCell(
          ctx,
          this.swingSheet,
          this.assets.handSwing,
          frame.swingFrameIndex,
          handLeft,
          0,
          handW,
          handH,
        );
      }
    } else if (frame.state === "grabbing") {
      if (this.grabSheet) {
        this.drawCell(
          ctx,
          this.grabSheet,
          this.assets.handGrab,
          frame.grabFrameIndex,
          handLeft,
          0,
          handW,
          handH,
        );
      }
    }

    ctx.restore();
  }

  private drawFeatheredCloth(
    mainCtx: CanvasRenderingContext2D,
    sheet: DecodedSource,
    spec: SpriteGridSpec,
    frameIndex: number,
    destX: number,
    destW: number,
    destH: number,
    opacity: number,
  ): void {
    const scratch = this.scratchCanvas;
    const sctx = this.scratchCtx;
    if (!scratch || !sctx) {
      mainCtx.save();
      mainCtx.globalCompositeOperation = "multiply";
      mainCtx.globalAlpha = opacity;
      this.drawCell(mainCtx, sheet, spec, frameIndex, destX, 0, destW, destH);
      mainCtx.restore();
      return;
    }

    const pw = Math.max(1, Math.round(destW * this.dpr));
    const ph = Math.max(1, Math.round(destH * this.dpr));
    if (scratch.width !== pw || scratch.height !== ph) {
      scratch.width = pw;
      scratch.height = ph;
    }

    sctx.save();
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, pw, ph);
    sctx.globalCompositeOperation = "source-over";
    this.drawCell(sctx, sheet, spec, frameIndex, 0, 0, pw, ph);

    // Apply soft bottom + side feather mask (equivalent to Flutter ShaderMask)
    sctx.globalCompositeOperation = "destination-in";
    const vGrad = sctx.createLinearGradient(0, 0, 0, ph);
    vGrad.addColorStop(0, "rgba(0,0,0,1)");
    vGrad.addColorStop(Math.max(0.5, 1 - this.featherRatio), "rgba(0,0,0,1)");
    vGrad.addColorStop(1, "rgba(0,0,0,0)");
    sctx.fillStyle = vGrad;
    sctx.fillRect(0, 0, pw, ph);

    const hFeather = Math.min(0.15, this.featherRatio * 0.7);
    const hGrad = sctx.createLinearGradient(0, 0, pw, 0);
    hGrad.addColorStop(0, "rgba(0,0,0,0)");
    hGrad.addColorStop(hFeather, "rgba(0,0,0,1)");
    hGrad.addColorStop(1 - hFeather, "rgba(0,0,0,1)");
    hGrad.addColorStop(1, "rgba(0,0,0,0)");
    sctx.fillStyle = hGrad;
    sctx.fillRect(0, 0, pw, ph);
    sctx.restore();

    mainCtx.save();
    mainCtx.globalCompositeOperation = "source-over";
    mainCtx.globalAlpha = opacity;
    mainCtx.drawImage(scratch, 0, 0, pw, ph, destX, 0, destW, destH);
    mainCtx.restore();
  }

  private drawCell(
    ctx: CanvasRenderingContext2D,
    sheet: DecodedSource,
    spec: SpriteGridSpec,
    frameIndex: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void {
    const idx = Math.max(0, Math.min(spec.frameCount - 1, frameIndex));
    const col = idx % spec.columns;
    const row = Math.floor(idx / spec.columns);
    const sx = col * spec.cellWidth;
    const sy = row * spec.cellHeight;
    ctx.drawImage(sheet, sx, sy, spec.cellWidth, spec.cellHeight, dx, dy, dw, dh);
  }

  destroy(): void {
    this.destroyed = true;
    this.canvas = null;
    this.ctx = null;
    this.scratchCanvas = null;
    this.scratchCtx = null;
    this.lastFrame = null;
  }
}
