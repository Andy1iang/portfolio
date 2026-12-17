import { createGrid } from "./grid.js";
import { GRID_WIDTH, GRID_HEIGHT } from "./print.js";

// The worker filename includes a hash of the generator in production.
// Keep three stable cache keys and replace stale tiles in place.
const cache = import.meta.env.PROD
  ? Promise.resolve()
      .then(() => caches.open("shan-shui-opening"))
      .catch(() => null)
  : null;
let drawTile;

async function loadTile(index, first) {
  const store = index < 3 ? await cache : null;
  const key = new URL(`./landscape-tile-${index}`, self.location.href);
  if (store) {
    try {
      const saved = await store.match(key);
      if (saved?.headers.get("X-Generator") === self.location.pathname) {
        const ink = new Uint8Array(await saved.arrayBuffer());
        if (ink.length === GRID_WIDTH * GRID_HEIGHT) return ink;
      }
    } catch {
      // The browser may restrict storage. Generate the tile normally.
    }
  }
  drawTile ??= createGrid(new OffscreenCanvas(1, 1));
  const ink = drawTile(index, first);
  if (store) {
    const response = new Response(ink, {
      headers: { "X-Generator": self.location.pathname },
    });
    // Never wait for disk writes or require available quota to display ink.
    store.put(key, response).catch(() => {});
  }
  return ink;
}

self.onmessage = async ({ data: { index, first } }) => {
  try {
    const ink = await loadTile(index, first);
    self.postMessage({ index, ink }, [ink.buffer]);
  } catch {
    // Let the page draw the same grid if worker canvas setup failed.
    self.postMessage({ index, ink: null });
  }
};
