export class ShanShuiBackdrop {
  constructor(mount: HTMLElement, options: { speed: number });
  start(): void;
  setSpeed(speed: number): void;
  destroy(): void;
}
