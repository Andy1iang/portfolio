# Welcome to my website

The animated backdrop is adapted from Lingdong Huang's [Shan Shui Inf](https://github.com/LingDong-/shan-shui-inf). See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for license details.

## Dithered landscape

The scrolling landscape uses blue ink on linen. A web worker draws seeded terrain directly onto a 384 × 525 grid for each tile. The page applies ordered dithering and displays each sample as a 2 × 2 dot. Browsers without worker canvas support draw the same grid on the main thread.

The page keeps visible tiles and generates one tile ahead while scrolling. Reduced motion keeps the scene still and skips lookahead. Dark mode adjusts the ink and background in CSS without regenerating the terrain.
