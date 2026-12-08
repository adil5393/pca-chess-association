import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { StatusBadge } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { School } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";

/** Shown right after a school submits its registration (screen 3). */
export default function Registered() {
  const { me } = useAuth();
  const meta = useMeta();
  const [school, setSchool] = useState<School | null>(null);
  useEffect(() => {
    if (me?.role === "school") api.get<School>("/school/profile").then((r) => setSchool(r.data));
  }, [me]);

  if (!me || me.role !== "school") return <Navigate to="/login" replace />;
  if (!school) return null;
  const cats = meta?.categories ?? [];

  return (
    <article className="mx-auto flex w-full max-w-xl flex-col gap-6 rounded border border-outline-subtle bg-surface p-8 md:p-10">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-subtle pb-4">
        <span className="eyebrow">Application ref: {school.app_ref}</span>
        <StatusBadge status={school.status} />
      </div>
      <div className="flex flex-col gap-3">
        <h1 className="text-balance font-headline text-headline-lg">Application received by the association</h1>
        <p className="text-pretty font-body text-body-md text-on-surface-variant">
          Thank you. Your registration for{" "}
          <strong className="font-semibold text-on-surface">{school.name}{school.block && `, ${school.block}`}</strong>{" "}
          is queued for verification by the Pratapgarh Chess Association.
        </p>
      </div>
      <div className="flex flex-col gap-3 rounded-sm border border-outline-subtle bg-surface-container p-5">
        <p className="eyebrow">What happens next</p>
        <ul className="flex flex-col gap-2 font-body text-body-md">
          <li className="flex items-start gap-2">
            <span className="mt-1 font-mono text-label-sm text-on-surface-variant">01</span>
            <span>The association verifies your details{school.affiliation_no && <>, including affiliation number <span className="font-mono text-mono-md">{school.affiliation_no}</span></>}.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1 font-mono text-label-sm text-on-surface-variant">02</span>
            <span>The decision is emailed to <span className="font-mono text-mono-md">{me.email}</span>.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1 font-mono text-label-sm text-on-surface-variant">03</span>
            <span>Once approved, you can add student players{cats.length > 0 && ` across ${cats[0]} through ${cats[cats.length - 1]}`}.</span>
          </li>
        </ul>
      </div>
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <Link to="/school" className="btn-primary">Go to school portal</Link>
        <Link to="/" className="btn-secondary">Back to home</Link>
      </div>
    </article>
  );
}
