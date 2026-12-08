import clsx from "clsx";
import { photoUrl } from "@/lib/format";

/** Square player thumbnail, or initials on a light square when there is no photo. */
export function PlayerPhoto({
  student, size = "sm",
}: { student: { id: number; full_name: string; has_photo: boolean; photo_v?: string | null }; size?: "sm" | "lg" }) {
  const url = photoUrl(student);
  const box = size === "lg" ? "h-28 w-28 text-headline-md" : "h-9 w-9 text-label-sm";
  const initials = student.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <span className={clsx("flex shrink-0 items-center justify-center overflow-hidden rounded-sm border border-outline-subtle bg-surface-container font-mono text-on-surface-variant", box)}>
      {url ? <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" /> : initials}
    </span>
  );
}
