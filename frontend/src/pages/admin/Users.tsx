import { Copy, UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, PageHeader, SkeletonTable } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, pad2 } from "@/lib/format";
import { STAFF_ROLES, type StaffRole, type StaffUser } from "@/lib/types";

const ROLES: Record<StaffRole, { label: string; desc: string }> = {
  admin: { label: "Admin", desc: "Everything, including staff accounts, the player cap and school password resets" },
  reviewer: { label: "Reviewer", desc: "Approve, reject and edit schools; view and export players" },
  viewer: { label: "Viewer", desc: "Read-only: schools, players and Excel export" },
};

export default function AdminUsers() {
  const { me } = useAuth();
  const [users, setUsers] = useState<StaffUser[] | null>(null);
  const [form, setForm] = useState<{ email: string; role: StaffRole; permissions: string[] }>({ email: "", role: "viewer", permissions: [] });
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);

  const load = () => api.get<StaffUser[]>("/admin/users").then((r) => setUsers(r.data));
  useEffect(() => {
    load();
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post<{ user: StaffUser; invite_link: string }>("/admin/users", form);
      toast.success(`Invite sent to ${data.user.email}`);
      setLink({ email: data.user.email, url: data.invite_link });
      setForm({ ...form, email: "" });
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function update(u: StaffUser, change: Partial<Pick<StaffUser, "role" | "is_active" | "permissions">>) {
    if (change.is_active === false && !window.confirm(`Deactivate ${u.email}? They are signed out and can't log in until reactivated.`)) return;
    try {
      await api.put(`/admin/users/${u.id}`, change);
      toast.success(
        change.role ? `${u.email} is now ${ROLES[change.role].label}`
          : change.permissions ? "Permissions updated"
          : change.is_active ? "Account reactivated" : "Account deactivated",
      );
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function resend(u: StaffUser) {
    try {
      const { data } = await api.post<{ invite_link: string }>(`/admin/users/${u.id}/invite`);
      toast.success(`New link sent to ${u.email}`);
      setLink({ email: u.email, url: data.invite_link });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader eyebrow={`${pad2(users?.length)} staff accounts`} title="Staff accounts" />

      <form onSubmit={create} className="card flex flex-col gap-4 p-5 md:p-6">
        <h2 className="font-headline text-headline-md">Add a staff member</h2>
        <div className="flex flex-col gap-4 md:flex-row md:items-end">
          <Field label="Email" className="flex-1">
            <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" />
          </Field>
          <Field label="Role" className="md:w-48">
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })}>
              {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
            </select>
          </Field>
          <button className="btn-primary" disabled={busy}><UserPlus size={18} strokeWidth={1.5} />{busy ? "Sending…" : "Send invite"}</button>
        </div>
        {form.role !== "admin" && (
          <label className="flex cursor-pointer items-center gap-2.5 font-body text-body-md">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.permissions.includes("settings")}
              onChange={(e) => setForm({ ...form, permissions: e.target.checked ? ["settings"] : [] })} />
            Can change the player cap
          </label>
        )}
        <p className="font-body text-body-md text-on-surface-variant">
          <span className="font-medium text-on-surface">{ROLES[form.role].label}:</span> {ROLES[form.role].desc}. They get an email with a link to set
          their own password, valid for 3 days.
        </p>
        {link && (
          <div className="flex flex-col gap-2 rounded-sm border border-outline bg-surface-container p-4">
            <p className="eyebrow">Set-password link for {link.email} · also emailed</p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate font-mono text-mono-md" title={link.url}>{link.url}</code>
              <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => navigator.clipboard.writeText(link.url).then(() => toast.success("Link copied"))}>
                <Copy size={16} />Copy
              </button>
            </div>
            <p className="font-body text-label-sm text-on-surface-variant">Handy if you'd rather share it on WhatsApp. Anyone with this link can set the password, so send it only to them.</p>
          </div>
        )}
      </form>

      {!users ? <SkeletonTable rows={3} /> : (
        <div className="card overflow-x-auto">
          <table className="table-std">
            <thead><tr><th>Email</th><th>Role</th><th>Player cap</th><th>Status</th><th>Added</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {users.map((u) => {
                const self = u.id === me?.id;
                return (
                  <tr key={u.id} className={u.is_active ? "" : "opacity-60"}>
                    <td className="font-mono text-mono-md">{u.email}{self && <span className="ml-2 font-body text-label-sm text-on-surface-variant">(you)</span>}</td>
                    <td>
                      {self ? <span className="font-body text-body-md">{ROLES[u.role].label}</span> : (
                        <select className="input w-36 py-1.5" value={u.role} onChange={(e) => update(u, { role: e.target.value as StaffRole })} aria-label={`Role for ${u.email}`}>
                          {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
                        </select>
                      )}
                    </td>
                    <td>
                      <label className="flex items-center gap-2 font-body text-label-lg text-on-surface-variant" title={u.role === "admin" ? "Admins always can" : undefined}>
                        <input type="checkbox" className="h-4 w-4 accent-primary"
                          checked={u.permissions.includes("settings")}
                          disabled={self || u.role === "admin"}
                          onChange={(e) => update(u, { permissions: e.target.checked ? ["settings"] : [] })} />
                        Can change
                      </label>
                    </td>
                    <td className="whitespace-nowrap font-mono text-label-sm uppercase">
                      {!u.is_active ? <span className="text-error">Deactivated</span> : u.password_set ? <span className="text-success">Active</span> : <span className="text-warning">Invite pending</span>}
                    </td>
                    <td className="whitespace-nowrap font-mono text-mono-md text-on-surface-variant">{formatDate(u.created_at)}</td>
                    <td className="whitespace-nowrap text-right">
                      {!self && (
                        <span className="inline-flex gap-3">
                          {u.is_active && <button className="link" onClick={() => resend(u)}>{u.password_set ? "Send reset link" : "Resend invite"}</button>}
                          <button className={u.is_active ? "font-body text-label-lg text-error hover:underline" : "link"} onClick={() => update(u, { is_active: !u.is_active })}>
                            {u.is_active ? "Deactivate" : "Reactivate"}
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
