import { Pencil, Search, Trash2, UserPlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { EmptyState, PageHeader, SkeletonTable } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, pad2 } from "@/lib/format";
import type { Student } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";

export default function SchoolPlayers() {
  const { me } = useAuth();
  const meta = useMeta();
  const approved = me?.school?.status === "approved";
  const [students, setStudents] = useState<Student[] | null>(null);
  const [f, setF] = useState({ q: "", category: "", gender: "" });

  const load = () => api.get<Student[]>("/school/students").then((r) => setStudents(r.data));
  useEffect(() => {
    load();
  }, []);

  const rows = useMemo(() => (students ?? []).filter((s) =>
    (!f.q || `${s.full_name} ${s.reg_no}`.toLowerCase().includes(f.q.toLowerCase())) &&
    (!f.category || s.category === f.category) &&
    (!f.gender || s.gender === f.gender)), [students, f]);

  async function remove(s: Student) {
    if (!window.confirm(`Remove ${s.full_name} (${s.reg_no})? This cannot be undone.`)) return;
    try {
      await api.delete(`/school/students/${s.id}`);
      toast.success("Player removed");
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const addBtn = approved && <Link to="/school/players/new" className="btn-primary"><UserPlus size={18} strokeWidth={1.5} />Add players</Link>;

  return (
    <>
      <PageHeader eyebrow={`Registered squad · ${pad2(students?.length)}${meta ? ` of ${meta.max_players}` : ""} players`} title="Players list" actions={addBtn} />
      {!students ? <SkeletonTable /> : students.length === 0 ? (
        <EmptyState square="e2" kicker="Opening move" title="No players yet. Your first move: add a player." action={addBtn}>
          {approved
            ? `Register students${meta ? ` across ${meta.categories[0]} through ${meta.categories.at(-1)}` : ""} to generate their PCA registration numbers.`
            : "You can add players once the association approves your school."}
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
              <input className="input pl-9" placeholder="Search name or reg. no." value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
            </label>
            <select className="input sm:w-44" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              <option value="">All categories</option>
              {meta?.categories.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select className="input sm:w-40" value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value })}>
              <option value="">All genders</option>
              {meta?.genders.map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>

          {/* Desktop table */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="table-std">
              <thead><tr><th>Player</th><th>Reg. No.</th><th>Gender</th><th>Date of birth</th><th>Category</th><th>Class</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id}>
                    <td><span className="flex items-center gap-3"><PlayerPhoto student={s} /><span className="font-body text-body-md">{s.full_name}</span></span></td>
                    <td className="font-mono text-mono-md tabular-nums">{s.reg_no}</td>
                    <td className="font-body text-body-md text-on-surface-variant">{s.gender}</td>
                    <td className="font-mono text-mono-md tabular-nums text-on-surface-variant">{formatDate(s.date_of_birth)}</td>
                    <td className="font-mono text-mono-md">{s.category ?? "—"}</td>
                    <td className="font-body text-body-md text-on-surface-variant">{s.student_class}</td>
                    <td className="text-right">
                      {approved && (
                        <span className="inline-flex gap-1">
                          <Link to={`/school/players/${s.id}`} className="rounded-sm p-1.5 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface" aria-label={`Edit ${s.full_name}`}><Pencil size={16} /></Link>
                          <button onClick={() => remove(s)} className="rounded-sm p-1.5 text-on-surface-variant hover:bg-surface-container-high hover:text-error" aria-label={`Remove ${s.full_name}`}><Trash2 size={16} /></button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="card divide-y divide-outline-subtle md:hidden">
            {rows.map((s) => (
              <li key={s.id} className="flex items-center gap-3 p-4">
                <PlayerPhoto student={s} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-body text-label-lg">{s.full_name}</p>
                  <p className="font-mono text-label-sm text-on-surface-variant">
                    {s.reg_no} · {s.category ?? "—"} · {s.gender}{s.student_class && ` · Class ${s.student_class}`}
                  </p>
                </div>
                {approved && <Link to={`/school/players/${s.id}`} className="p-1.5 text-on-surface-variant" aria-label="Edit"><Pencil size={16} /></Link>}
              </li>
            ))}
          </ul>
          {rows.length === 0 && <p className="font-body text-body-md text-on-surface-variant">No players match these filters.</p>}
        </>
      )}
    </>
  );
}
