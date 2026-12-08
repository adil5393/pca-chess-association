import clsx from "clsx";
import { useRef, useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { KnightMove } from "@/components/icons";
import { SchoolContactFields, SchoolDetailsFields, emptySchool } from "@/components/SchoolFieldsForm";
import { Dl, Field } from "@/components/ui";
import { api, errorField, errorMessage } from "@/lib/api";
import { homeFor, useAuth } from "@/lib/auth";
import { formatPhone, seasonLabel } from "@/lib/format";
import type { Me } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";

// The knight's tour through the form: a1 -> b3 -> c5 -> d7.
const STEPS = [
  { square: "a1", label: "Account", title: "Portal account credentials" },
  { square: "b3", label: "School details", title: "School details" },
  { square: "c5", label: "Contacts", title: "Principal & chess coordinator" },
  { square: "d7", label: "Review", title: "Review & submit" },
];
const FIELD_STEP: Record<string, number> = {
  email: 0, password: 0, name: 1, board: 1, affiliation_no: 1, block: 1, address: 1,
  principal_name: 2, principal_phone: 2, contact_name: 2, contact_phone: 2,
};

export default function Register() {
  const { me, setMe } = useAuth();
  const meta = useMeta();
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [account, setAccount] = useState({ email: "", password: "", confirm: "" });
  const [school, setSchool] = useState(emptySchool);
  const [busy, setBusy] = useState(false);

  if (me) return <Navigate to={homeFor(me)} replace />;

  function go(to: number) {
    setStep(to);
    setReached((r) => Math.max(r, to));
    window.scrollTo({ top: 0 });
  }

  async function next(e: FormEvent) {
    e.preventDefault();
    if (step === 0 && account.password !== account.confirm) return toast.error("Passwords do not match");
    if (step < 3) return go(step + 1);
    setBusy(true);
    try {
      const { data } = await api.post<Me>("/auth/register-school", { email: account.email, password: account.password, ...school });
      setMe(data);
      navigate("/registered");
    } catch (err) {
      toast.error(errorMessage(err));
      const field = errorField(err);
      if (field && field in FIELD_STEP) go(FIELD_STEP[field]);
    } finally {
      setBusy(false);
    }
  }

  const current = STEPS[step];
  return (
    <>
      <div className="mb-8">
        <p className="eyebrow mb-2">School affiliation{meta && ` · ${seasonLabel(meta.season_year)}`}</p>
        <h1 className="font-headline text-headline-lg">Register your school</h1>
      </div>

      <nav aria-label="Registration steps" className="mb-10 rounded border border-outline-subtle bg-surface-container p-5">
        <ol className="relative grid grid-cols-4 items-center gap-2">
          {STEPS.map((s, i) => (
            <li key={s.square} className="relative flex flex-col gap-1.5">
              {i > 0 && <KnightMove className="absolute -left-5 top-1 hidden h-5 w-5 text-outline sm:block" />}
              <button type="button" disabled={i > reached} onClick={() => go(i)} className="flex items-center gap-2 text-left disabled:cursor-default">
                <span className={clsx(
                  "flex h-7 w-7 items-center justify-center rounded-sm border font-mono text-label-sm",
                  i === step ? "border-primary bg-primary text-on-primary"
                    : i <= reached ? "border-outline bg-surface text-on-surface" : "border-outline-subtle bg-surface text-on-surface-variant",
                )}>{s.square}</span>
                <span className={clsx("hidden font-body text-label-lg sm:inline", i === step ? "text-on-surface" : "text-on-surface-variant")}>{s.label}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <form ref={formRef} onSubmit={next} className="card flex flex-col gap-6 p-6 md:p-8">
        <div className="border-b border-outline-subtle pb-4">
          <p className="eyebrow mb-1">Step {step + 1} of 4 · Square {current.square}</p>
          <h2 className="font-headline text-headline-md">{current.title}</h2>
        </div>

        {step === 0 && (
          <div className="grid grid-cols-1 gap-5">
            <Field label="Official school or coordinator email" hint="Approval notices are sent here">
              <input className="input" type="email" required autoComplete="email" value={account.email}
                onChange={(e) => setAccount({ ...account, email: e.target.value })} />
            </Field>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Field label="Create password" hint="Minimum 8 characters">
                <input className="input" type="password" required minLength={8} autoComplete="new-password" value={account.password}
                  onChange={(e) => setAccount({ ...account, password: e.target.value })} />
              </Field>
              <Field label="Confirm password">
                <input className="input" type="password" required autoComplete="new-password" value={account.confirm}
                  onChange={(e) => setAccount({ ...account, confirm: e.target.value })} />
              </Field>
            </div>
          </div>
        )}
        {step === 1 && <SchoolDetailsFields value={school} onChange={setSchool} />}
        {step === 2 && <SchoolContactFields value={school} onChange={setSchool} />}
        {step === 3 && (
          <div className="rounded-sm border border-outline-subtle bg-surface-container p-5">
            <Dl cols={2} items={[
              ["School", school.name],
              ["Board & affiliation", [school.board, school.affiliation_no].filter(Boolean).join(" · ")],
              ["Tehsil / block", school.block && `${school.block}, Pratapgarh`],
              ["Address", school.address],
              ["Principal", [school.principal_name, formatPhone(school.principal_phone)].filter(Boolean).join(" · ")],
              ["Chess coordinator", `${school.contact_name} (${formatPhone(school.contact_phone)})`],
              ["Login email", account.email],
            ]} />
          </div>
        )}

        <div className={clsx("flex border-t border-outline-subtle pt-4", step > 0 ? "justify-between" : "justify-end")}>
          {step > 0 && <button type="button" className="btn-secondary" onClick={() => go(step - 1)}>Back</button>}
          <button className="btn-primary" disabled={busy}>
            {["Continue to school details", "Continue to contacts", "Review application", "Submit school application"][step]}
          </button>
        </div>
      </form>
    </>
  );
}
