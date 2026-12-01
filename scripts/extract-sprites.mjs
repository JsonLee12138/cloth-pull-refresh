import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const FRAMES_DIR =
  process.env.FRAMES_DIR ||
  "/Users/jsonlee/.gemini/antigravity/brain/49a5a756-ec74-40e9-bc42-b041000c4e43/scratch/frames_clean";
const OUT_DIR = path.resolve(import.meta.dirname, "../src/assets");

const SRC_W = 480;
const SRC_H = 290;

// Hand crop inside 480x290 (centered on x=240, plenty of room for full swing + soft shadow)
const HAND_CROP_X = 96;
const HAND_CROP_Y = 0;
const HAND_CROP_W = 288;
const HAND_CROP_H = 204;
const HAND_OUT_W = 180;
const HAND_OUT_H = 128;

// Cloth folds crop (full width 480x290 -> 300x182)
const CLOTH_OUT_W = 300;
const CLOTH_OUT_H = 182;

const SWING_FRAMES = [];
for (let f = 35; f <= 77; f += 2) {
  SWING_FRAMES.push(f);
}

const GRAB_FRAMES = [
  84, 86, 88, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108,
  110, 112, 114, 116,
];

function framePath(num) {
  return path.join(FRAMES_DIR, `c_${String(num).padStart(3, "0")}.png`);
}

async function loadRaw(num) {
  const { data, info } = await sharp(framePath(num))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Pure pink-skin chroma detector (zero false positives on neutral gray cloth/text).
 */
function skinChroma(r, g, b) {
  if (r <= g || r <= b) return 0;
  // Skin has strong (r - b) and positive (r - g), whereas grayscale has ~0 for both.
  return Math.min((r - b) * 0.85, (r - g) * 1.15);
}

/**
 * Extract the 3D pink hand with transparent background.
 */
function extractHandCrop(src, includeSoftShadow, frameNum = 0) {
  const out = new Uint8Array(HAND_CROP_W * HAND_CROP_H * 4);
  const bgLum = 240;

  // Once the fist has retracted behind the Dynamic Island (f >= 106), return empty transparent frame
  if (!includeSoftShadow && frameNum >= 106) {
    return out;
  }

  for (let y = 0; y < HAND_CROP_H; y++) {
    // At f=105 only the very tip of the fist remains at y <= 24
    if (!includeSoftShadow && frameNum === 105 && y > 24) {
      continue;
    }
    for (let x = 0; x < HAND_CROP_W; x++) {
      const sx = HAND_CROP_X + x;
      const sy = HAND_CROP_Y + y;
      const si = (sy * src.width + sx) * 4;
      const di = (y * HAND_CROP_W + x) * 4;

      const r = src.data[si];
      const g = src.data[si + 1];
      const b = src.data[si + 2];

      const chroma = skinChroma(r, g, b);
      const lum = (r + g + b) / 3;

      const skinAlpha = includeSoftShadow
        ? smoothstep(3.0, 13.0, chroma)
        : smoothstep(4.5, 14.0, chroma);

      let alpha = skinAlpha;
      let outR = r;
      let outG = g;
      let outB = b;

      if (includeSoftShadow) {
        const edgeX = Math.min(x, HAND_CROP_W - 1 - x);
        const edgeY = HAND_CROP_H - 1 - y;
        const borderFade = smoothstep(0, 28, edgeX) * smoothstep(0, 28, edgeY);

        const shadowStrength = smoothstep(236, 195, lum) * borderFade;
        const shadowAlpha = shadowStrength * 0.36;
        alpha = Math.max(skinAlpha, shadowAlpha);

        if (skinAlpha < 0.12 && alpha > 0.01) {
          outR = 95;
          outG = 92;
          outB = 96;
        }
      }

      if (alpha > 0.02 && alpha < 0.98 && skinAlpha > 0.1) {
        const rimBg = includeSoftShadow ? bgLum : 210;
        const inv = 1 / Math.max(alpha, 0.35);
        outR = clamp(Math.round((r - rimBg * (1 - alpha)) * inv), 0, 255);
        outG = clamp(Math.round((g - rimBg * (1 - alpha)) * inv), 0, 255);
        outB = clamp(Math.round((b - rimBg * (1 - alpha)) * inv), 0, 255);
      }

      out[di] = outR;
      out[di + 1] = outG;
      out[di + 2] = outB;
      out[di + 3] = clamp(Math.round(alpha * 255), 0, 255);
    }
  }

  return out;
}

function dilateMask(mask, width, height, radius) {
  let cur = new Uint8Array(mask);
  for (let pass = 0; pass < radius; pass++) {
    const next = new Uint8Array(cur);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        if (cur[idx] || cur[idx - 1] || cur[idx + 1] || cur[idx - width] || cur[idx + width]) {
          next[idx] = 1;
        }
      }
    }
    cur = next;
  }
  return cur;
}

