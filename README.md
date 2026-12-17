# Welcome to my website

The animated backdrop is adapted from Lingdong Huang's [Shan Shui Inf](https://github.com/LingDong-/shan-shui-inf). See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for license details.

## Dithered landscape

The scrolling landscape uses blue ink on linen. A web worker draws seeded terrain directly onto a 384 × 525 grid for each tile. The page applies ordered dithering and displays each sample as a 2 × 2 dot. Browsers without worker canvas support draw the same grid on the main thread.

The opening tiles appear together in a single left-to-right fade. Production builds cache up to three opening grids in the browser for repeat visits. The page generates one tile ahead while scrolling. Reduced motion skips the fade, scrolling and lookahead.
