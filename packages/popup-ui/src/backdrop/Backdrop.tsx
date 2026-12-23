import React from "react";
import { INTERESTELAR } from "./interestelar";
import { startWall, type Wall } from "./wall";

/** El fondo del popup. `farming` lo pone en marcha; en pausa casi se para.
 * Vive lo que vive el popup: a 24 fps, y con «reducir movimiento» es un solo fotograma. */
export function Backdrop({ farming }: { farming: boolean }): React.ReactElement {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const wall = React.useRef<Wall | null>(null);
  const mood = React.useRef(farming ? 1 : 0);

  React.useEffect(() => {
    mood.current = farming ? 1 : 0;
    wall.current?.kick();
  }, [farming]);

  React.useEffect(() => {
    const running = startWall(canvas.current!, INTERESTELAR, {
      fps: 24,
      scale: 0.8,
      colors: { acc: "#6d3fe0", tint: "#dc3f7e" },
      mood: () => mood.current,
      scroller: () => document.getElementById("popup-platform-panel"),
    });
    wall.current = running;
    return () => {
      running.stop();
      wall.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 h-full w-full data-[fallback]:bg-[#7d1b52]"
    />
  );
}
