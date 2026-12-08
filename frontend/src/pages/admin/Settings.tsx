import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, PageHeader, PageSkeleton } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { can, useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { PortalSettings } from "@/lib/types";

export default function AdminSettings() {
  const { me } = useAuth();
  const editable = can(me, "settings");
  const [s, setS] = useState<PortalSettings | null>(null);
  const [cap, setCap] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get<PortalSettings>("/admin/settings").then((r) => { setS(r.data); setCap(String(r.data.max_players_per_school)); });
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.put<PortalSettings>("/admin/settings", { max_players_per_school: Number(cap) });
      setS(data);
      toast.success(`Player cap set to ${data.max_players_per_school}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!s) return <PageSkeleton />;
  const changed = Number(cap) !== s.max_players_per_school;

  return (
    <>
      <PageHeader eyebrow="Portal settings" title="Settings" />
      <form onSubmit={save} className="card flex max-w-2xl flex-col gap-5 p-5 md:p-6">
        <div>
          <h2 className="font-headline text-headline-md">Players per school</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            The most players one school can register. Lowering it never removes anyone: schools already at or over the new
            limit simply can't add more.
          </p>
        </div>
        <div className="flex items-end gap-3">
          <Field label="Player cap" className="w-40">
            <input className="input-mono" type="number" min={1} max={1000} required disabled={!editable}
              value={cap} onChange={(e) => setCap(e.target.value)} />
          </Field>
          {editable && <button className="btn-primary" disabled={busy || !changed}>{busy ? "Saving…" : "Save"}</button>}
        </div>
        <p className="font-mono text-label-sm uppercase text-on-surface-variant">
          {s.from_env ? "Default from server settings" : `Last changed ${s.updated_at ? formatDate(s.updated_at) : ""}${s.updated_by ? ` by ${s.updated_by}` : ""}`}
          {" · "}{s.schools_at_or_over_cap} school{s.schools_at_or_over_cap === 1 ? "" : "s"} at the limit
        </p>
        {!editable && (
          <p className="rounded-sm border border-outline-subtle bg-surface-container p-3 font-body text-body-md text-on-surface-variant">
            You can view this setting. An admin can give your account permission to change it.
          </p>
        )}
      </form>
      <ChangeOwnPassword />
    </>
  );
}

function ChangeOwnPassword() {
  const { me } = useAuth();
  const [pw, setPw] = useState({ current_password: "", new_password: "", confirm: "" });
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pw.new_password !== pw.confirm) return toast.error("New passwords do not match");
    setBusy(true);
    try {
      await api.post("/auth/change-password", { current_password: pw.current_password, new_password: pw.new_password });
      toast.success("Password changed");
      setPw({ current_password: "", new_password: "", confirm: "" });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card flex max-w-2xl flex-col gap-4 p-5 md:p-6">
      <div>
        <h2 className="font-headline text-headline-md">Your password</h2>
        <p className="font-mono text-label-sm text-on-surface-variant">{me?.email}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field label="Current password">
          <input className="input" type="password" required autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} />
        </Field>
        <Field label="New password" hint="Minimum 8 characters">
          <input className="input" type="password" required minLength={8} autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} />
        </Field>
        <Field label="Confirm new password">
          <input className="input" type="password" required autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
        </Field>
      </div>
      <button className="btn-secondary self-start" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
    </form>
  );
}
