import { Plus, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader, PageSkeleton } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { ageCategory } from "@/lib/format";
import type { Student, StudentFields } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";

type Row = StudentFields & { key: number };
type RowErrors = Partial<Record<keyof StudentFields, string>>;

let nextKey = 1;
const blank = (): Row => ({
  key: nextKey++, full_name: "", gender: "", date_of_birth: "", student_class: null,
  guardian_name: null, guardian_phone: null, fide_id: null, aicf_id: null,
});
const isBlank = (r: Row) =>
  !r.full_name.trim() && !r.gender && !r.date_of_birth && !r.student_class && !r.guardian_name && !r.guardian_phone;

// One grid for the header and every row on wide screens; rows stack as cards below lg.
const GRID = "lg:grid lg:grid-cols-[1.75rem_minmax(10rem,2fr)_6.5rem_9.75rem_6.5rem_minmax(8rem,1.4fr)_8.5rem_4.25rem_2rem] lg:items-start lg:gap-2";
const OPTIONAL = new Set<keyof StudentFields>(["student_class", "guardian_name", "guardian_phone", "fide_id", "aicf_id"]);

export default function AddPlayers() {
  const navigate = useNavigate();
  const meta = useMeta();
  const [have, setHave] = useState<number | null>(null);
  const [rows, setRows] = useState<Row[]>(() => [blank()]);
  const [errors, setErrors] = useState<Record<number, RowErrors>>({});
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const focusKey = useRef<number | null>(null);

  useEffect(() => {
    api.get<Student[]>("/school/students").then((r) => setHave(r.data.length));
  }, []);
  useEffect(() => {
    if (focusKey.current == null) return;
    document.querySelector<HTMLInputElement>(`[data-row="${focusKey.current}"] input`)?.focus();
    focusKey.current = null;
  }, [rows]);

  if (!meta || have == null) return <PageSkeleton />;
  const cap = meta.max_players;
  const left = cap - have;
  const full = rows.length >= left;

  function update(key: number, k: keyof StudentFields, value: string) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [k]: value || (OPTIONAL.has(k) ? null : "") } : r)));
    setErrors((es) => (es[key]?.[k] ? { ...es, [key]: { ...es[key], [k]: undefined } } : es));
  }
  function addRow() {
    if (full) return toast.error(`Your school can register ${cap} players; ${left} place${left === 1 ? "" : "s"} left.`);
    const r = blank();
    focusKey.current = r.key;
    setRows((rs) => [...rs, r]);
  }
  function removeRow(key: number) {
    setRows((rs) => (rs.length === 1 ? [blank()] : rs.filter((r) => r.key !== key)));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const filled = rows.filter((r) => !isBlank(r));
    if (!filled.length) return toast.error("Fill in at least one player");
    const missing: Record<number, RowErrors> = {};
    for (const r of filled) {
      const e: RowErrors = {};
      if (r.full_name.trim().length < 2) e.full_name = "Required";
      if (!r.gender) e.gender = "Required";
      if (!r.date_of_birth) e.date_of_birth = "Required";
      if (Object.keys(e).length) missing[r.key] = e;
    }
    if (Object.keys(missing).length) {
      setErrors(missing);
      const n = rows.findIndex((r) => missing[r.key]) + 1;
      return toast.error(`Row ${n}: name, gender and date of birth are required`);
    }
    setBusy(true);
    try {
      const players = filled.map(({ key: _key, ...p }) => p);
      const { data } = await api.post<Student[]>("/school/students/bulk", { players, consent });
      toast.success(data.length === 1 ? `Player added · ${data[0].reg_no}` : `${data.length} players added`);
      navigate("/school/players");
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: unknown } } }).response?.data?.detail;
      if (Array.isArray(detail)) {
        const next: Record<number, RowErrors> = {};
        for (const d of detail as { loc?: (string | number)[]; msg?: string }[]) {
          const [, , i, field] = d.loc ?? [];
          if (typeof i === "number" && typeof field === "string" && filled[i]) {
            (next[filled[i].key] ??= {})[field as keyof StudentFields] = (d.msg ?? "Invalid").replace(/^Value error, /, "");
          }
        }
        setErrors(next);
        const firstRow = Object.keys(next).length ? rows.findIndex((r) => next[r.key]) + 1 : 0;
        toast.error(firstRow ? `Check row ${firstRow}: ${Object.values(next[rows[firstRow - 1].key])[0]}` : errorMessage(err));
      } else {
        toast.error(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  const filledCount = rows.filter((r) => !isBlank(r)).length;

  if (left <= 0) {
    return (
      <>
        <PageHeader eyebrow={`Player registration · ${have} of ${cap} places used`} title="Add players" />
        <div className="card max-w-2xl p-6 font-body text-body-md">
          Your school has registered the maximum of {cap} players. Remove a player to free a place, or contact the
          association{meta.office_email && <> at <a className="link" href={`mailto:${meta.office_email}`}>{meta.office_email}</a></>} if you need more.
          <div className="pt-4"><Link to="/school/players" className="btn-secondary">Back to players</Link></div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={`Player registration · ${have + filledCount} of ${cap} places`}
        title="Add players"
        actions={<Link to="/school/players" className="font-body text-label-lg text-on-surface-variant hover:text-on-surface">← Back to players</Link>}
      />
      <form onSubmit={submit} className="card flex flex-col gap-5 p-4 md:p-6">
        <p className="font-body text-body-md text-on-surface-variant">
          One player per row. Name, gender and date of birth are required. Photos, FIDE and AICF IDs can be added
          afterwards from each player's page.
        </p>

        <div className={`hidden border-b border-outline-subtle pb-2 ${GRID}`}>
          {["#", "Full name", "Gender", "Date of birth", "Class", "Guardian name", "Guardian mobile", "Cat.", ""].map((h, i) => (
            <span key={i} className="eyebrow">{h}</span>
          ))}
        </div>

        <div className="flex flex-col gap-4 lg:gap-2">
          {rows.map((r, i) => {
            const err = errors[r.key] ?? {};
            const cat = r.date_of_birth ? ageCategory(r.date_of_birth, meta.season_year) ?? "Over" : "—";
            const cls = (k: keyof StudentFields, base = "input") => `${base} py-2 ${err[k] ? "border-error ring-1 ring-error" : ""}`;
            return (
              <div key={r.key} data-row={r.key}
                className={`grid grid-cols-2 gap-3 rounded-sm border border-outline-subtle p-3 lg:rounded-none lg:border-0 lg:p-0 ${GRID}`}>
                <div className="col-span-2 flex items-center justify-between lg:col-span-1 lg:block lg:pt-2.5">
                  <span className="font-mono text-mono-md text-on-surface-variant">{String(i + 1).padStart(2, "0")}</span>
                  <button type="button" onClick={() => removeRow(r.key)} className="p-1 text-on-surface-variant hover:text-error lg:hidden" aria-label={`Remove row ${i + 1}`}><X size={16} /></button>
                </div>
                <Cell label="Full name" error={err.full_name} className="col-span-2 lg:col-span-1">
                  <input className={cls("full_name")} value={r.full_name} onChange={(e) => update(r.key, "full_name", e.target.value)} placeholder="Student full name" />
                </Cell>
                <Cell label="Gender" error={err.gender}>
                  <select className={cls("gender")} value={r.gender} onChange={(e) => update(r.key, "gender", e.target.value)}>
                    <option value="">—</option>
                    {meta.genders.map((g) => <option key={g}>{g}</option>)}
                  </select>
                </Cell>
                <Cell label="Date of birth" error={err.date_of_birth}>
                  <input type="date" className={cls("date_of_birth", "input-mono")} value={r.date_of_birth} onChange={(e) => update(r.key, "date_of_birth", e.target.value)} />
                </Cell>
                <Cell label="Class" error={err.student_class}>
                  <select className={cls("student_class")} value={r.student_class ?? ""} onChange={(e) => update(r.key, "student_class", e.target.value)}>
                    <option value="">—</option>
                    {meta.classes.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Cell>
                <Cell label="Guardian name" error={err.guardian_name}>
                  <input className={cls("guardian_name")} value={r.guardian_name ?? ""} onChange={(e) => update(r.key, "guardian_name", e.target.value)} />
                </Cell>
                <Cell label="Guardian mobile" error={err.guardian_phone} className="col-span-2 sm:col-span-1">
                  <input type="tel" inputMode="tel" className={cls("guardian_phone", "input-mono")} value={r.guardian_phone ?? ""} onChange={(e) => update(r.key, "guardian_phone", e.target.value)} />
                </Cell>
                <div className="flex items-center gap-2 lg:block lg:pt-2.5">
                  <span className="eyebrow lg:hidden">Category</span>
                  <span className="font-mono text-mono-md font-medium">{cat}</span>
                </div>
                <button type="button" onClick={() => removeRow(r.key)} className="hidden p-2 text-on-surface-variant hover:text-error lg:block" aria-label={`Remove row ${i + 1}`}><X size={16} /></button>
              </div>
            );
          })}
        </div>

        <button type="button" onClick={addRow} disabled={full}
          className="flex items-center justify-center gap-2 rounded-sm border border-dashed border-outline py-2.5 font-body text-label-lg text-on-surface-variant hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50">
          <Plus size={16} />
          {full ? `Limit reached · ${cap} players per school` : "Add another player"}
        </button>

        <div className="flex flex-col gap-5 border-t border-outline-subtle pt-5">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-4 w-4 rounded-sm border-outline-subtle accent-primary" />
            <span className="font-body text-body-md">
              I confirm that each student's date of birth matches official school admission records and parent/guardian
              consent has been obtained for district tournament participation.
            </span>
          </label>
          <div className="flex items-center justify-end gap-3">
            <Link to="/school/players" className="btn-secondary">Cancel</Link>
            <button className="btn-green" disabled={busy || !filledCount}>
              {busy ? "Saving…" : filledCount > 1 ? `Register ${filledCount} players` : "Register player"}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}

function Cell({ label, error, className = "", children }: { label: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className="field-label lg:hidden">{label}</span>
      {children}
      {error && <span className="font-body text-label-sm text-error">{error}</span>}
    </label>
  );
}
