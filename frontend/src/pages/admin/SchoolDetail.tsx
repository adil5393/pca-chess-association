import { Sheet } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { ReviewActions } from "@/components/ReviewActions";
import { Dl, EmptyState, PageSkeleton, Panel, StatusBadge } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { can, useAuth } from "@/lib/auth";
import { formatDate, formatPhone, seasonLabel } from "@/lib/format";
import type { SchoolAdminRow, Student } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";

export default function AdminSchoolDetail() {
  const { id } = useParams();
  const meta = useMeta();
  const { me } = useAuth();
  const [data, setData] = useState<{ school: SchoolAdminRow; students: Student[] } | null>(null);
  const [temp, setTemp] = useState<string | null>(null);

  const load = useCallback(() => {
    api.get(`/admin/schools/${id}`).then((r) => setData(r.data));
  }, [id]);
  useEffect(load, [load]);

  async function resetPassword() {
    if (!window.confirm("Generate a new temporary password for this school? Their current password stops working.")) return;
    try {
      const { data: r } = await api.post<{ temporary_password: string }>(`/admin/schools/${id}/reset-password`);
      setTemp(r.temporary_password);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  if (!data || !meta) return <PageSkeleton />;
  const { school: s, students } = data;

  return (
    <>
      <Link to="/admin/schools" className="font-body text-label-lg text-on-surface-variant hover:text-on-surface">← Schools directory</Link>
      <header className="-mt-4 flex flex-col justify-between gap-4 border-b border-outline-subtle pb-6 sm:flex-row sm:items-end">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="font-headline text-headline-lg">{s.name}</h1>
          <StatusBadge status={s.status} />
        </div>
        {students.length > 0 && (
          <a href={`/api/admin/students/export.xlsx?school_id=${s.id}`} className="btn-secondary"><Sheet size={18} strokeWidth={1.5} />Export to Excel</a>
        )}
      </header>

      <section className="card flex flex-col gap-5 p-6">
        <Dl cols={4} items={[
          [s.code ? "School code" : "Application ref", <span className="font-mono text-mono-md">{s.code ?? s.app_ref}</span>],
          ["Board & affiliation", [s.board, s.affiliation_no].filter(Boolean).join(" · ")],
          ["Block / tehsil", s.block],
          ["Registered", formatDate(s.created_at)],
          ["Principal", [s.principal_name, formatPhone(s.principal_phone)].filter(Boolean).join(" · ")],
          ["Coordinator", `${s.contact_name} · ${formatPhone(s.contact_phone)}`],
          ["Login email", <span className="font-mono text-mono-md">{s.email}</span>],
          ["Address", s.address],
        ]} />
        {s.rejection_reason && (
          <p className="rounded-sm border border-error/40 bg-surface-container p-3 font-body text-body-md">
            <span className="font-medium text-error">Rejected:</span> {s.rejection_reason}
          </p>
        )}
        <div className="flex flex-wrap items-start justify-between gap-4 border-t border-outline-subtle pt-4">
          <div className="flex-1"><ReviewActions school={s} onDone={load} compact /></div>
          {can(me, "manage") && <button className="btn-secondary px-4 py-2" onClick={resetPassword}>Reset password</button>}
        </div>
        {temp && (
          <div className="rounded-sm border border-outline bg-surface-container p-4">
            <p className="eyebrow mb-1">Temporary password · share with the school</p>
            <p className="select-all font-mono text-headline-md">{temp}</p>
            <p className="mt-1 font-body text-body-md text-on-surface-variant">They can change it from their profile after signing in. It won't be shown again.</p>
          </div>
        )}
      </section>

      <Panel title={`Registered player roster (${students.length})`} aside={<span className="eyebrow">Season {seasonLabel(meta.season_year)}</span>}>
        {students.length === 0 ? (
          <div className="p-5"><EmptyState square="e2" kicker="Opening move" title="No players registered yet." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-std">
              <thead className="!bg-surface"><tr><th>Reg. No.</th><th>Player</th><th>Gender</th><th>DOB</th><th>Category</th><th>Class</th><th>Guardian</th></tr></thead>
              <tbody>
                {students.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono text-mono-md tabular-nums">{p.reg_no}</td>
                    <td><span className="flex items-center gap-3"><PlayerPhoto student={p} /><span className="font-body text-body-md">{p.full_name}</span></span></td>
                    <td className="font-body text-body-md text-on-surface-variant">{p.gender}</td>
                    <td className="font-mono text-mono-md tabular-nums text-on-surface-variant">{formatDate(p.date_of_birth)}</td>
                    <td className="font-mono text-mono-md">{p.category ?? "—"}</td>
                    <td className="font-body text-body-md text-on-surface-variant">{p.student_class}</td>
                    <td className="font-body text-body-md text-on-surface-variant">
                      {p.guardian_name} <span className="font-mono text-label-sm">{formatPhone(p.guardian_phone)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
