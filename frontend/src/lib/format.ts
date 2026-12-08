/** Formatting helpers shared by every page. */
export function formatDate(iso: string | null | undefined) {
  if (!iso) return "";
  // Date-only strings (YYYY-MM-DD) are parsed as local dates to avoid an off-by-one in IST.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/** 7 -> "07", matching the ledger-style numbers in the design. */
export function pad2(n: number | undefined | null) {
  return String(n ?? 0).padStart(2, "0");
}

export function formatPhone(p: string | null | undefined) {
  if (!p) return "";
  // Non-breaking spaces keep the number on one line.
  return p.length === 10 ? `+91\u00a0${p.slice(0, 5)}\u00a0${p.slice(5)}` : p;
}

export function seasonLabel(year: number) {
  return `${year}–${String((year + 1) % 100).padStart(2, "0")}`;
}

/** Same rule as backend/app/categories.py: U-X if under X on 1 January of the season year. */
export function ageCategory(dob: string, seasonYear: number): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const [y, m, d] = dob.split("-").map(Number);
  const age = seasonYear - y - (m > 1 || d > 1 ? 1 : 0);
  for (const limit of [7, 9, 11, 13, 15, 17, 19]) if (age < limit) return `U-${limit}`;
  return null;
}

export function photoUrl(student: { id: number; has_photo: boolean; photo_v?: string | null }) {
  return student.has_photo ? `/api/photos/students/${student.id}?v=${student.photo_v ?? ""}` : null;
}
