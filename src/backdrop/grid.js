import { createShanShuiGenerator } from "./shanShuiGenerator.js";
import { shanShuiConfig as config } from "./config.js";
import {
  GRID_WIDTH as width,
  GRID_HEIGHT as height,
  readInk,
  ridge,
} from "./print.js";

const { chunkWidth, generatorBuffer, logicalHeight, seed } = config;

function shadow(slope) {
  return Math.max(0, Math.min(1, 0.45 + slope * 0.75));
}

// Record paths in paint order so foreground strokes hide the layers behind them.
function createPaths(ctx) {
  const paths = [];
  return {
    polyline(points, dx, dy, fill, stroke, weight) {
      if (points.length < 2) return "";
      const path = new Path2D();
      let left = Infinity;
      let right = -Infinity;
      for (const point of points) {
        const x = point[0] + dx;
        const y = point[1] + dy;
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        if (left === Infinity) path.moveTo(x, y);
        else path.lineTo(x, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
      const pad = Number(weight) + 2;
      const id = paths.length;
      paths.push({
        path,
        left: left - pad,
        right: right + pad,
        fill,
        stroke,
        weight,
      });
      return id + ",";
    },
    distantRidge(crest, base, height) {
      const wash = ctx.createLinearGradient(0, base - height, 0, base);
      wash.addColorStop(0, "rgb(150 150 150 / 0.42)");
      wash.addColorStop(0.55, "rgb(150 150 150 / 0.22)");
      wash.addColorStop(1, "rgb(150 150 150 / 0)");
      return this.polyline(crest, 0, 0, wash, "none", 0);
    },
    // Darken slopes facing away from the upper left and fade toward the foot.
    slopes(contours, dx, dy) {
      const crest = contours[0];
      const depth = Math.min(1, (dy - 250) / 210);
      let order = "";
      for (let i = 1; i < crest.length; i++) {
        const a = crest[Math.max(0, i - 2)];
        const b = crest[Math.min(crest.length - 1, i + 1)];
        const rise = b[1] - a[1];
        const run = b[0] - a[0];
        const tone = (14 + shadow(rise / run) * 60) * (0.65 + depth * 0.35);
        const points = contours
          .map((row) => row[i - 1])
          .concat(contours.map((row) => row[i]).reverse());
        const top = dy + Math.min(crest[i][1], crest[i - 1][1]);
        if (top >= dy) continue;
        const wash = ctx.createLinearGradient(0, top, 0, dy);
        wash.addColorStop(0, `rgb(0 0 0 / ${(tone + 10) / 255})`);
        wash.addColorStop(0.48, `rgb(0 0 0 / ${(tone * 0.7 + 10) / 255})`);
        wash.addColorStop(1, "transparent");
        order += this.polyline(points, dx, dy, wash, "none", 0);
      }
      return order;
    },
    finishLayer(order) {
      const layer = [];
      for (const id of order.split(",")) {
        if (paths[id]) layer.push(paths[id]);
      }
      paths.length = 0;
      return layer;
    },
  };
}

// Paint the skyline behind the seeded scene, so mist never covers
// foreground trees or buildings. Sample past tile edges for continuous light.
function paintSkyline(ctx, start) {
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, width, height);
  // Leave space for the full descent of both ranges, including low saddles.
  const image = ctx.getImageData(0, 0, width, Math.ceil(height * 0.5));
  const pad = 32;
  for (const far of [true, false]) {
    const crest = new Float32Array(width + 2 * pad);
    for (let x = -pad; x < width + pad; x++) {
      const wx = ((start * width) / chunkWidth + x) * 2;
      crest[x + pad] = far
        ? 11 + 0.49 * ridge(wx * 0.8)
        : 61 + 0.425 * ridge(wx + 2027);
    }
    for (let x = 0; x < width; x++) {
      const peak = crest[x + pad];
      const fall = far ? 92 : 88;
      for (let y = Math.ceil(peak); y < peak + fall; y++) {
        const t = (y - peak) / fall;
        const u = x + pad + Math.floor(t * 16);
        const slope =
          (crest[u + 6] - crest[u - 6]) / 12 +
          (crest[u + 16] - crest[u - 16]) / 60;
        const shade = shadow(slope);
        const fog = 1 - t;
        const value = (far ? 11 + 12 * shade : 24 + 39 * shade) * fog;
        const i = (y * width + x) * 4 + 1;
        image.data[i] = 245 - value; // readInk samples the green channel.
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}

export function createGrid(canvas) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("The landscape requires a 2D canvas");
  const grid = createPaths(ctx);
  const generator = createShanShuiGenerator({ seed, grid });
  // Plan the opening in the same order for portrait and landscape starts.
  generator.ensureRange(0, chunkWidth + generatorBuffer);

  return function drawTile(index, first) {
    const start = index * chunkWidth;
    const end = start + chunkWidth;
    // The planner already generates a full chunk beyond the requested end.
    // Count it toward the buffer instead of drawing another offscreen chunk.
    generator.ensureRange(
      Math.max(0, start - generatorBuffer),
      end + generatorBuffer - chunkWidth,
    );
    generator.discardOutside(first * chunkWidth - generatorBuffer, Infinity);
    const layers = generator.renderRange(start, end, generatorBuffer);
    ctx.resetTransform();
    paintSkyline(ctx, start);
    ctx.scale(width / chunkWidth, height / logicalHeight);
    ctx.translate(-start, 0);
    for (const layer of layers) {
      for (const { path, left, right, fill, stroke, weight } of layer) {
        if (right < start || left > end) continue;
        if (fill !== "none" && fill !== "rgba(0,0,0,0)") {
          ctx.fillStyle = fill;
          ctx.fill(path);
        }
        if (weight > 0 && stroke !== "none") {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = weight;
          ctx.stroke(path);
        }
      }
    }
    return readInk(ctx);
  };
}
