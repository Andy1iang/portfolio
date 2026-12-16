export interface ShanShuiConfig {
  readonly seed: string;
  readonly logicalHeight: number;
  readonly chunkWidth: number;
  readonly generatorBuffer: number;
  readonly rasterScale: number;
  readonly motionRampSeconds: number;
}

export const shanShuiConfig: Readonly<ShanShuiConfig>;
