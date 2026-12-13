import React, { useCallback, useEffect, useRef, useState, Suspense, lazy } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUp, Github, Linkedin, Volume2, VolumeX } from "lucide-react";
import HeroBanner from "./components/HeroBanner";
import TerminalIntro from "./components/TerminalIntro";

const CuriosityMap = lazy(() => import("./VisitedPlacesMap"));

// ---------- Utility ----------
const cx = (...cls: (string | boolean | undefined)[]) => cls.filter(Boolean).join(" ");

// ---------- Audio ----------
function useAudioPop(volume = 0.06) {
  const ctxRef = useRef<AudioContext | null>(null);
  const volRef = useRef(volume);
  useEffect(() => { volRef.current = volume; }, [volume]);

  return async () => {
    try {
      if (!ctxRef.current) {
        ctxRef.current = new (window.AudioContext || (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext!)();
      }
      const ctx = ctxRef.current!;
      if (ctx.state === "suspended") await ctx.resume();
      const now = ctx.currentTime;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.0001, volRef.current), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.12);

      const bufferSize = 2048;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(volRef.current * 0.4, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

      osc.connect(gain);
      noise.connect(noiseGain);
      noiseGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now); osc.stop(now + 0.13);
      noise.start(now); noise.stop(now + 0.06);
    } catch { /* noop */ }
  };
}

// ---------- Balloon System ----------
type Balloon = {
  id: number; x: number; size: number; hue: number;
  floatSec: number; sway: number; swayDir: 1 | -1;
};

type Confetti = {
  id: number; x: number; y: number; hue: number;
  angle: number; dist: number;
};

function randomHue(): number {
  if (Math.random() < 0.1) return 45; // amber accent, 10%
  const hues = [150, 160, 170, 190, 200];
  return hues[Math.floor(Math.random() * hues.length)];
}

function randomBalloon(idSeed: number): Balloon {
  const size = 38 + Math.random() * 34;
  return {
    id: idSeed,
    x: Math.random() * 96 + 2,
    size,
    hue: randomHue(),
    floatSec: 14 + ((size - 38) / 34) * 8,
    sway: 20 + Math.random() * 60,
    swayDir: Math.random() > 0.5 ? 1 : -1,
  };
}

