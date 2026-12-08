import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState, PageHeader, SkeletonTable, StatusBadge } from "@/components/ui";
import { api } from "@/lib/api";
import { pad2 } from "@/lib/format";
import type { SchoolAdminRow } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";

export default function AdminSchools() {
  const meta = useMeta();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const block = params.get("block") ?? "";
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<SchoolAdminRow[] | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      api.get<SchoolAdminRow[]>("/admin/schools", { params: { status: status || undefined, block: block || undefined, q: q || undefined } })
        .then((r) => setRows(r.data));
    }, 200);
    return () => clearTimeout(t);
  }, [status, block, q]);

  function setParam(k: string, v: string) {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  }

  return (
    <>
      <PageHeader eyebrow={`${pad2(rows?.length)} institutions`} title="Schools directory" />
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
          <input className="input pl-9" placeholder="Search name, code or affiliation no." value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="input sm:w-48" value={block} onChange={(e) => setParam("block", e.target.value)}>
          <option value="">All blocks / tehsils</option>
          {meta?.tehsils.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select className="input sm:w-40" value={status} onChange={(e) => setParam("status", e.target.value)}>
          <option value="">All statuses</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
      {!rows ? <SkeletonTable /> : rows.length === 0 ? (
        <EmptyState square="d4" kicker="No match" title="No schools match these filters." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-std">
            <thead><tr><th>Code</th><th>School name</th><th>Block / tehsil</th><th>Status</th><th className="text-right">Players</th><th className="text-right">Roster</th></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td className="whitespace-nowrap font-mono text-mono-md">{s.code ?? s.app_ref}</td>
                  <td className="font-body text-body-md">{s.name}</td>
                  <td className="font-body text-body-md text-on-surface-variant">{s.block}</td>
                  <td><StatusBadge status={s.status} /></td>
                  <td className="text-right font-mono text-mono-md tabular-nums">{s.student_count}</td>
                  <td className="whitespace-nowrap text-right">
                    <Link to={`/admin/schools/${s.id}`} className="link">{s.status === "pending" ? "Review →" : "View →"}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
