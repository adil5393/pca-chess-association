import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SchoolContactFields, SchoolDetailsFields } from "@/components/SchoolFieldsForm";
import { Dl, Field, PageHeader, PageSkeleton, Panel, StatusBadge } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatPhone } from "@/lib/format";
import type { School, SchoolFields } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";

export default function SchoolProfile() {
  const { me, refresh } = useAuth();
  const meta = useMeta();
  const [school, setSchool] = useState<School | null>(null);
  const [form, setForm] = useState<SchoolFields | null>(null);
  const [editingContacts, setEditingContacts] = useState(false);
  const [pw, setPw] = useState({ current_password: "", new_password: "" });

  useEffect(() => {
    api.get<School>("/school/profile").then((r) => { setSchool(r.data); setForm(r.data); });
  }, []);

  if (!school || !form) return <PageSkeleton />;
  const approved = school.status === "approved";

  async function save(e: FormEvent) {
    e.preventDefault();
    const wasRejected = school!.status === "rejected";
    try {
      const { data } = await api.put<School>("/school/profile", form);
      setSchool(data);
      setForm(data);
      setEditingContacts(false);
      await refresh();
      toast.success(wasRejected ? "Details updated and resubmitted for approval" : "Saved");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    try {
      await api.post("/auth/change-password", pw);
      setPw({ current_password: "", new_password: "" });
      toast.success("Password changed");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader eyebrow={approved ? "Read-only verified record" : school.app_ref} title="School profile" actions={<StatusBadge status={school.status} />} />

      {approved ? (
        <>
          <div className="rounded-sm border border-outline-subtle bg-surface-container p-4 font-body text-body-md">
            <span className="font-medium">Need to change verified details?</span>{" "}
            <span className="text-on-surface-variant">
              School name, board, affiliation number and tehsil are locked after approval.
              {meta?.office_email ? <> Email <a className="link" href={`mailto:${meta.office_email}`}>{meta.office_email}</a> with supporting documents.</> : " Contact the association."}
            </span>
          </div>

          <Panel title="Institution & affiliation" aside={<span className="eyebrow">Locked after approval</span>}>
            <div className="p-5">
              <Dl items={[
                ["School name", school.name],
                ["PCA school code", <span className="font-mono">{school.code}</span>],
                ["Board & affiliation no.", [school.board, school.affiliation_no].filter(Boolean).join(" · ")],
                ["Tehsil / block", school.block && `${school.block}, ${school.district}`],
                ["Address", school.address],
              ]} />
            </div>
          </Panel>

          <Panel title="Authorised contacts" aside={!editingContacts && <button className="link" onClick={() => setEditingContacts(true)}>Edit contacts</button>}>
            <div className="p-5">
              {editingContacts ? (
                <form onSubmit={save} className="flex flex-col gap-5">
                  <SchoolContactFields value={form} onChange={setForm} />
                  <div className="flex justify-end gap-3">
                    <button type="button" className="btn-secondary" onClick={() => { setForm(school); setEditingContacts(false); }}>Cancel</button>
                    <button className="btn-primary">Save contacts</button>
                  </div>
                </form>
              ) : (
                <Dl cols={3} items={[
                  ["Principal", [school.principal_name, formatPhone(school.principal_phone)].filter(Boolean).join(" · ")],
                  ["Chess coordinator", `${school.contact_name} · ${formatPhone(school.contact_phone)}`],
                  ["Login email", me?.email],
                ]} />
              )}
            </div>
          </Panel>
        </>
      ) : (
        <form onSubmit={save} className="flex flex-col gap-6">
          {school.status === "rejected" && (
            <div className="rounded-sm border border-error/40 bg-surface-container p-4 font-body text-body-md">
              <span className="font-medium text-error">Not approved:</span> {school.rejection_reason}. Correct your details below and save to resubmit.
            </div>
          )}
          <Panel title="School details"><div className="p-5"><SchoolDetailsFields value={form} onChange={setForm} /></div></Panel>
          <Panel title="Principal & chess coordinator"><div className="p-5"><SchoolContactFields value={form} onChange={setForm} /></div></Panel>
          <div className="flex justify-end">
            <button className="btn-primary">{school.status === "rejected" ? "Save and resubmit" : "Save changes"}</button>
          </div>
        </form>
      )}

      <Panel title="Change password">
        <form onSubmit={changePassword} className="flex flex-col gap-5 p-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Field label="Current password">
              <input className="input" type="password" required autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} />
            </Field>
            <Field label="New password" hint="Minimum 8 characters">
              <input className="input" type="password" required minLength={8} autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end"><button className="btn-secondary">Update password</button></div>
        </form>
      </Panel>
    </>
  );
}
