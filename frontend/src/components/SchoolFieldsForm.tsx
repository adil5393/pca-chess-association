import type { SchoolFields } from "@/lib/types";
import { useMeta } from "@/lib/useMeta";
import { Field } from "./ui";

export const emptySchool: SchoolFields = {
  name: "", board: null, affiliation_no: null, address: null, block: null,
  principal_name: null, principal_phone: null, contact_name: "", contact_phone: "",
};

const REQUIRED = new Set<keyof SchoolFields>(["name", "contact_name", "contact_phone"]);

export function useSchoolSetter(value: SchoolFields, onChange: (v: SchoolFields) => void) {
  return (k: keyof SchoolFields) => (e: { target: { value: string } }) =>
    onChange({ ...value, [k]: e.target.value || (REQUIRED.has(k) ? "" : null) });
}

/** Name, board, affiliation, tehsil, address. */
export function SchoolDetailsFields({ value, onChange, locked = false }: {
  value: SchoolFields; onChange: (v: SchoolFields) => void; locked?: boolean;
}) {
  const meta = useMeta();
  const set = useSchoolSetter(value, onChange);
  const hint = locked ? "Locked after approval" : undefined;
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <Field label="Full school name" className="md:col-span-2" hint={hint}>
        <input className="input" required disabled={locked} value={value.name} onChange={set("name")} />
      </Field>
      <Field label="Education board">
        <select className="input" required disabled={locked} value={value.board ?? ""} onChange={set("board")}>
          <option value="">Select…</option>
          {meta?.boards.map((b) => <option key={b}>{b}</option>)}
        </select>
      </Field>
      <Field label="Board affiliation number">
        <input className="input-mono" disabled={locked} value={value.affiliation_no ?? ""} onChange={set("affiliation_no")} />
      </Field>
      <Field label="Block / Tehsil">
        <select className="input" required disabled={locked} value={value.block ?? ""} onChange={set("block")}>
          <option value="">Select…</option>
          {meta?.tehsils.map((t) => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <div className="hidden md:block" />
      <Field label="School postal address" className="md:col-span-2">
        <textarea className="input" rows={2} value={value.address ?? ""} onChange={set("address")} />
      </Field>
    </div>
  );
}

/** Principal and chess coordinator. */
export function SchoolContactFields({ value, onChange }: { value: SchoolFields; onChange: (v: SchoolFields) => void }) {
  const set = useSchoolSetter(value, onChange);
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <Field label="Principal name">
        <input className="input" value={value.principal_name ?? ""} onChange={set("principal_name")} />
      </Field>
      <Field label="Principal phone" optional>
        <input className="input-mono" type="tel" inputMode="tel" value={value.principal_phone ?? ""} onChange={set("principal_phone")} />
      </Field>
      <Field label="Chess coordinator name">
        <input className="input" required value={value.contact_name} onChange={set("contact_name")} />
      </Field>
      <Field label="Coordinator phone" hint="10-digit mobile">
        <input className="input-mono" required type="tel" inputMode="tel" value={value.contact_phone} onChange={set("contact_phone")} />
      </Field>
    </div>
  );
}
