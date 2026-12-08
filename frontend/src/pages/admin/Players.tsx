import { Download, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { EmptyState, PageHeader, SkeletonTable } from "@/components/ui";
import { api } from "@/lib/api";
import type { SchoolAdminRow, StudentAdminRow } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";

const KEYS = ["school_id", "category", "gender", "class_band", "q"] as const;

export default function AdminPlayers() {
  const meta = useMeta();
  const [params, setParams] = useSearchParams();
  const [schools, setSchools] = useState<SchoolAdminRow[]>([]);
  const [rows, setRows] = useState<StudentAdminRow[] | null>(null);
  const filters = Object.fromEntries(KEYS.map((k) => [k, params.get(k) ?? ""])) as Record<(typeof KEYS)[number], string>;
  const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
  const key = new URLSearchParams(active).toString();

  useEffect(() => {
    api.get<SchoolAdminRow[]>("/admin/schools", { params: { status: "approved" } }).then((r) => setSchools(r.data));
  }, []);
  useEffect(() => {
    const t = setTimeout(() => api.get<StudentAdminRow[]>("/admin/students", { params: active }).then((r) => setRows(r.data)), 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const set = (k: (typeof KEYS)[number]) => (e: { target: { value: string } }) => {
    const next = new URLSearchParams(params);
    if (e.target.value) next.set(k, e.target.value); else next.delete(k);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        eyebrow={`District master roster · ${rows?.length ?? "…"} players`}
        title="All registered players"
        actions={<a href={`/api/admin/students/export.xlsx${key ? `?${key}` : ""}`} className="btn-primary"><Download size={18} strokeWidth={1.5} />Export filtered Excel</a>}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="relative lg:col-span-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
          <input className="input pl-9" placeholder="Name or reg. no." value={filters.q} onChange={set("q")} />
        </label>
        <select className="input" value={filters.school_id} onChange={set("school_id")}>
          <option value="">All schools ({schools.length})</option>
          {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="input" value={filters.category} onChange={set("category")}>
          <option value="">All categories</option>
          {meta?.categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" value={filters.gender} onChange={set("gender")}>
          <option value="">All genders</option>
          {meta?.genders.map((g) => <option key={g}>{g}</option>)}
        </select>
        <select className="input" value={filters.class_band} onChange={set("class_band")}>
          <option value="">All classes</option>
          {meta?.class_bands.map((b) => <option key={b} value={b}>Class {b.replace("-", "–")}</option>)}
        </select>
      </div>
      {!rows ? <SkeletonTable /> : rows.length === 0 ? (
        <EmptyState square="d4" kicker="No match" title="No players match these filters." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-std">
            <thead><tr><th>Reg. No.</th><th>Player</th><th>School</th><th>Gender</th><th>Category</th><th>Class</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap font-mono text-mono-md tabular-nums">{p.reg_no}</td>
                  <td><span className="flex items-center gap-3"><PlayerPhoto student={p} /><span className="font-body text-body-md">{p.full_name}</span></span></td>
                  <td className="font-body text-body-md text-on-surface-variant">
                    <Link to={`/admin/schools/${p.school_id}`} className="hover:underline">{p.school_name}</Link>
                    {p.school_block && <span className="text-on-surface-variant">, {p.school_block}</span>}
                  </td>
                  <td className="font-body text-body-md text-on-surface-variant">{p.gender}</td>
                  <td className="font-mono text-mono-md">{p.category ?? "—"}</td>
                  <td className="font-body text-body-md text-on-surface-variant">{p.student_class}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
