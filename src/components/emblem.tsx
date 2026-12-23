import type { Theme } from "@/lib/themes";

/** Original geometric emblems, one per hero theme. */
export function Emblem({ theme, size = 40 }: { theme: Theme; size?: number }) {
  const hex = (r: number) => Array.from({ length: 6 }, (_, i) => `${50 + r * Math.cos((i * Math.PI) / 3)},${(50 + r * Math.sin((i * Math.PI) / 3)).toFixed(2)}`).join(" ");
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} data-theme={theme} fill="none" stroke="var(--a)" strokeWidth="3" aria-hidden className="shrink-0">
      {theme === "iron" && (<>
        <circle cx="50" cy="50" r="46" strokeDasharray="20 8" className="spin" />
        <circle cx="50" cy="50" r="34" stroke="var(--b)" strokeWidth="7" strokeDasharray="12 6" className="spin-r" />
        <polygon points={hex(20)} stroke="#9be8ff" />
        <circle cx="50" cy="50" r="10" fill="#c8f4ff" stroke="none" className="pulse" />
      </>)}
      {theme === "thor" && (<g className="flash">
        <circle cx="50" cy="50" r="45" stroke="var(--c)" />
        <circle cx="50" cy="50" r="37" stroke="var(--b)" strokeDasharray="2 7" strokeWidth="6" className="spin" />
        <path d="M58 12 30 55h17l-6 33 30-47H53z" fill="var(--b)" stroke="var(--a)" />
      </g>)}
      {theme === "cap" && (<>
        <polygon points={hex(46)} stroke="var(--c)" strokeWidth="6" />
        <path d="M26 38l24-14 24 14M26 54l24-14 24 14" stroke="var(--b)" strokeWidth="7" />
        <path d="M26 70l24-14 24 14" stroke="var(--a)" strokeWidth="7" className="pulse" />
      </>)}
      {theme === "spider" && (<g className="swing">
        {[46, 33, 20, 9].map((r) => <polygon key={r} points={hex(r)} stroke={r % 2 ? "var(--b)" : "var(--a)"} />)}
        {hex(46).split(" ").map((p) => <path key={p} d={`M50 50L${p}`} stroke="var(--a)" strokeWidth="2" />)}
      </g>)}
      {theme === "verse" && (<>
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={12 + i * 8} y={12 + i * 8} width={76 - i * 16} height={76 - i * 16} stroke={i % 2 ? "var(--b)" : "var(--a)"} className={i % 2 ? "spin" : "spin-r"} />)}
      </>)}
    </svg>
  );
}
