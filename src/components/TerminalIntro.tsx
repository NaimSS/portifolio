import { useEffect, useState } from "react";

const LINES: { prompt: string; out: string[] }[] = [
  {
    prompt: "whoami",
    out: ["naim — backend engineer @ Coinbase. ICPC World Finalist ×2."],
  },
  {
    prompt: "cat interests.txt",
    out: ["fraud systems · concurrency · algorithms that hold up under load"],
  },
  { prompt: "./portfolio --start", out: [] },
];

const TYPE_MS = 34;
const LINE_PAUSE_MS = 420;

export default function TerminalIntro({ onDone }: { onDone?: () => void }) {
  const [li, setLi] = useState(0);
  const [ci, setCi] = useState(0);
  const [done, setDone] = useState(false);

  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (reduced) {
      setLi(LINES.length);
      setDone(true);
      onDone?.();
      return;
    }
    if (li >= LINES.length) {
      setDone(true);
      onDone?.();
      return;
    }
    const line = LINES[li].prompt;
    if (ci < line.length) {
      const t = setTimeout(() => setCi(ci + 1), TYPE_MS);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setLi(li + 1);
      setCi(0);
    }, LINE_PAUSE_MS);
    return () => clearTimeout(t);
  }, [li, ci, reduced, onDone]);

  return (
    <div className="text-sm leading-7 text-[var(--muted)]" aria-label="intro">
      {LINES.slice(0, Math.min(li + 1, LINES.length)).map((l, i) => {
        const typedAll = i < li;
        const text = typedAll ? l.prompt : l.prompt.slice(0, ci);
        return (
          <div key={i}>
            <div>
              <span className="text-[var(--accent)]">naim@portfolio</span>
              <span>:~$ </span>
              <span className="text-[var(--text)]">{text}</span>
              {!typedAll && !done && <span className="terminal-caret" />}
            </div>
            {typedAll && l.out.map((o, j) => <div key={j}>{o}</div>)}
          </div>
        );
      })}
      {done && (
        <div>
          <span className="text-[var(--accent)]">naim@portfolio</span>
          <span>:~$ </span>
          <span className="terminal-caret" />
        </div>
      )}
    </div>
  );
}
