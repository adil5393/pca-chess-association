import { Copy, KeyRound, UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, Modal, PageHeader, SkeletonTable } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, pad2 } from "@/lib/format";
import { STAFF_ROLES, type StaffRole, type StaffUser } from "@/lib/types";

function randomPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const a = new Uint32Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (n) => chars[n % chars.length]).join("");
}

const copy = (text: string, what = "Copied") => navigator.clipboard.writeText(text).then(() => toast.success(what));

const ROLES: Record<StaffRole, { label: string; desc: string }> = {
  admin: { label: "Admin", desc: "Everything, including staff accounts, the player cap and school password resets" },
  reviewer: { label: "Reviewer", desc: "Approve, reject and edit schools; view and export players" },
  viewer: { label: "Viewer", desc: "Read-only: schools, players and Excel export" },
};

export default function AdminUsers() {
  const { me } = useAuth();
  const owner = !!me?.is_owner;
  const creatable = owner ? STAFF_ROLES : STAFF_ROLES.filter((r) => r !== "admin");
  const [users, setUsers] = useState<StaffUser[] | null>(null);
  const [form, setForm] = useState<{ email: string; role: StaffRole; permissions: string[] }>({ email: "", role: "viewer", permissions: [] });
  const [method, setMethod] = useState<"invite" | "password">("password");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const [creds, setCreds] = useState<{ email: string; password: string } | null>(null);
  const [pwFor, setPwFor] = useState<StaffUser | null>(null);
  const [newPw, setNewPw] = useState("");

  const load = () => api.get<StaffUser[]>("/admin/users").then((r) => setUsers(r.data));
  useEffect(() => {
    load();
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = method === "password" ? { ...form, password } : form;
      const { data } = await api.post<{ user: StaffUser; invite_link: string | null }>("/admin/users", body);
      if (data.invite_link) {
        toast.success(`Invite sent to ${data.user.email}`);
        setLink({ email: data.user.email, url: data.invite_link });
        setCreds(null);
      } else {
        toast.success(`${data.user.email} can sign in now`);
        setCreds({ email: data.user.email, password });
        setLink(null);
      }
      setForm({ ...form, email: "" });
      setPassword("");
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

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    if (!pwFor) return;
    try {
      await api.put(`/admin/users/${pwFor.id}/password`, { password: newPw });
      toast.success("Password set");
      setCreds({ email: pwFor.email, password: newPw });
      setLink(null);
      setPwFor(null);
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
      {!owner && (
        <p className="rounded-sm border border-outline-subtle bg-surface-container p-3 font-body text-body-md text-on-surface-variant">
          You can add reviewers and viewers and manage their passwords. Roles, permissions and admin accounts can only be
          changed by the main admin account.
        </p>
      )}

      <form onSubmit={create} className="card flex flex-col gap-4 p-5 md:p-6">
        <h2 className="font-headline text-headline-md">Add a staff member</h2>
        <div className="flex flex-col gap-4 md:flex-row md:items-end">
          <Field label="Email" className="flex-1">
            <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" />
          </Field>
          <Field label="Role" className="md:w-48">
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })}>
              {creatable.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
            </select>
          </Field>
          <button className="btn-primary" disabled={busy}>
            <UserPlus size={18} strokeWidth={1.5} />{busy ? "Saving…" : method === "password" ? "Create account" : "Send invite"}
          </button>
        </div>
        <div className="flex flex-col gap-3 rounded-sm border border-outline-subtle p-4">
          <span className="field-label">How they get in</span>
          <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
            <label className="flex cursor-pointer items-center gap-2 font-body text-body-md">
              <input type="radio" className="accent-primary" checked={method === "password"} onChange={() => setMethod("password")} />
              Set a password now (no email)
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-body text-body-md">
              <input type="radio" className="accent-primary" checked={method === "invite"} onChange={() => setMethod("invite")} />
              Email them a link to set their own
            </label>
          </div>
          {method === "password" && (
            <div className="flex items-end gap-2">
              <Field label="Password" className="flex-1 md:max-w-sm">
                <input className="input-mono" placeholder="Minimum 8 characters" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
              </Field>
              <button type="button" className="btn-secondary px-3 py-2.5" onClick={() => setPassword(randomPassword())}><KeyRound size={16} />Generate</button>
            </div>
          )}
        </div>
        {owner && form.role !== "admin" && (
          <label className="flex cursor-pointer items-center gap-2.5 font-body text-body-md">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.permissions.includes("settings")}
              onChange={(e) => setForm({ ...form, permissions: e.target.checked ? ["settings"] : [] })} />
            Can change the player cap
          </label>
        )}
        <p className="font-body text-body-md text-on-surface-variant">
          <span className="font-medium text-on-surface">{ROLES[form.role].label}:</span> {ROLES[form.role].desc}.{" "}
          {method === "password"
            ? "You share the password with them yourself; they can change it after signing in."
            : "They get an email with a link to set their own password, valid for 3 days."}
        </p>
        {creds && (
          <div className="flex flex-col gap-2 rounded-sm border border-outline bg-surface-container p-4">
            <p className="eyebrow">Sign-in details · shown once, share privately</p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 font-mono text-mono-md">
              <span>{creds.email}</span>
              <span className="select-all">{creds.password}</span>
              <button type="button" className="btn-secondary ml-auto px-3 py-1.5"
                onClick={() => copy(`Login: ${window.location.origin}/login\nEmail: ${creds.email}\nPassword: ${creds.password}`, "Sign-in details copied")}>
                <Copy size={16} />Copy
              </button>
            </div>
          </div>
        )}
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
                // Only the main admin (ADMIN_EMAIL) changes roles/permissions or touches admin accounts.
                const canEditAccess = owner && !self;
                const canManage = !self && !u.is_owner && (owner || u.role !== "admin");
                return (
                  <tr key={u.id} className={u.is_active ? "" : "opacity-60"}>
                    <td className="font-mono text-mono-md">
                      {u.email}
                      {self && <span className="ml-2 font-body text-label-sm text-on-surface-variant">(you)</span>}
                      {u.is_owner && <span className="ml-2 font-mono text-label-sm uppercase text-accent">Main admin</span>}
                    </td>
                    <td>
                      {!canEditAccess ? <span className="font-body text-body-md">{ROLES[u.role].label}</span> : (
                        <select className="input w-36 py-1.5" value={u.role} onChange={(e) => update(u, { role: e.target.value as StaffRole })} aria-label={`Role for ${u.email}`}>
                          {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
                        </select>
                      )}
                    </td>
                    <td>
                      <label className="flex items-center gap-2 whitespace-nowrap font-body text-label-lg text-on-surface-variant" title={u.role === "admin" ? "Admins always can" : undefined}>
                        <input type="checkbox" className="h-4 w-4 accent-primary"
                          checked={u.permissions.includes("settings")}
                          disabled={!canEditAccess || u.role === "admin"}
                          onChange={(e) => update(u, { permissions: e.target.checked ? ["settings"] : [] })} />
                        Can change
                      </label>
                    </td>
                    <td className="whitespace-nowrap font-mono text-label-sm uppercase">
                      {!u.is_active ? <span className="text-error">Deactivated</span> : u.password_set ? <span className="text-success">Active</span> : <span className="text-warning">Invite pending</span>}
                    </td>
                    <td className="whitespace-nowrap font-mono text-mono-md text-on-surface-variant">{formatDate(u.created_at)}</td>
                    <td className="whitespace-nowrap text-right">
                      {canManage && (
                        <span className="inline-flex gap-3">
                          {u.is_active && <button className="link" onClick={() => { setPwFor(u); setNewPw(randomPassword()); }}>Set password</button>}
                          {u.is_active && <button className="link" onClick={() => resend(u)}>{u.password_set ? "Email reset link" : "Resend invite"}</button>}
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

      {pwFor && (
        <Modal title={`Set a password for ${pwFor.email}`} eyebrow="Staff account" onClose={() => setPwFor(null)}>
          <form onSubmit={savePassword} className="flex flex-col gap-4">
            <div className="flex items-end gap-2">
              <Field label="New password" className="flex-1">
                <input className="input-mono" placeholder="Minimum 8 characters" required minLength={8} value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" />
              </Field>
              <button type="button" className="btn-secondary px-3 py-2.5" onClick={() => setNewPw(randomPassword())}><KeyRound size={16} />New</button>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">Their current password stops working. Share the new one privately.</p>
            <div className="flex justify-end gap-3">
              <button type="button" className="btn-secondary" onClick={() => setPwFor(null)}>Cancel</button>
              <button className="btn-primary">Set password</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
