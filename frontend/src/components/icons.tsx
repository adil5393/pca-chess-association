/** Line-drawn chess pieces from the Stitch export. */
type P = { className?: string; size?: number };
const base = (size = 20) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true,
});

export const KingIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}><path d="M12 3v3M10.5 4.5h3M9 9h6l-1 4 2 4H8l2-4-1-4zM6 20h12" /></svg>
);
export const KnightIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}><path d="M19 20H5v-2l2-2V9l3-4 4 2 2-2 1 4-2 2 2 5 2 2v2z" /></svg>
);
export const PawnIcon = ({ className, size }: P) => (
  <svg {...base(size)} className={className}><circle cx="12" cy="7" r="3" /><path d="M9 13h6l-1 4H10l-1-4zM7 20h10" /></svg>
);
/** The knight's L used to connect registration steps. */
export const KnightMove = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
    <path d="M2 18h10V6h10" />
  </svg>
);

export function Logo({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  return (
    <span className={`${box} flex shrink-0 items-center justify-center rounded-sm border border-outline bg-primary text-on-primary`} aria-hidden>
      <KingIcon />
    </span>
  );
}
