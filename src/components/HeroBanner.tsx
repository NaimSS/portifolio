import React, { useEffect, useRef, useState, useCallback } from "react";

type Ripple = { id: number; x: number; y: number };

export default function HeroBanner({ children }: { children: React.ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);
  const blobRef = useRef<HTMLDivElement>(null);
  const target = useRef({ x: 0.35, y: 0.4 });
  const current = useRef({ x: 0.35, y: 0.4 });
  const hovering = useRef(false);
  const raf = useRef(0);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const rippleId = useRef(1);

  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (reduced) return;
    const tick = () => {
      const k = hovering.current ? 0.085 : 0.02;
      current.current.x += (target.current.x - current.current.x) * k;
      current.current.y += (target.current.y - current.current.y) * k;
      const el = sectionRef.current;
      if (el) {
        el.style.setProperty("--blob-x", `${(current.current.x * 100).toFixed(2)}%`);
        el.style.setProperty("--blob-y", `${(current.current.y * 100).toFixed(2)}%`);
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [reduced]);

  const onMove = useCallback((e: React.PointerEvent) => {
    const r = sectionRef.current!.getBoundingClientRect();
    target.current = {
      x: (e.clientX - r.left) / r.width,
      y: (e.clientY - r.top) / r.height,
    };
  }, []);

  const onEnter = useCallback(() => {
    hovering.current = true;
    blobRef.current?.classList.add("blob-pulsing");
  }, []);

  const onLeave = useCallback(() => {
    hovering.current = false;
    blobRef.current?.classList.remove("blob-pulsing");
    target.current = { x: 0.35, y: 0.4 };
  }, []);

  const onClick = useCallback(
    (e: React.PointerEvent) => {
      if (reduced) return;
      const r = sectionRef.current!.getBoundingClientRect();
      const id = rippleId.current++;
      setRipples((rs) => [
        ...rs.slice(-4),
        { id, x: e.clientX - r.left, y: e.clientY - r.top },
      ]);
      setTimeout(() => setRipples((rs) => rs.filter((rp) => rp.id !== id)), 900);
    },
    [reduced]
  );

  return (
    <section
      ref={sectionRef}
      onPointerMove={onMove}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onPointerDown={onClick}
      className="relative overflow-hidden border-b border-[var(--border)]"
      style={{
        minHeight: "78vh",
        ["--blob-x" as string]: "35%",
        ["--blob-y" as string]: "40%",
      }}
    >
      {/* blob */}
      <div
        className="absolute pointer-events-none"
        style={{
          left: "var(--blob-x)",
          top: "var(--blob-y)",
          transform: "translate(-50%, -50%)",
          width: "min(70vw, 820px)",
          height: "min(70vw, 820px)",
        }}
        aria-hidden
      >
        <div ref={blobRef} className="hero-blob h-full w-full" />
      </div>

      {/* click ripples */}
      {ripples.map((rp) => (
        <span
          key={rp.id}
          className="hero-ripple"
          style={{ left: rp.x, top: rp.y }}
          aria-hidden
        />
      ))}

      {/* foreground */}
      <div className="relative z-10 mx-auto flex h-full min-h-[78vh] max-w-5xl flex-col justify-center px-5 py-20">
        {children}
      </div>
    </section>
  );
}
