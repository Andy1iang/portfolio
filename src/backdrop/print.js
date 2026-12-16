import { shanShuiConfig as config } from "./config.js";

// Work at a fixed resolution in landscape space. Each tile spans a whole
// number of dither matrices, even after a resize.
export const WIDTH = config.chunkWidth * config.rasterScale;
export const HEIGHT = Math.round(config.logicalHeight * config.rasterScale);
export const GRID_WIDTH = WIDTH / 2;
export const GRID_HEIGHT = Math.floor(HEIGHT / 2);

export function readInk(ctx) {
  const { width, height } = ctx.canvas;
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const ink = new Uint8Array(width * height);
  // The green channel carries the shading. Leave the lightest marks clear.
  for (let i = 0; i < ink.length; i++) {
    ink[i] = Math.max(0, 245 - pixels[4 * i + 1]);
  }
  return ink;
}

function noise(x) {
  const i = Math.floor(x);
  const t = x - i;
  const hash = (n) => {
    const f = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return f - Math.floor(f);
  };
  return hash(i) * (1 - t) + hash(i + 1) * t;
}

// Two distant ranges disappear into the mist above the original waterline.
export function ridge(x) {
  return (
    124 * noise(x / 244) +
    75 * noise(x / 92) +
    34 * noise(x / 35) +
    13 * noise(x / 11) +
    7 * noise(x / 4)
  );
}

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function dither(ctx, ink) {
  const offsets = [0, 4, WIDTH * 4, WIDTH * 4 + 4];
  const image = ctx.createImageData(WIDTH, HEIGHT);
  const out = image.data;
  for (let y = 0; y < GRID_HEIGHT; y++) {
    for (let x = 0; x < GRID_WIDTH; x++) {
      const value = ink[y * GRID_WIDTH + x];
      if (!value) continue;
      const threshold = (bayer[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
      const density = Math.min(1, value / 145);
      const i = (y * WIDTH + x) * 2 * 4;
      let opacity = threshold < density ? 122 + 124 * density : 68 * density;
      // Fade the last pale dots at each mountain's foot so they don't
      // disappear abruptly when the ink falls below the Bayer threshold.
      if (y < GRID_HEIGHT / 2 && value < 30) {
        const mist = Math.max(0, Math.min(0.8, (200 - y) / 80));
        const foot = Math.min(1, value / 16 + Math.max(0, y - 220) / 40);
        opacity *= Math.min(1 - (1 - value / 30) * mist, foot);
      }
      for (const delta of offsets) {
        const offset = i + delta;
        out[offset] = 24;
        out[offset + 1] = 64;
        out[offset + 2] = 84;
        out[offset + 3] = opacity;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}

export function renderTile(ink) {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  dither(canvas.getContext("2d"), ink);
  return canvas;
}