/**
 * Coarse-to-fine harmonic inpainting (eliminates scanline artifacts cleanly).
 */
function inpaintGray(gray, mask, width, height, iterations = 260) {
  const buf = new Float32Array(gray);

  // Initialize masked pixels with multi-directional average (up/down/left/right)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (!mask[idx]) continue;

      let sum = 0;
      let wsum = 0;
      let lx = x - 1;
      while (lx >= 0 && mask[y * width + lx]) lx--;
      let rx = x + 1;
      while (rx < width && mask[y * width + rx]) rx++;
      let uy = y - 1;
      while (uy >= 0 && mask[uy * width + x]) uy--;
      let dy = y + 1;
      while (dy < height && mask[dy * width + x]) dy++;

      if (lx >= 0) {
        const w = 1 / (x - lx);
        sum += gray[y * width + lx] * w;
        wsum += w;
      }
      if (rx < width) {
        const w = 1 / (rx - x);
        sum += gray[y * width + rx] * w;
        wsum += w;
      }
      if (uy >= 0) {
        const w = 1 / (y - uy);
        sum += gray[uy * width + x] * w;
        wsum += w;
      }
      if (dy < height) {
        const w = 1 / (dy - y);
        sum += gray[dy * width + x] * w;
        wsum += w;
      }
      if (wsum > 0) buf[idx] = sum / wsum;
    }
  }

  // In-place Gauss-Seidel SOR (omega = 1.65) converges ~5x faster than Jacobi
  const omega = 1.65;
  for (let it = 0; it < iterations; it++) {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        if (!mask[idx]) continue;
        const avg = (buf[idx - 1] + buf[idx + 1] + buf[idx - width] + buf[idx + width]) * 0.25;
        buf[idx] = buf[idx] + omega * (avg - buf[idx]);
      }
    }
  }

  return buf;
}

/**
 * Track vertical displacement `dy` of the foreground UI across grab frames
 * using the uniquely colored avatar icon (x=408..452) with monotonic enforcement.
 */
async function estimateUiOffsets(frameNums) {
  const ref = await loadRaw(84);
  const templateY0 = 208;
  const templateY1 = 258;
  const x0 = 408;
  const x1 = 452;

  const offsets = new Map();
  let prevDy = 0;

  for (const f of frameNums) {
    if (f <= 99) {
      offsets.set(f, 0);
      continue;
    }
    const cur = await loadRaw(f);
    let bestDy = prevDy;
    let bestErr = Infinity;
    const minSearch = prevDy;
    const maxSearch = Math.min(208, prevDy + 42);

    for (let dy = minSearch; dy <= maxSearch; dy++) {
      let err = 0;
      let samples = 0;
      for (let y = templateY0; y <= templateY1; y += 2) {
        const cy = y - dy;
        if (cy < 4) continue;
        for (let x = x0; x <= x1; x += 2) {
          const ri = (y * SRC_W + x) * 4;
          const ci = (cy * SRC_W + x) * 4;
          err +=
            Math.abs(ref.data[ri] - cur.data[ci]) +
            Math.abs(ref.data[ri + 1] - cur.data[ci + 1]) +
            Math.abs(ref.data[ri + 2] - cur.data[ci + 2]);
          samples++;
        }
      }
      const avg = samples > 0 ? err / samples : Infinity;
      if (avg < bestErr) {
        bestErr = avg;
        bestDy = dy;
      }
    }
    prevDy = bestDy;
    offsets.set(f, bestDy);
  }
  return offsets;
}

