import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import type { SchoolStatus } from "@/lib/types";

export function Field({
  label, hint, optional, children, className,
}: { label: string; hint?: string; optional?: boolean; children: ReactNode; className?: string }) {
  return (
    <label className={clsx("flex flex-col gap-1.5", className)}>
      <span className="field-label">
        {label} {optional && <span className="font-normal text-on-surface-variant">(optional)</span>}
      </span>
      {children}
      {hint && <span className="font-mono text-label-sm text-on-surface-variant">{hint}</span>}
    </label>
  );
}

const BADGE: Record<SchoolStatus, string> = {
  approved: "bg-success text-on-success border-success",
  pending: "bg-warning text-on-warning border-warning",
  rejected: "bg-error text-on-error border-error",
};
const DOT: Record<SchoolStatus, string> = { approved: "bg-on-success", pending: "bg-on-warning", rejected: "bg-on-error" };

export function StatusBadge({ status, className }: { status: SchoolStatus; className?: string }) {
  return (
    <span role="status" className={clsx("inline-flex items-center gap-1.5 self-start rounded-sm border px-2.5 py-1", BADGE[status], className)}>
      <span className={clsx("h-1.5 w-1.5 rounded-sm", DOT[status])} aria-hidden />
      <span className="font-mono text-label-sm uppercase">{status}</span>
    </span>
  );
}

export function PageHeader({ eyebrow, title, actions }: { eyebrow?: ReactNode; title: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-col justify-between gap-4 border-b border-outline-subtle pb-6 sm:flex-row sm:items-end">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="font-headline text-headline-lg text-on-surface">{title}</h1>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}

export function Panel({ title, aside, children, className }: { title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("card flex flex-col overflow-hidden", className)}>
      <div className="panel-head">
        <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Stat({ label, value, foot, tinted }: { label: string; value: ReactNode; foot?: ReactNode; tinted?: boolean }) {
  return (
    <article className={clsx("flex flex-col gap-2 rounded border border-outline-subtle p-6", tinted ? "bg-surface-container" : "bg-surface")}>
      <span className="eyebrow">{label}</span>
      <p className="font-headline text-display-lg-mobile tabular-nums text-on-surface md:text-display-lg">{value}</p>
      {foot && <span className="font-mono text-label-sm text-on-surface-variant">{foot}</span>}
    </article>
  );
}

export function Dl({ items, cols = 3 }: { items: [string, ReactNode][]; cols?: 2 | 3 | 4 }) {
  const grid = { 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "md:grid-cols-4" }[cols];
  return (
    <dl className={clsx("grid grid-cols-1 gap-4", grid)}>
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="eyebrow">{k}</dt>
          <dd className="mt-0.5 font-body text-body-md text-on-surface">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Empty state, framed as a square on the board ("Square e2 · Opening move"). */
export function EmptyState({ square, kicker, title, children, action }: {
  square: string; kicker: string; title: string; children?: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="card board-grid-faint flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="eyebrow">Square {square} · {kicker}</span>
      <p className="font-headline text-headline-md text-on-surface">{title}</p>
      {children && <p className="max-w-md font-body text-body-md text-on-surface-variant">{children}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function SkeletonCards({ n = 3 }: { n?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="card flex flex-col gap-3 p-6">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton h-10 w-16 bg-surface-container-high" />
          <div className="skeleton h-3 w-36" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex gap-8 border-b border-outline-subtle bg-surface-container px-4 py-3">
        <div className="skeleton h-3 w-20 bg-surface-container-high" />
        <div className="skeleton h-3 w-28 bg-surface-container-high" />
        <div className="skeleton h-3 w-16 bg-surface-container-high" />
      </div>
      <div className="divide-y divide-outline-subtle">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className={clsx("flex items-center gap-6 px-4 py-4", i % 2 && "bg-surface-container/50")}>
            <div className="skeleton h-9 w-9 shrink-0" />
            <div className="skeleton h-4 w-44" />
            <div className="skeleton ml-auto h-4 w-28" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2 border-b border-outline-subtle pb-6">
        <div className="skeleton h-3 w-32" />
        <div className="skeleton h-8 w-64 bg-surface-container-high" />
      </div>
      <SkeletonCards />
      <SkeletonTable />
    </div>
  );
}

/** Centered dialog. Closes on Esc, the X, or a click on the backdrop. */
export function Modal({ title, eyebrow, onClose, children, wide }: {
  title: ReactNode; eyebrow?: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-surface/70 p-4" role="dialog" aria-modal onClick={onClose}>
      <div className={clsx("card flex max-h-[85vh] w-full flex-col", wide ? "max-w-2xl" : "max-w-md")} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 border-b border-outline-subtle p-5">
          <div className="min-w-0">
            {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
            <h2 className="font-headline text-headline-md">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-on-surface-variant hover:text-on-surface" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
