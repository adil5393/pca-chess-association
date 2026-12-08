import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Field } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") ?? "";
  const invite = params.get("invite") === "1";
  const [pw, setPw] = useState({ next: "", confirm: "" });
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pw.next !== pw.confirm) return toast.error("Passwords do not match");
    setBusy(true);
    try {
      await api.post("/auth/reset-password", { token, new_password: pw.next });
      toast.success(invite ? "Password set. Please sign in." : "Password updated. Please sign in.");
      navigate("/login");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 rounded border border-outline-subtle bg-surface p-8">
      <div className="border-b border-outline-subtle pb-4">
        <p className="eyebrow mb-1">{invite ? "Welcome to the PCA portal" : "Account recovery"}</p>
        <h1 className="font-headline text-headline-lg">{invite ? "Set your password" : "Choose a new password"}</h1>
      </div>
      {token ? (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="New password" hint="Minimum 8 characters">
            <input className="input" type="password" required minLength={8} autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          </Field>
          <Field label="Confirm new password">
            <input className="input" type="password" required autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          </Field>
          <button className="btn-primary w-full" disabled={busy}>{invite ? "Set password" : "Update password"}</button>
        </form>
      ) : (
        <p className="font-body text-body-md text-on-surface-variant">
          This link is incomplete. <Link to="/login" className="link">Request a new one</Link>.
        </p>
      )}
    </div>
  );
}