/**
 * Build a clean static pixel mask of the header UI elements from frame 84.
 */
async function buildHeaderUiMask() {
  const f84 = await loadRaw(84);
  const headerMask = new Uint8Array(SRC_W * SRC_H);
  const inBox = (x, y) =>
    (x >= 24 && x <= 84 && y >= 204 && y <= 268) ||
    (x >= 164 && x <= 316 && y >= 194 && y <= 268) ||
    (x >= 398 && x <= 464 && y >= 202 && y <= 268);

  for (let y = 190; y < 275; y++) {
    for (let x = 20; x < 466; x++) {
      if (!inBox(x, y)) continue;
      const i = (y * SRC_W + x) * 4;
      const r = f84.data[i];
      const g = f84.data[i + 1];
      const b = f84.data[i + 2];
      const lum = (r + g + b) / 3;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (lum < 230 || sat > 10) {
        headerMask[y * SRC_W + x] = 1;
      }
    }
  }

  return dilateMask(headerMask, SRC_W, SRC_H, 4);
}

function extractClothFrame(src, dy, headerMask, frameIdx, totalFrames) {
  const gray = new Float32Array(SRC_W * SRC_H);
  const mask = new Uint8Array(SRC_W * SRC_H);

  // Popular Food starts around y = 285 - dy (below this, only flat bg + lower UI exist)
  const lowerCutoffY = Math.max(0, 278 - dy);

  for (let y = 0; y < SRC_H; y++) {
    for (let x = 0; x < SRC_W; x++) {
      const idx = y * SRC_W + x;
      const si = idx * 4;
      const r = src.data[si];
      const g = src.data[si + 1];
      const b = src.data[si + 2];
      const lum = (r + g + b) / 3;
      const chroma = skinChroma(r, g, b);
      const sat = Math.max(r, g, b) - Math.min(r, g, b);

      gray[idx] = lum;

      // 1. Hand mask (central corridor, pink skin)
      if (x >= 96 && x <= 384 && y <= 205 && chroma > 3.0) {
        mask[idx] = 1;
      }

      // 2. Saturated UI (avatar, red notification dot, icons)
      if (sat > 10) {
        mask[idx] = 1;
      }

      // 3. Shifted header UI mask from f84
      const refY = y + dy;
      if (refY >= 0 && refY < SRC_H && headerMask[refY * SRC_W + x]) {
        mask[idx] = 1;
      }

      // 4. Below Popular Food threshold: treat as neutral white background
      if (y >= lowerCutoffY) {
        gray[idx] = 240;
        mask[idx] = 0;
      }
    }
  }

  const dilated = dilateMask(mask, SRC_W, SRC_H, 3);
  const cleaned = inpaintGray(gray, dilated, SRC_W, SRC_H, 280);

  const out = new Uint8Array(SRC_W * SRC_H * 4);
  const bgLum = 239;
  // Smooth intro ramp so frames 0-2 don't show residual arm shadow before pinch begins,
  // and smooth tail fade-out so folds settle seamlessly to #FFFFFF
  const introFade = smoothstep(0, 4, frameIdx);
  const tailFade = 1 - smoothstep(totalFrames - 4, totalFrames - 1, frameIdx);

  for (let y = 0; y < SRC_H; y++) {
    const cutoffFade = 1 - smoothstep(lowerCutoffY - 28, lowerCutoffY, y);
    const bottomFade = 1 - smoothstep(SRC_H - 44, SRC_H - 4, y);
    for (let x = 0; x < SRC_W; x++) {
      const idx = y * SRC_W + x;
      const sideFade = smoothstep(0, 28, x) * smoothstep(0, 28, SRC_W - 1 - x);
      const spatialWeight = bottomFade * cutoffFade * sideFade * introFade * tailFade;

      let norm = (cleaned[idx] / bgLum) * 255;
      if (norm > 249) norm = 255;

      const finalLum = clamp(Math.round(255 - (255 - norm) * spatialWeight), 0, 255);

      const di = idx * 4;
      out[di] = finalLum;
      out[di + 1] = finalLum;
      out[di + 2] = finalLum;
      out[di + 3] = 255;
    }
  }

  return out;
}

