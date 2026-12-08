import clsx from "clsx";
import { Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, Modal, PageHeader, SkeletonTable } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDateTime, pad2, timeAgo } from "@/lib/format";
import type { ActivityEntry } from "@/lib/types";

const FILTERS: [string, string][] = [
  ["", "All"], ["schools", "Schools"], ["players", "Players"], ["staff", "Staff & settings"],
  ["accounts", "Passwords"], ["signins", "Sign-ins"],
];

const FIELD_LABELS: Record<string, string> = {
  full_name: "Name", date_of_birth: "Date of birth", student_class: "Class", guardian_name: "Guardian",
  guardian_phone: "Guardian mobile", fide_id: "FIDE ID", aicf_id: "AICF ID", contact_name: "Coordinator",
  contact_phone: "Coordinator phone", principal_name: "Principal", principal_phone: "Principal phone",
  affiliation_no: "Affiliation no.", block: "Block / tehsil", is_active: "Active", max_players_per_school: "Player cap",
};
const label = (k: string) => FIELD_LABELS[k] ?? k.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : Array.isArray(v) ? v.join(", ") || "—" : String(v));

type Page = { items: ActivityEntry[]; next_before_id: number | null; unread: number };

export default function AdminNotifications() {
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<ActivityEntry[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [open, setOpen] = useState<ActivityEntry | null>(null);

  const fetchPage = useCallback((before?: number) =>
    api.get<Page>("/admin/activity", { params: { category: category || undefined, q: q || undefined, before_id: before } }).then((r) => r.data),
  [category, q]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchPage().then((p) => {
        setItems(p.items);
        setNext(p.next_before_id);
        // Dots stay on screen for this visit; the badge clears.
        if (p.unread) api.post("/admin/activity/seen").then(() => window.dispatchEvent(new Event("pca:notifications-seen")));
      });
    }, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [fetchPage, q]);

  async function more() {
    if (!next) return;
    const p = await fetchPage(next);
    setItems((cur) => [...(cur ?? []), ...p.items]);
    setNext(p.next_before_id);
  }

  async function openEntry(e: ActivityEntry) {
    setOpen(e);
    const { data } = await api.get<ActivityEntry>(`/admin/activity/${e.id}`);
    setOpen(data);
  }

  return (
    <>
      <PageHeader eyebrow={`${pad2(items?.length)} entries shown`} title="Notifications" />
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(([k, l]) => (
            <button key={k} onClick={() => setCategory(k)}
              className={clsx("rounded-sm border px-3 py-1.5 font-body text-label-lg",
                category === k ? "border-primary bg-primary text-on-primary" : "border-outline-subtle bg-surface text-on-surface-variant hover:text-on-surface")}>
              {l}
            </button>
          ))}
        </div>
        <label className="relative md:ml-auto md:w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
          <input className="input pl-9" placeholder="Search school, player or email" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {!items ? <SkeletonTable /> : items.length === 0 ? (
        <EmptyState square="h8" kicker="All quiet" title="Nothing here yet." />
      ) : (
        <div className="card divide-y divide-outline-subtle">
          {items.map((e) => (
            <button key={e.id} onClick={() => openEntry(e)} className="flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-surface-container md:px-5">
              <span className={clsx("mt-2 h-2 w-2 shrink-0 rounded-full", e.unread ? "bg-warning" : "bg-transparent")} aria-label={e.unread ? "Unread" : undefined} />
              <span className="min-w-0 flex-1">
                <span className={clsx("block font-body text-body-md", e.unread && "font-medium")}>{e.summary}</span>
                <span className="mt-0.5 block font-mono text-label-sm uppercase text-on-surface-variant">
                  {e.action.replace(".", " · ").replace(/_/g, " ")}{e.actor_role ? ` · ${e.actor_role}` : ""}
                </span>
              </span>
              <span className="shrink-0 whitespace-nowrap font-mono text-label-sm text-on-surface-variant" title={formatDateTime(e.created_at)}>{timeAgo(e.created_at)}</span>
            </button>
          ))}
        </div>
      )}
      {next && <button className="btn-secondary self-center" onClick={more}>Load older</button>}

      {open && (
        <Modal wide title={open.summary} eyebrow={formatDateTime(open.created_at)} onClose={() => setOpen(null)}>
          <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 font-body text-body-md">
            <dt className="text-on-surface-variant">By</dt>
            <dd className="font-mono text-mono-md">{open.actor_email ?? "—"}{open.actor_role ? ` (${open.actor_role})` : ""}</dd>
            <dt className="text-on-surface-variant">Action</dt>
            <dd className="font-mono text-mono-md">{open.action}</dd>
            {open.ip !== undefined && <><dt className="text-on-surface-variant">IP address</dt><dd className="font-mono text-mono-md">{open.ip ?? "—"}</dd></>}
            {open.target_type === "school" && open.target_id && (
              <><dt className="text-on-surface-variant">School</dt><dd><Link className="link" to={`/admin/schools/${open.target_id}`}>Open school →</Link></dd></>
            )}
          </dl>
          {open.details && Object.keys(open.details).length > 0 && (
            <div className="mt-5 border-t border-outline-subtle pt-4">
              <p className="eyebrow mb-2">Details</p>
              <table className="w-full font-body text-body-md">
                <tbody>
                  {Object.entries(open.details).map(([k, v]) => {
                    const change = Array.isArray(v) && v.length === 2 && k !== "players" && (k !== "permissions" || Array.isArray(v[0]));
                    return (
                      <tr key={k} className="border-b border-outline-subtle last:border-0 align-top">
                        <td className="w-40 py-2 pr-4 text-on-surface-variant">{label(k)}</td>
                        <td className="py-2">
                          {change ? (
                            <span><span className="text-on-surface-variant line-through">{show(v[0])}</span> → <span className="font-medium">{show(v[1])}</span></span>
                          ) : Array.isArray(v) && k === "players" ? (
                            <ul className="flex flex-col gap-0.5 font-mono text-mono-md">{v.map((p) => <li key={String(p)}>{String(p)}</li>)}</ul>
                          ) : show(v)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {open.details === undefined && <p className="mt-4 font-body text-body-md text-on-surface-variant">Loading…</p>}
        </Modal>
      )}
    </>
  );
}