function BalloonsLayer({ enabled, muted, onPop }: { enabled: boolean; muted: boolean; onPop: () => void }) {
  const [balloons, setBalloons] = useState<Balloon[]>([]);
  const [confettis, setConfettis] = useState<Confetti[]>([]);
  const pop = useAudioPop(muted ? 0 : 0.06);
  const idRef = useRef(1);
  const confettiIdRef = useRef(1);

  useEffect(() => {
    if (!enabled) { setBalloons([]); return; }
    setBalloons((b) => b.concat(Array.from({ length: 3 }, () => randomBalloon(idRef.current++))));
    const spawn = setInterval(
      () => setBalloons((b) => (b.length > 35 ? b : b.concat(randomBalloon(idRef.current++)))),
      1600
    );
    return () => clearInterval(spawn);
  }, [enabled]);

  return (
    <div className="fixed inset-0 z-40 pointer-events-none overflow-hidden">
      <AnimatePresence>
        {confettis.map((c) => (
          <motion.div
            key={c.id}
            className="absolute pointer-events-none"
            style={{
              left: c.x, top: c.y,
              width: 7, height: 7,
              borderRadius: "1px",
              background: `hsl(${c.hue} 90% 62%)`,
            }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{
              x: Math.cos((c.angle * Math.PI) / 180) * c.dist,
              y: Math.sin((c.angle * Math.PI) / 180) * c.dist + 55,
              opacity: 0, scale: 0.2,
            }}
            transition={{ duration: 0.65, ease: "easeOut" }}
            onAnimationComplete={() => setConfettis((p) => p.filter((x) => x.id !== c.id))}
          />
        ))}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {balloons.map((bl) => {
          const bodyH = bl.size * 1.28;
          const containerH = bodyH + bl.size * 0.95;
          const d = bl.swayDir;
          const h = bl.hue;

          return (
            <motion.button
              key={bl.id}
              className="absolute pointer-events-auto cursor-pointer select-none"
              style={{ left: `${bl.x}vw`, bottom: -containerH }}
              initial={{ y: 0, x: 0, scale: 1, opacity: 0.96 }}
              animate={{
                y: -window.innerHeight - containerH,
                x: [0, bl.sway * d, -bl.sway * d * 0.6, bl.sway * d * 0.4, 0],
                opacity: [0.96, 1, 0.98, 1],
              }}
              exit={{ scale: 0.2, opacity: 0, transition: { duration: 0.3, ease: "easeOut" } }}
              transition={{ duration: bl.floatSec, ease: "linear" }}
              onAnimationComplete={() => setBalloons((b) => b.filter((x) => x.id !== bl.id))}
              whileTap={{ scale: 0.8 }}
              onClick={async (e) => {
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                try { await pop(); } catch { /* noop */ }
                const bx = rect.left + rect.width / 2;
                const by = rect.top + rect.height / 2;
                const count = 9;
                setConfettis((p) => [
                  ...p,
                  ...Array.from({ length: count }, (_, i) => ({
                    id: confettiIdRef.current++,
                    x: bx, y: by,
                    hue: h + Math.random() * 60 - 30,
                    angle: (360 / count) * i + Math.random() * 20 - 10,
                    dist: 40 + Math.random() * 55,
                  })),
                ]);
                onPop();
                setBalloons((p) => p.filter((x) => x.id !== bl.id));
              }}
              aria-label="Pop balloon"
            >
              <div className="relative pointer-events-none" style={{ width: bl.size, height: containerH }}>
                {/* string */}
                <div
                  className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
                  style={{
                    top: bodyH - 1, width: 1.5, height: bl.size * 0.95,
                    color: `hsla(${h},100%,65%,0.6)`,
                    background: `repeating-linear-gradient(180deg, currentColor 0 4px, transparent 4px 8px)`,
                    zIndex: 0,
                  }}
                />
                {/* body */}
                <div
                  className="relative pointer-events-none"
                  style={{
                    zIndex: 2, width: bl.size, height: bodyH,
                    borderRadius: "50% 50% 43% 43% / 62% 62% 38% 38%",
                    background: `hsla(${h}, 100%, 60%, 0.10)`,
                    border: `1.5px solid hsla(${h}, 100%, 65%, 0.9)`,
                    boxShadow: `0 0 14px hsla(${h}, 100%, 60%, 0.45), inset 0 0 18px hsla(${h},100%,60%,0.18)`,
                  }}
                />
                {/* specular highlight */}
                <div
                  className="absolute pointer-events-none"
                  style={{
                    zIndex: 3, top: bodyH * 0.18, left: bl.size * 0.24,
                    width: bl.size * 0.22, height: bl.size * 0.28,
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.18)",
                    filter: "blur(4px)",
                  }}
                />
                {/* knot */}
                <div
                  className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
                  style={{
                    zIndex: 3, top: bodyH - bl.size * 0.015,
                    width: bl.size * 0.14, height: bl.size * 0.14,
                    background: `hsla(${h}, 100%, 65%, 0.9)`,
                    clipPath: "polygon(50% 0%, 0% 100%, 100% 100%)",
                  }}
                />
              </div>
            </motion.button>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

// ---------- Terminal Window Chrome ----------
function TermWindow({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-[0_8px_30px_-18px_rgba(0,0,0,0.6)]">
      <div className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--titlebar)] px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-3 text-xs text-[var(--muted)]">{title}</span>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

function SectionHeading({ num, label }: { num: string; label: string }) {
  return (
    <div className="mb-6">
      <div className="text-xs text-[var(--accent)]">## {num}</div>
      <h2 className="font-display text-3xl font-semibold">{label}</h2>
    </div>
  );
}

// ---------- Skills ----------
function LangLogo({ k }: { k: string }) {
  const size = 36;
  const common = { width: size, height: size, viewBox: "0 0 48 48", role: "img", "aria-hidden": true };
  const basePath = import.meta.env.BASE_URL;
  switch (k) {
    case "python": return <svg {...common}><image href={`${basePath}python-original.svg`} width={size} height={size} /></svg>;
    case "javascript": return <svg {...common}><rect x="4" y="4" width="40" height="40" rx="6" fill="#F7DF1E" /><text x="11" y="33" fontFamily="ui-sans-serif, system-ui" fontWeight="800" fontSize="20" fill="#111">JS</text></svg>;
    case "java": return <svg {...common}><path d="M18 34h12c0 4-12 4-12 0Z" fill="#0B84F3"/><path d="M24 12c4 4-4 5 0 9c3 3-3 4 0 6" fill="none" stroke="#EA2D2E" strokeWidth="2" strokeLinecap="round"/></svg>;
    case "go": return <svg {...common}><image href={`${basePath}go-original.svg`} width={size} height={size} /></svg>;
    case "rust": return <svg {...common}><image href={`${basePath}rust-original.svg`} width={size} height={size} /></svg>;
    case "cpp": return <svg {...common}><image href={`${basePath}cpp.svg`} width={size} height={size} /></svg>;
    case "c": return <svg {...common}><image href={`${basePath}c-original.svg`} width={size} height={size} /></svg>;
    case "git": return <svg {...common}><image href={`${basePath}github-original.svg`} width={size} height={size} /></svg>;
    case "scala": return <svg {...common}><rect x="16" y="10" width="16" height="6" rx="2" fill="#DC322F" /><rect x="16" y="20" width="16" height="6" rx="2" fill="#DC322F" /><rect x="16" y="30" width="16" height="6" rx="2" fill="#DC322F" /></svg>;
    case "spark": return <svg {...common}><path d="M24 8l3 7l7 3l-7 3l-3 7l-3-7l-7-3l7-3z" fill="#F77700" /></svg>;
    case "sql": return <svg {...common}><ellipse cx="24" cy="12" rx="14" ry="6" fill="#1E88E5" /><rect x="10" y="12" width="28" height="18" fill="#1976D2" /><ellipse cx="24" cy="30" rx="14" ry="6" fill="#0D47A1" /></svg>;
    case "jupyter": return <svg {...common}><circle cx="24" cy="24" r="8" fill="#f5f5f5" /><path d="M10 18a16 8 0 0 1 28 0" fill="none" stroke="#FF7F2A" strokeWidth="3"/><path d="M10 30a16 8 0 0 0 28 0" fill="none" stroke="#FF7F2A" strokeWidth="3"/></svg>;
    default: return null;
  }
}

interface Skill { key: string; name: string; years: number | null; market: number; }

function SkillBadge({ skill }: { skill: Skill }) {
  return (
    <motion.div
      className="flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 transition-all duration-200 hover:border-[var(--accent)] hover:shadow-[0_0_16px_-8px_var(--accent)]"
      whileHover={{ scale: 1.02, y: -2 }}
      whileTap={{ scale: 0.98 }}
      layout
    >
      <LangLogo k={skill.key} />
      <div className="leading-tight">
        <div className="text-sm font-medium text-[var(--text)]">{skill.name}</div>
        <div className="text-xs text-[var(--muted)]">
          {skill.years ? `--uptime=${skill.years}y` : "--uptime=new"}
        </div>
      </div>
    </motion.div>
  );
}

function LanguagesGrid() {
  const skills: Skill[] = [
    { key: "python",     name: "Python",     years: 2,    market: 95 },
    { key: "javascript", name: "JavaScript", years: 1,    market: 94 },
    { key: "java",       name: "Java",       years: 1,    market: 92 },
    { key: "sql",        name: "SQL",        years: 2,    market: 90 },
    { key: "go",         name: "Go",         years: 1,    market: 88 },
    { key: "rust",       name: "Rust",       years: 1,    market: 86 },
    { key: "cpp",        name: "C++",        years: 5,    market: 85 },
    { key: "c",          name: "C",          years: 2,    market: 80 },
    { key: "scala",      name: "Scala",      years: 2,    market: 78 },
    { key: "spark",      name: "Spark",      years: 2,    market: 76 },
    { key: "jupyter",    name: "Jupyter",    years: 2,    market: 70 },
    { key: "git",        name: "Git",        years: 5,    market: 68 },
  ];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {skills.map((s) => <SkillBadge key={s.key} skill={s} />)}
    </div>
  );
}

// ---------- Awards data ----------
const MAIN_AWARDS = [
  { rank: "#1", event: "ICPC World Finals (Egypt)",              year: "2024", result: "Successful participation" },
  { rank: "#2", event: "NASA International Space Apps",          year: "2023", result: "Global Winner (Top 10)" },
  { rank: "#3", event: "ICPC Brazil Regional",                   year: "2023", result: "Gold (3rd of 60)" },
  { rank: "#4", event: "ICPC Brazil Subregional",                year: "2023", result: "1st of 556 teams" },
  { rank: "#5", event: "ICPC World Finals (Bangladesh)",          year: "2022", result: "Successful participation" },
  { rank: "#6", event: "ICPC Brazil Regional",                   year: "2021", result: "Gold (2nd of 64)" },
  { rank: "#7", event: "ICPC Brazil Subregional",                year: "2021", result: "1st of 764 teams" },
  { rank: "#8", event: "Brazilian Olympiad in Informatics (OBI)", year: "2020", result: "1st of 1512" },
];

const EXTRA_AWARDS = [
  { rank: "#9",  event: "Elon Lages Lima Math Olympiad",          year: "2021", result: "Silver" },
  { rank: "#10", event: "Math National Olympiad (OBM)",           year: "2021", result: "Honorable mention" },
  { rank: "#11", event: "Brazilian Olympiad in Informatics (OBI)", year: "2019", result: "Gold (3rd of 6471)" },
  { rank: "#12", event: "Physics National Olympiad (OBF)",        year: "2019", result: "Bronze" },
  { rank: "#13", event: "Chemistry National Olympiad (OBQ)",      year: "2019", result: "Bronze" },
];

function AwardRow({ rank, event, year, result }: { rank: string; event: string; year: string; result: string }) {
  const highlight = /^(Global Winner|Gold|1st|Silver|Bronze)/.test(result);
  return (
    <tr className="border-b border-[var(--border)] hover:bg-[var(--surface-2)] transition-colors">
      <td className="py-2.5 pr-4 text-[var(--muted)]">{rank}</td>
      <td className="py-2.5 pr-4 text-[var(--text)]">{event}</td>
      <td className="py-2.5 pr-4 text-[var(--muted)]">{year}</td>
      <td className={cx("py-2.5", highlight ? "text-[var(--accent)] font-medium" : "text-[var(--text)]")}>
        {result}
      </td>
    </tr>
  );
}

function AwardCard({ event, year, result }: { event: string; year: string; result: string }) {
  const highlight = /^(Global Winner|Gold|1st|Silver|Bronze)/.test(result);
  return (
    <div className="border border-[var(--border)] rounded p-3 bg-[var(--surface-2)]">
      <div className="text-[var(--text)] text-sm font-medium">{event}</div>
      <div className="flex justify-between mt-1">
        <span className="text-xs text-[var(--muted)]">{year}</span>
        <span className={cx("text-xs", highlight ? "text-[var(--accent)] font-medium" : "text-[var(--text)]")}>{result}</span>
      </div>
    </div>
  );
}

function AwardsSection() {
  const [expanded, setExpanded] = useState(false);

  return (
    <section id="awards" className="scroll-mt-24">
      <SectionHeading num="02" label="Awards" />
      <Reveal>
        <TermWindow title="~/awards/leaderboard.tsv">
          {/* desktop table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-left text-xs text-[var(--muted)] border-b border-[var(--border)]">
                  <th className="pb-2 pr-4 font-medium">RANK</th>
                  <th className="pb-2 pr-4 font-medium">EVENT</th>
                  <th className="pb-2 pr-4 font-medium">YEAR</th>
                  <th className="pb-2 font-medium">RESULT</th>
                </tr>
              </thead>
              <tbody>
                {MAIN_AWARDS.map((r) => <AwardRow key={r.rank} {...r} />)}
                <AnimatePresence>
                  {expanded && EXTRA_AWARDS.map((r) => (
                    <motion.tr
                      key={r.rank}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="border-b border-[var(--border)] hover:bg-[var(--surface-2)] transition-colors"
                    >
                      <td className="py-2.5 pr-4 text-[var(--muted)]">{r.rank}</td>
                      <td className="py-2.5 pr-4 text-[var(--text)]">{r.event}</td>
                      <td className="py-2.5 pr-4 text-[var(--muted)]">{r.year}</td>
                      <td className={cx("py-2.5", /^(Global Winner|Gold|1st|Silver|Bronze)/.test(r.result) ? "text-[var(--accent)] font-medium" : "text-[var(--text)]")}>
                        {r.result}
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
          {/* mobile stacked */}
          <div className="sm:hidden space-y-3">
            {MAIN_AWARDS.map((r) => <AwardCard key={r.rank} {...r} />)}
            <AnimatePresence>
              {expanded && EXTRA_AWARDS.map((r) => (
                <motion.div
                  key={r.rank}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <AwardCard {...r} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          {/* expand toggle */}
          <button
            onClick={() => setExpanded((v) => !v)}
            className="mt-4 text-xs text-[var(--muted)] hover:text-[var(--accent)] transition-colors flex items-center gap-1"
          >
            <span>{expanded ? "▲" : "▼"}</span>
            <span>{expanded ? "// hide other olympiads" : `// +${EXTRA_AWARDS.length} more (OBI 2019, physics, chemistry…)`}</span>
          </button>
        </TermWindow>
      </Reveal>
    </section>
  );
}

// ---------- Section reveal wrapper ----------
function Reveal({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5 }}
    >
      {children}
    </motion.div>
  );
}

// ---------- Main Component ----------
export default function Portfolio() {
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "light");
  const dark = theme === "dark";

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.setAttribute("data-theme", dark ? "dark" : "light");
    localStorage.setItem("theme", theme);
  }, [theme, dark]);

  const [balloonsOn, setBalloonsOn] = useState(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    return true;
  });
  const [muted, setMuted] = useState(false);
  const [popCount, setPopCount] = useState(0);
  const handlePop = useCallback(() => setPopCount((n) => n + 1), []);

  const [activeSection, setActiveSection] = useState("");
  useEffect(() => {
    const sections = ["experience", "awards", "projects", "skills", "education", "curiosity"];
    const observers = sections.map((id) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const ob = new IntersectionObserver(
        ([entry]) => { if (entry.isIntersecting) setActiveSection(id); },
        { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
      );
      ob.observe(el);
      return ob;
    });
    return () => observers.forEach((ob) => ob?.disconnect());
  }, []);

  const [showScrollTop, setShowScrollTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const nav = [
    { href: "#experience", label: "experience" },
    { href: "#awards",     label: "awards"     },
    { href: "#projects",   label: "projects"   },
    { href: "#skills",     label: "skills"     },
    { href: "#education",  label: "education"  },
  ];

  const pillCls = "rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-all duration-200";

  return (
    <div className="relative min-h-screen">
      {/* CRT overlay */}
      <div className="crt-overlay" aria-hidden />

      {/* Balloons */}
      {balloonsOn && <BalloonsLayer enabled={balloonsOn} muted={muted} onPop={handlePop} />}

      {/* Scroll-to-top FAB */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.2 }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="Scroll to top"
            className="fixed bottom-6 right-6 z-30 flex items-center justify-center w-10 h-10 rounded-lg bg-[var(--surface)] border border-[var(--border)] shadow-md hover:border-[var(--accent)] transition-all duration-200"
          >
            <ArrowUp size={16} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="sticky top-0 z-20 bg-[var(--bg)]/80 backdrop-blur border-b border-[var(--border)]">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
          <a href="#top" className="text-[var(--accent)] font-medium text-sm">~/naim</a>
          <nav className="hidden md:flex items-center gap-6">
            {nav.map((n) => {
              const isActive = activeSection === n.href.slice(1);
              return (
                <a
                  key={n.href}
                  href={n.href}
                  className={cx(
                    "text-sm transition-all duration-150",
                    isActive
                      ? "text-[var(--accent)]"
                      : "text-[var(--muted)] hover:text-[var(--text)]"
                  )}
                >
                  {isActive ? `> ${n.label}` : n.label}
                </a>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            <button
              aria-label="Toggle balloons"
              onClick={() => setBalloonsOn((v) => !v)}
              className={pillCls}
            >
              {balloonsOn ? `balloons --pop-count=${popCount}` : "balloons=off"}
            </button>
            <button
              aria-label={muted ? "Unmute pops" : "Mute pops"}
              onClick={() => setMuted((m) => !m)}
              className={cx(pillCls, "inline-flex items-center gap-1")}
            >
              {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
              <span className="hidden lg:inline">{muted ? "sound=off" : "sound=on"}</span>
            </button>
            <button
              aria-label="Toggle theme"
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              className={cx(pillCls)}
            >
              {dark ? "theme=light" : "theme=dark"}
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main id="top" className="relative z-10">
        <HeroBanner>
          <TerminalIntro />
          <h1 className="font-display mt-8 text-5xl md:text-7xl font-bold text-[var(--text)]">
            Naim Shaikhzadeh<span className="text-[var(--accent)]">_</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base text-[var(--muted)]">
            I build backend systems that catch fraud before it costs money, and I've spent a
            decade racing the clock in algorithm contests. Currently shipping Go services at
            Coinbase.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 text-sm">
            <a
              href="https://github.com/NaimSS"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 hover:border-[var(--accent)] hover:text-[var(--accent)] hover:shadow-[0_0_18px_-6px_var(--accent)] transition-all duration-200"
            >
              <Github size={14} /> GitHub
            </a>
            <a
              href="https://www.linkedin.com/in/naimsantos"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 hover:border-[var(--accent-2)] hover:text-[var(--accent-2)] hover:shadow-[0_0_18px_-6px_var(--accent-2)] transition-all duration-200"
            >
              <Linkedin size={14} /> LinkedIn
            </a>
          </div>
          <div className="mt-6 text-xs text-[var(--muted)]">
            // tip: pop the balloons. yes, there's sound.
          </div>
        </HeroBanner>

        <div className="mx-auto max-w-5xl px-5 py-16 space-y-20">

          {/* 01 Experience */}
          <section id="experience" className="scroll-mt-24">
            <SectionHeading num="01" label="Experience" />
            <Reveal>
              <TermWindow title="~/work/experience.log">
                <div className="relative pl-6 border-l border-[var(--border)] space-y-8">

                  {/* Coinbase */}
                  <div className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-semibold text-[var(--text)]">Coinbase</span>
                      <span className="text-xs text-[var(--accent)] border border-[var(--accent)] px-1.5 py-0.5 rounded">● active</span>
                      <span className="terminal-caret" />
                    </div>
                    <div className="text-xs text-[var(--muted)] mb-2">[2025-04 → now] · Backend Software Engineer · Remote</div>
                    <ul className="list-disc pl-5 text-sm space-y-1 text-[var(--text)]">
                      <li>Backend Software Engineer (Go): design, build, and operate services that detect and prevent fraud at scale.</li>
                    </ul>
                  </div>

                  {/* Griaule */}
                  <div className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-[var(--border)]" />
                    <div className="font-semibold text-[var(--text)] mb-1">Griaule</div>
                    <div className="text-xs text-[var(--muted)] mb-2">[2024-08 → 2025-04] · Software Engineer</div>
                    <ul className="list-disc pl-5 text-sm space-y-1 text-[var(--text)]">
                      <li>Research + backend work at Brazil's largest biometric provider (fingerprint and face).</li>
                      <li>Built reproducible workflows to train and evaluate AI models for fingerprint alignment/feature extraction and face liveness detection.</li>
                      <li>Integrated high-performance C++ biometric libraries into backend services and user applications via WebAssembly (WASM).</li>
                    </ul>
                  </div>

                  {/* Huawei */}
                  <div className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-[var(--border)]" />
                    <div className="font-semibold text-[var(--text)] mb-1">Huawei — Dresden Research Center</div>
                    <div className="text-xs text-[var(--muted)] mb-2">[2024-01 → 2024-07] · Research Intern · Dresden, Germany</div>
                    <ul className="list-disc pl-5 text-sm space-y-1 text-[var(--text)]">
                      <li>Worked on tools for debugging concurrent algorithms via thread-interleaving simulation.</li>
                      <li>Re-implemented a state-of-the-art stateless model checking algorithm on a new scheduling paradigm.</li>
                      <li>Optimized the engine to skip uninformative paths, achieving <span className="font-medium">3–10×</span> faster verification in most scenarios (Rust & C).</li>
                    </ul>
                  </div>

                  {/* Incognia */}
                  <div className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-[var(--border)]" />
                    <div className="font-semibold text-[var(--text)] mb-1">Incognia</div>
                    <div className="text-xs text-[var(--muted)] mb-2">[2022-04 → 2023-07] · Software Engineer Intern / Junior · Remote</div>
                    <ul className="list-disc pl-5 text-sm space-y-1 text-[var(--text)]">
                      <li>Built big data pipelines for fraud prevention (Spark & Scala).</li>
                      <li>Enabled richer feature extraction and analyzed impact using Jupyter, Spark SQL.</li>
                      <li>Refactored a fragile workflow, eliminating weekly crashes and improving reliability.</li>
                    </ul>
                  </div>

                  {/* UNICAMP */}
                  <div className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-[var(--border)]" />
                    <div className="font-semibold text-[var(--text)] mb-1">UNICAMP — Competitive Programming Teacher</div>
                    <div className="text-xs text-[var(--muted)] mb-2">[2021-05 → 2026-12] · May 2021, May 2022, Dec 2022, Dec 2023, Dec 2025, Dec 2026</div>
                    <ul className="list-disc pl-5 text-sm space-y-1 text-[var(--text)]">
                      <li>Taught algorithms & data structures in training camps.</li>
                      <li>Co-authored IOI selection tests (statements, test data, official & invalid solutions).</li>
                      <li>Supported students who went on to win 1 🥇, 7 🥈 & 8 🥉 at IOI.</li>
                    </ul>
                  </div>

                </div>
              </TermWindow>
            </Reveal>
          </section>

          {/* 02 Awards */}
          <AwardsSection />

          {/* 03 Projects */}
          <section id="projects" className="scroll-mt-24">
            <SectionHeading num="03" label="Projects" />
            <Reveal>
              <TermWindow title="~/projects/">
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4">
                    <div className="text-sm text-[var(--accent)] mb-3">$ ./maratonic</div>
                    <div className="font-semibold text-[var(--text)] mb-1">MaratonIC</div>
                    <div className="text-xs text-[var(--muted)] mb-3">Mar 2020 – Present</div>
                    <ul className="list-disc pl-5 text-sm space-y-1 text-[var(--text)]">
                      <li>University group focused on Algorithms & Data Structures.</li>
                      <li>Taught C++ and competitive programming; organized major university contests.</li>
                      <li>As competitor: two gold medals 🥇; invited to ICPC World Finals (2022, 2024).</li>
                      <li>As coach: led teams to gold (🥇 ×3) and bronze (🥉 ×3), and 2× to ICPC World Finals.</li>
                    </ul>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4">
                    <div className="text-sm text-[var(--accent)] mb-3">$ ./greetings-from-earth</div>
                    <div className="font-semibold text-[var(--text)] mb-1">NASA Space Apps — "Greetings from Earth"</div>
                    <div className="text-xs text-[var(--muted)] mb-3">Oct 2023</div>
                    <ul className="list-disc pl-5 text-sm space-y-1 text-[var(--text)]">
                      <li>Interactive React website teaching the importance of oceans.</li>
                      <li>Team project published via GitHub Pages.</li>
                      <li>Recognized as <span className="text-[var(--warn)] font-medium">Global Winners</span> (Top 10).</li>
                    </ul>
                    <div className="mt-4">
                      <a
                        href="https://www.spaceappschallenge.org/2023/find-a-team/greetings-from-earth1/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[var(--accent-2)] underline hover:opacity-80"
                      >
                        project page ↗
                      </a>
                    </div>
                  </div>
                </div>
              </TermWindow>
            </Reveal>
          </section>

          {/* 04 Skills */}
          <section id="skills" className="scroll-mt-24">
            <SectionHeading num="04" label="Skills" />
            <Reveal>
              <TermWindow title="~/skills/stack.json">
                <LanguagesGrid />
                <div className="mt-6 border-t border-[var(--border)] pt-5">
                  <div className="text-xs text-[var(--muted)] mb-3">// other</div>
                  <div className="flex flex-wrap gap-2">
                    {["risk/fraud", "concurrency", "big data", "distributed systems"].map((tag) => (
                      <span key={tag} className="rounded bg-[var(--surface-2)] px-2 py-1 text-xs text-[var(--accent-2)] border border-[var(--border)]">
                        `{tag}`
                      </span>
                    ))}
                  </div>
                </div>
              </TermWindow>
            </Reveal>
          </section>

          {/* 05 Education */}
          <section id="education" className="scroll-mt-24">
            <SectionHeading num="05" label="Education" />
            <Reveal>
              <TermWindow title="~/education/unicamp.md">
                <div>
                  <div className="font-semibold text-[var(--text)]">Universidade Estadual de Campinas (UNICAMP)</div>
                  <div className="text-sm text-[var(--muted)] mt-1">
                    B.Sc. Computer Engineering · Graduation: 2025 ·{" "}
                    <span className="text-[var(--accent)]">gpa=9.6/10</span>
                  </div>
                </div>
              </TermWindow>
            </Reveal>
          </section>

          {/* 06 Map */}
          <section id="curiosity" className="scroll-mt-24">
            <SectionHeading num="06" label="Curiosity" />
            <p className="mb-6 text-sm text-[var(--muted)]">
              Cities I&apos;ve traveled to for competitive programming contests.
            </p>
            <Reveal>
              <Suspense
                fallback={
                  <div className="h-[520px] rounded-lg border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
                }
              >
                <CuriosityMap theme={dark ? "dark" : "light"} />
              </Suspense>
            </Reveal>
          </section>

        </div>

        {/* Footer */}
        <footer className="border-t border-[var(--border)] py-10 px-5">
          <div className="mx-auto max-w-5xl flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--muted)]">
            <div>// © 2026 Naim Shaikhzadeh — vibe coded, then refactored</div>
            <div className="flex items-center gap-4">
              <a
                className="inline-flex items-center gap-1 hover:text-[var(--text)] transition-colors"
                href="https://github.com/NaimSS"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Github size={14} /> GitHub
              </a>
              <a
                className="inline-flex items-center gap-1 hover:text-[var(--text)] transition-colors"
                href="https://www.linkedin.com/in/naimsantos"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Linkedin size={14} /> LinkedIn
              </a>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
