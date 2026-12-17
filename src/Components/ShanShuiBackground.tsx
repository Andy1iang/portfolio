import { useLayoutEffect, useRef } from "react";
import { ShanShuiBackdrop } from "../backdrop/ShanShuiBackdrop.js";

export default function ShanShuiBackground() {
  const mountRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!mountRef.current) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const speed = () => (motion.matches ? 0 : 14);
    const backdrop = new ShanShuiBackdrop(mountRef.current, {
      speed: speed(),
    });
    backdrop.start();
    const updateMotion = () => backdrop.setSpeed(speed());
    motion.addEventListener("change", updateMotion);
    return () => {
      motion.removeEventListener("change", updateMotion);
      backdrop.destroy();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="landscape pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div className="landscape-strip" ref={mountRef} />
    </div>
  );
}