async function packGridSheet({ frames, rawW, rawH, cellW, cellH, cols, rows, outFile, quality }) {
  const composites = [];
  for (let i = 0; i < frames.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const resized = await sharp(frames[i], {
      raw: { width: rawW, height: rawH, channels: 4 },
    })
      .resize(cellW, cellH, { kernel: "lanczos3" })
      .png()
      .toBuffer();

    composites.push({
      input: resized,
      left: col * cellW,
      top: row * cellH,
    });
  }

  await sharp({
    create: {
      width: cols * cellW,
      height: rows * cellH,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .webp({ quality, alphaQuality: 95, effort: 6 })
    .toFile(outFile);
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  console.log("Frames directory:", FRAMES_DIR);
  console.log("Total source frames:", readdirSync(FRAMES_DIR).length);

  // 1. Hand swing sprite sheet (22 frames, 6x4)
  const swingBuffers = [];
  for (const f of SWING_FRAMES) {
    const raw = await loadRaw(f);
    swingBuffers.push(extractHandCrop(raw, true));
  }
  await packGridSheet({
    frames: swingBuffers,
    rawW: HAND_CROP_W,
    rawH: HAND_CROP_H,
    cellW: HAND_OUT_W,
    cellH: HAND_OUT_H,
    cols: 6,
    rows: 4,
    outFile: path.join(OUT_DIR, "hand-swing.webp"),
    quality: 90,
  });
  console.log("Wrote hand-swing.webp");

  // 2. Hand grab sprite sheet (26 frames, 6x5)
  const grabBuffers = [];
  for (const f of GRAB_FRAMES) {
    const raw = await loadRaw(f);
    grabBuffers.push(extractHandCrop(raw, false, f));
  }
  await packGridSheet({
    frames: grabBuffers,
    rawW: HAND_CROP_W,
    rawH: HAND_CROP_H,
    cellW: HAND_OUT_W,
    cellH: HAND_OUT_H,
    cols: 6,
    rows: 5,
    outFile: path.join(OUT_DIR, "hand-grab.webp"),
    quality: 90,
  });
  console.log("Wrote hand-grab.webp");

  // 3. Cloth folds sprite sheet (26 frames, 6x5)
  const offsets = await estimateUiOffsets(GRAB_FRAMES);
  console.log("Tracked UI offsets:", GRAB_FRAMES.map((f) => `${f}:${offsets.get(f)}`).join(" "));
  const headerMask = await buildHeaderUiMask();

  const clothBuffers = [];
  for (let i = 0; i < GRAB_FRAMES.length; i++) {
    const f = GRAB_FRAMES[i];
    const raw = await loadRaw(f);
    clothBuffers.push(
      extractClothFrame(raw, offsets.get(f) ?? 0, headerMask, i, GRAB_FRAMES.length),
    );
  }
  await packGridSheet({
    frames: clothBuffers,
    rawW: SRC_W,
    rawH: SRC_H,
    cellW: CLOTH_OUT_W,
    cellH: CLOTH_OUT_H,
    cols: 6,
    rows: 5,
    outFile: path.join(OUT_DIR, "cloth-folds.webp"),
    quality: 88,
  });
  console.log("Wrote cloth-folds.webp");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
