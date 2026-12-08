import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ReviewActions } from "@/components/ReviewActions";
import { Dl, EmptyState, PageHeader, SkeletonCards, StatusBadge } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate, formatPhone, pad2 } from "@/lib/format";
import type { SchoolAdminRow } from "@/lib/types";

export default function AdminApprovals() {
  const [rows, setRows] = useState<SchoolAdminRow[] | null>(null);
  const load = useCallback(() => {
    api.get<SchoolAdminRow[]>("/admin/schools", { params: { status: "pending" } }).then((r) => setRows([...r.data].reverse()));
  }, []);
  useEffect(load, [load]);

  return (
    <>
      <PageHeader eyebrow={`${pad2(rows?.length)} pending applications`} title="School approvals queue" />
      {!rows ? <SkeletonCards n={2} /> : rows.length === 0 ? (
        <EmptyState square="h8" kicker="Queue clear" title="All school applications have been reviewed.">
          New registrations from Pratapgarh schools will appear here.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          {rows.map((s, i) => (
            <article key={s.id} className={`flex flex-col gap-5 rounded border border-outline-subtle p-6 ${i % 2 ? "bg-surface-container" : "bg-surface"}`}>
              <div className="flex flex-col justify-between gap-4 border-b border-outline-subtle pb-4 sm:flex-row sm:items-start">
                <div>
                  <p className="eyebrow mb-1">{s.app_ref}{s.block && ` · ${s.block} Tehsil`}</p>
                  <h2 className="font-headline text-headline-md">
                    <Link to={`/admin/schools/${s.id}`} className="hover:underline">{s.name}</Link>
                  </h2>
                </div>
                <StatusBadge status={s.status} />
              </div>
              <Dl items={[
                ["Board & aff. no.", <span className="font-mono text-mono-md">{[s.board, s.affiliation_no].filter(Boolean).join(" · ")}</span>],
                ["Principal", [s.principal_name, formatPhone(s.principal_phone)].filter(Boolean).join(" · ")],
                ["Chess coordinator", `${s.contact_name} (${formatPhone(s.contact_phone)})`],
                ["Email", <span className="font-mono text-mono-md">{s.email}</span>],
                ["Address", s.address],
              ]} />
              <div className="flex flex-wrap items-start justify-between gap-4 border-t border-outline-subtle pt-4">
                <div className="flex-1"><ReviewActions school={s} onDone={load} /></div>
                <span className="font-mono text-label-sm text-on-surface-variant">Submitted {formatDate(s.created_at)}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
