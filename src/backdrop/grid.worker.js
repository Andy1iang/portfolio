import { createGrid } from "./grid.js";

const drawTile = createGrid(new OffscreenCanvas(1, 1));

self.onmessage = ({ data: { index, first } }) => {
  const ink = drawTile(index, first);
  self.postMessage({ index, ink }, [ink.buffer]);
};
