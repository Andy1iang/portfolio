import { shanShuiConfig as config } from "./config.js";
import { renderTile } from "./print.js";

export class ShanShuiBackdrop {
  #mount;
  #speed;
  #cursor;
  #elapsed = 0;
  #lastTime;
  #frame;
  #resizeObserver;
  #scale = 1;
  #visibleWidth = 0;
  #tiles = new Map();
  #loading = new Set();
  #worker;
  #drawTile;
  #drawFrame;
  #destroyed = false;

  constructor(mount, { speed }) {
    this.#mount = mount;
    this.#speed = speed;
  }

  start() {
    if (window.OffscreenCanvas && window.Worker) {
      try {
        this.#worker = new Worker(
          new URL("./grid.worker.js", import.meta.url),
          {
            type: "module",
          },
        );
        this.#worker.onmessage = ({ data }) =>
          this.#receive(data.index, data.ink);
        this.#worker.onerror = this.#useCanvas;
      } catch {
        this.#useCanvas();
      }
    } else {
      this.#useCanvas();
    }
    this.#resizeObserver = new ResizeObserver(this.#resize);
    this.#resizeObserver.observe(this.#mount);
    this.#resize();
  }

  setSpeed(speed) {
    this.#speed = speed;
    this.#lastTime = undefined;
    this.#elapsed = 0;
    this.#plan();
    this.#schedule();
  }

  destroy() {
    this.#destroyed = true;
    this.#resizeObserver.disconnect();
    cancelAnimationFrame(this.#frame);
    this.#worker?.terminate();
    cancelAnimationFrame(this.#drawFrame);
    this.#loading.clear();
    this.#tiles.clear();
    this.#mount.replaceChildren();
  }

  #resize = () => {
    const { clientWidth, clientHeight } = this.#mount;
    this.#scale = Math.max(1, clientHeight) / config.logicalHeight;
    this.#visibleWidth = clientWidth / this.#scale;
    // Frame the riverside huts below the copy on narrow portrait screens.
    // Only choose an opening once, so rotating the device preserves progress.
    this.#cursor ??=
      this.#visibleWidth < config.chunkWidth ? 840 - this.#visibleWidth / 2 : 0;
    this.#plan();
    this.#position();
  };

  #first(cursor) {
    return Math.floor(cursor / config.chunkWidth);
  }

  #last(cursor) {
    return Math.floor((cursor + this.#visibleWidth) / config.chunkWidth);
  }

  #plan() {
    const first = this.#first(this.#cursor);
    const last = this.#last(this.#cursor);
    const through = this.#speed ? last + 1 : last;
    for (const [index, canvas] of this.#tiles) {
      if (index < first || index > through) {
        canvas.remove();
        this.#tiles.delete(index);
      }
    }
    for (let index = first; index <= through; index++) {
      if (this.#tiles.has(index) || this.#loading.has(index)) continue;
      this.#loading.add(index);
      this.#worker?.postMessage({ index, first });
    }
    if (this.#drawTile && this.#loading.size && this.#drawFrame === undefined) {
      this.#drawFrame = requestAnimationFrame(this.#drawNext);
    }
  }

  #position() {
    // Snap shared edges to device pixels, so adjacent tiles never leave
    // hairline gaps or shimmer as the browser resamples a moving pattern.
    const ratio = window.devicePixelRatio || 1;
    const snap = (x) => Math.round(x * this.#scale * ratio) / ratio;
    for (const [index, canvas] of this.#tiles) {
      const start = index * config.chunkWidth;
      canvas.style.width = `${snap(start + config.chunkWidth) - snap(start)}px`;
      canvas.style.transform = `translate3d(${snap(start) - snap(this.#cursor)}px,0,0)`;
    }
  }

  #schedule() {
    if (this.#frame !== undefined || !this.#speed || this.#destroyed) return;
    this.#frame = requestAnimationFrame(this.#animate);
  }

  #animate = (time) => {
    this.#frame = undefined;
    if (!this.#speed) return;
    const delta = Math.min((time - (this.#lastTime ?? time)) / 1000, 0.1);
    this.#elapsed += delta;
    const t = Math.min(1, this.#elapsed / config.motionRampSeconds);
    const next = this.#cursor + this.#speed * t * t * (3 - 2 * t) * delta;
    for (let i = this.#first(this.#cursor); i <= this.#last(next); i++) {
      if (!this.#tiles.has(i)) {
        this.#lastTime = undefined;
        return; // Loading the missing tile wakes the animation.
      }
    }
    this.#lastTime = time;
    const changed =
      this.#first(this.#cursor) !== this.#first(next) ||
      this.#last(this.#cursor) !== this.#last(next);
    const previous = this.#cursor;
    this.#cursor = next;
    if (changed) this.#plan();
    const pixels = this.#scale * (window.devicePixelRatio || 1);
    if (Math.round(next * pixels) !== Math.round(previous * pixels))
      this.#position();
    this.#schedule();
  };

  #receive(index, ink) {
    if (this.#destroyed) return;
    this.#loading.delete(index);
    const canvas = renderTile(ink);
    this.#tiles.set(index, canvas);
    this.#mount.append(canvas);
    this.#plan();
    this.#position();
    this.#schedule();
  }

  // Some browsers support canvas only on the main thread. Use the same
  // seeded grid and allow the page to paint between tiles.
  #useCanvas = async () => {
    this.#worker?.terminate();
    this.#worker = undefined;
    const { createGrid } = await import("./grid.js");
    if (this.#destroyed) return;
    this.#drawTile = createGrid(document.createElement("canvas"));
    this.#plan();
  };

  #drawNext = () => {
    this.#drawFrame = undefined;
    const index = this.#loading.values().next().value;
    if (index === undefined) return;
    this.#receive(index, this.#drawTile(index, this.#first(this.#cursor)));
  };
}
