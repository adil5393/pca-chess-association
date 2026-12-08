import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader, PageSkeleton, Panel, Stat } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate, pad2, seasonLabel } from "@/lib/format";
import type { AdminStats, SchoolAdminRow } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";

export default function AdminOverview() {
  const meta = useMeta();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [pending, setPending] = useState<SchoolAdminRow[]>([]);

  useEffect(() => {
    api.get<AdminStats>("/admin/stats").then((r) => setStats(r.data));
    api.get<SchoolAdminRow[]>("/admin/schools", { params: { status: "pending" } }).then((r) => setPending(r.data));
  }, []);

  if (!stats || !meta) return <PageSkeleton />;
  const boys = stats.students_by_gender.Boy ?? 0;
  const girls = stats.students_by_gender.Girl ?? 0;

  return (
    <>
      <PageHeader
        eyebrow={`District registry · ${seasonLabel(meta.season_year)}`}
        title="Association overview"
        actions={<a href="/api/admin/students/export.xlsx" className="btn-secondary">Export master roster</a>}
      />
      <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <Stat label="Approved schools" value={pad2(stats.schools.approved)} foot={`Across ${stats.tehsils_covered} of ${meta.tehsils.length} tehsils`} />
        <Stat tinted label="Pending approvals" value={pad2(stats.schools.pending)}
          foot={<Link to="/admin/approvals" className="link">Review pending applications →</Link>} />
        <Stat label="Total registered players" value={pad2(stats.students_total)} foot={`${boys} Boys · ${girls} Girls · ${stats.fide_rated} FIDE rated`} />
      </section>

      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-5" title="Players by category" aside={<span className="eyebrow">{stats.students_total} total</span>}>
          <table className="table-std">
            <tbody>
              {Object.entries(stats.students_by_category).map(([c, n]) => (
                <tr key={c} className="font-mono text-mono-md">
                  <td className="!px-5 !py-2.5">
                    <Link to={`/admin/players?category=${c}`} className="hover:underline">{c}</Link>
                  </td>
                  <td className="!px-5 !py-2.5 text-right tabular-nums">{n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel className="lg:col-span-7" title="Approvals queue preview" aside={<Link to="/admin/approvals" className="link">Open full queue</Link>}>
          {pending.length === 0 ? (
            <p className="p-5 font-body text-body-md text-on-surface-variant">Queue clear. No schools are waiting for review.</p>
          ) : (
            <div className="divide-y divide-outline-subtle">
              {pending.slice(0, 4).map((s, i) => (
                <div key={s.id} className={`flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center ${i % 2 ? "bg-surface-container/50" : ""}`}>
                  <div>
                    <p className="eyebrow">{[s.block && `${s.block} Tehsil`, s.board].filter(Boolean).join(" · ")}</p>
                    <p className="font-body text-title-md">{s.name}</p>
                    <p className="font-mono text-mono-md text-on-surface-variant">
                      Applied {formatDate(s.created_at)}{s.affiliation_no && ` · Aff. ${s.affiliation_no}`}
                    </p>
                  </div>
                  <Link to={`/admin/schools/${s.id}`} className="btn-green shrink-0 rounded-sm px-4 py-2">Review</Link>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </section>
    </>
  );
}
