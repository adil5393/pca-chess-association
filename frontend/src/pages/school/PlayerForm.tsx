import { Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { PhotoCropper } from "@/components/PhotoCropper";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { Field, PageHeader, PageSkeleton } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { ageCategory } from "@/lib/format";
import type { Student, StudentFields } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";

const empty: StudentFields = {
  full_name: "", gender: "", date_of_birth: "", student_class: null,
  guardian_name: null, guardian_phone: null, fide_id: null, aicf_id: null,
};
const REQUIRED = new Set<keyof StudentFields>(["full_name", "gender", "date_of_birth"]);

export default function PlayerForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const meta = useMeta();
  const [student, setStudent] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentFields | null>(id ? null : empty);
  const [consent, setConsent] = useState(false);
  const [rawPhoto, setRawPhoto] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.get<Student>(`/school/students/${id}`).then((r) => {
      setStudent(r.data);
      setForm(r.data);
      setConsent(!!r.data.consent_at);
    }).catch(() => navigate("/school/players", { replace: true }));
  }, [id, navigate]);

  if (!form || !meta) return <PageSkeleton />;
  const set = (k: keyof StudentFields) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value || (REQUIRED.has(k) ? "" : null) });
  const category = form.date_of_birth ? ageCategory(form.date_of_birth, meta.season_year) : null;

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return toast.error("Choose a JPG or PNG image");
    if (file.size > 10 * 1024 * 1024) return toast.error("That image is too large");
    setRawPhoto(URL.createObjectURL(file));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = { ...form, consent };
      const saved = id
        ? (await api.put<Student>(`/school/students/${id}`, payload)).data
        : (await api.post<Student>("/school/students", payload)).data;
      if (photo) {
        const fd = new FormData();
        fd.append("file", photo.blob, "photo.jpg");
        try {
          await api.put(`/school/students/${saved.id}/photo`, fd);
        } catch (err) {
          toast.error(`Player saved, but the photo failed: ${errorMessage(err)}`);
          navigate(`/school/players/${saved.id}`, { replace: true });
          return;
        }
      }
      toast.success(id ? "Player updated" : `Player added · ${saved.reg_no}`);
      navigate("/school/players");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow={student ? `Player record · ${student.reg_no}` : `Player registration · PCA-${meta.season_year % 100}`}
        title={id ? "Edit player" : "Add student player"}
        actions={<Link to="/school/players" className="font-body text-label-lg text-on-surface-variant hover:text-on-surface">← Back to players</Link>}
      />
      <form onSubmit={submit} className="card flex max-w-4xl flex-col gap-8 p-5 md:p-8">
        <section className="flex flex-col items-start gap-6 border-b border-outline-subtle pb-6 sm:flex-row sm:items-center">
          <div className="relative">
            {photo ? (
              <img src={photo.url} alt="" className="h-28 w-28 rounded-sm border border-outline object-cover" />
            ) : student ? (
              <PlayerPhoto student={student} size="lg" />
            ) : (
              <span className="flex h-28 w-28 items-center justify-center rounded-sm border border-dashed border-outline bg-surface-container font-mono text-label-sm text-on-surface-variant">No photo</span>
            )}
            <span className="absolute bottom-1 right-1 bg-dark-surface/80 px-1.5 py-0.5 font-mono text-label-sm text-on-dark-surface">1:1</span>
          </div>
          <div className="flex flex-col gap-2">
            <h2 className="font-headline text-headline-md">Player photograph</h2>
            <p className="font-body text-body-md text-on-surface-variant">Square passport-style portrait in school uniform (JPG or PNG).</p>
            <div className="flex items-center gap-3 pt-1">
              <label className="btn-secondary cursor-pointer px-4 py-2">
                {photo || student?.has_photo ? "Replace photo" : "Upload & crop photo"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickFile} />
              </label>
              {photo && <button type="button" className="p-2 text-on-surface-variant hover:text-error" onClick={() => setPhoto(null)} aria-label="Discard new photo"><Trash2 size={16} /></button>}
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field label="Student full name" className="md:col-span-2">
            <input className="input" required value={form.full_name} onChange={set("full_name")} />
          </Field>
          <Field label="Gender">
            <select className="input" required value={form.gender} onChange={set("gender")}>
              <option value="">Select…</option>
              {meta.genders.map((g) => <option key={g}>{g}</option>)}
            </select>
          </Field>
          <Field label="Class / Grade">
            <select className="input" value={form.student_class ?? ""} onChange={set("student_class")}>
              <option value="">Select…</option>
              {meta.classes.map((c) => <option key={c} value={c}>Class {c}</option>)}
            </select>
          </Field>
          <Field label="Date of birth">
            <input className="input-mono" type="date" required value={form.date_of_birth} onChange={set("date_of_birth")} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="field-label">Assigned age category</span>
            <div className="flex items-center justify-between rounded-sm border border-outline-subtle bg-surface-container px-3.5 py-2.5">
              <span className="font-mono text-mono-md font-medium">
                {category ? `${category} (Born ${form.date_of_birth.slice(0, 4)})` : form.date_of_birth ? "Over age" : "—"}
              </span>
              <span className="eyebrow">Auto</span>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 border-t border-outline-subtle pt-6 md:grid-cols-2">
          <Field label="Parent / Guardian name">
            <input className="input" value={form.guardian_name ?? ""} onChange={set("guardian_name")} />
          </Field>
          <Field label="Guardian mobile">
            <input className="input-mono" type="tel" inputMode="tel" value={form.guardian_phone ?? ""} onChange={set("guardian_phone")} />
          </Field>
          <Field label="FIDE ID" optional>
            <input className="input-mono" placeholder="e.g. 25698412" value={form.fide_id ?? ""} onChange={set("fide_id")} />
          </Field>
          <Field label="AICF ID" optional>
            <input className="input-mono" placeholder="e.g. UP-14892" value={form.aicf_id ?? ""} onChange={set("aicf_id")} />
          </Field>
        </section>

        <section className="flex flex-col gap-6 border-t border-outline-subtle pt-6">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" required={!student?.consent_at} checked={consent} onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-4 w-4 rounded-sm border-outline-subtle accent-primary" />
            <span className="font-body text-body-md">
              I confirm that the student's date of birth matches official school admission records and parent/guardian
              consent has been obtained for district tournament participation.
            </span>
          </label>
          <div className="flex items-center justify-end gap-3">
            <Link to="/school/players" className="btn-secondary">Cancel</Link>
            <button className="btn-green" disabled={busy}>{busy ? "Saving…" : "Save player record"}</button>
          </div>
        </section>
      </form>

      {rawPhoto && (
        <PhotoCropper
          src={rawPhoto}
          onCancel={() => { URL.revokeObjectURL(rawPhoto); setRawPhoto(null); }}
          onDone={(blob) => { URL.revokeObjectURL(rawPhoto); setRawPhoto(null); setPhoto({ blob, url: URL.createObjectURL(blob) }); }}
        />
      )}
    </>
  );
}
