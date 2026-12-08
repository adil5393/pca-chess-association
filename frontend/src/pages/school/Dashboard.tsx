import { BadgeCheck, Clock, UserPlus, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader, PageSkeleton, Panel } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate, pad2, seasonLabel } from "@/lib/format";
import type { School, Student } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";

export default function SchoolDashboard() {
  const meta = useMeta();
  const [school, setSchool] = useState<School | null>(null);
  const [students, setStudents] = useState<Student[] | null>(null);

  useEffect(() => {
    api.get<School>("/school/profile").then((r) => setSchool(r.data));
    api.get<Student[]>("/school/students").then((r) => setStudents(r.data));
  }, []);

  if (!school || !students || !meta) return <PageSkeleton />;
  const approved = school.status === "approved";
  const boys = students.filter((s) => s.gender === "Boy").length;
  const girls = students.filter((s) => s.gender === "Girl").length;
  const fide = students.filter((s) => s.fide_id).length;
  const recent = [...students].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);
  const season = seasonLabel(meta.season_year);

  return (
    <>
      <PageHeader
        eyebrow={`Season ${season}${school.block ? ` · ${school.block} Tehsil` : ""}`}
        title="School overview"
        actions={approved && <Link to="/school/players/new" className="btn-primary"><UserPlus size={18} strokeWidth={1.5} />Add player</Link>}
      />

      <section className="flex flex-col justify-between gap-4 rounded border border-outline-subtle bg-surface-container p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          {approved && <BadgeCheck className="mt-0.5 shrink-0 text-success" size={20} strokeWidth={1.5} />}
          {school.status === "pending" && <Clock className="mt-0.5 shrink-0 text-warning" size={20} strokeWidth={1.5} />}
          {school.status === "rejected" && <XCircle className="mt-0.5 shrink-0 text-error" size={20} strokeWidth={1.5} />}
          <div>
            {approved && (
              <>
                <p className="font-body text-label-lg">Affiliation active for {season}</p>
                <p className="font-body text-body-md text-on-surface-variant">
                  {school.board} {school.affiliation_no && <span className="font-mono text-mono-md">{school.affiliation_no}</span>}
                  {school.reviewed_at && ` verified on ${formatDate(school.reviewed_at)}`}. You can register players.
                </p>
              </>
            )}
            {school.status === "pending" && (
              <>
                <p className="font-body text-label-lg">Awaiting approval · {school.app_ref}</p>
                <p className="font-body text-body-md text-on-surface-variant">
                  The association is verifying your school. You'll get an email once it's approved, and then you can add players.
                </p>
              </>
            )}
            {school.status === "rejected" && (
              <>
                <p className="font-body text-label-lg">Registration not approved</p>
                <p className="font-body text-body-md text-on-surface-variant">
                  Reason: <span className="text-on-surface">{school.rejection_reason}</span>. Update your details to resubmit.
                </p>
              </>
            )}
          </div>
        </div>
        <Link to="/school/profile" className="link shrink-0">{school.status === "rejected" ? "Update details" : "View profile"}</Link>
      </section>

      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="card flex flex-col justify-between gap-4 p-6 lg:col-span-4">
          <span className="eyebrow border-b border-outline-subtle pb-3">Total registered players</span>
          <p className="font-headline text-display-lg tabular-nums">{pad2(students.length)}</p>
          <div className="flex items-center gap-6 border-t border-outline-subtle pt-3">
            {[["Boys", boys], ["Girls", girls], ["FIDE rated", fide]].map(([k, v]) => (
              <div key={k}>
                <span className="eyebrow block">{k}</span>
                <span className="font-mono text-mono-md tabular-nums">{pad2(v as number)}</span>
              </div>
            ))}
          </div>
        </div>

        <Panel className="lg:col-span-8" title="Breakdown by age category" aside={<span className="eyebrow">Cutoff: 01 Jan {meta.season_year}</span>}>
          <div className="overflow-x-auto">
            <table className="table-std">
              <thead className="!bg-surface">
                <tr><th>Division</th><th>Boys</th><th>Girls</th><th className="text-right">Total</th></tr>
              </thead>
              <tbody>
                {meta.categories.map((c) => {
                  const inCat = students.filter((s) => s.category === c);
                  const b = inCat.filter((s) => s.gender === "Boy").length;
                  return (
                    <tr key={c} className="font-mono text-mono-md">
                      <td className="!py-2.5">{c}</td>
                      <td className="!py-2.5 tabular-nums text-on-surface-variant">{b}</td>
                      <td className="!py-2.5 tabular-nums text-on-surface-variant">{inCat.length - b}</td>
                      <td className="!py-2.5 text-right tabular-nums">{inCat.length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      </section>

      {recent.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md">Recent additions</h2>
            <Link to="/school/players" className="link">View all {students.length} players →</Link>
          </div>
          <div className="card overflow-x-auto">
            <table className="table-std">
              <thead><tr><th>Reg. No.</th><th>Player</th><th>Category</th><th>Class</th><th>Added</th></tr></thead>
              <tbody>
                {recent.map((s) => (
                  <tr key={s.id}>
                    <td className="font-mono text-mono-md tabular-nums">{s.reg_no}</td>
                    <td className="font-body text-body-md">{s.full_name}</td>
                    <td className="font-mono text-mono-md text-on-surface-variant">{s.category ?? "—"}</td>
                    <td className="font-body text-body-md text-on-surface-variant">{s.student_class && `Class ${s.student_class}`}</td>
                    <td className="font-mono text-mono-md tabular-nums text-on-surface-variant">{formatDate(s.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
