import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Field } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { homeFor, useAuth } from "@/lib/auth";
import type { Me } from "@/lib/types";

export default function Login() {
  const { me, setMe } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (me) return <Navigate to={homeFor(me)} replace />;

  async function login(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post<Me>("/auth/login", { email, password });
      setMe(data);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from.startsWith(data.role === "admin" ? "/admin" : "/school") ? from : homeFor(data));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function requestReset(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/auth/forgot-password", { email });
      setSent(true);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 rounded border border-outline-subtle bg-surface p-8">
      {mode === "login" ? (
        <>
          <div className="border-b border-outline-subtle pb-4">
            <p className="eyebrow mb-1">School portal</p>
            <h1 className="font-headline text-headline-lg">Coordinator sign in</h1>
          </div>
          <form onSubmit={login} className="flex flex-col gap-4">
            <Field label="Email address">
              <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center justify-between">
                <span className="field-label">Password</span>
                <button type="button" className="link" onClick={() => { setMode("forgot"); setSent(false); }}>Forgot password?</button>
              </span>
              <input className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <button className="btn-primary mt-2 w-full" disabled={busy}>Sign in</button>
          </form>
          <p className="border-t border-outline-subtle pt-4 font-body text-body-md text-on-surface-variant">
            New school? <Link to="/register" className="font-medium text-primary hover:underline">Register your school</Link>
          </p>
        </>
      ) : (
        <>
          <div className="border-b border-outline-subtle pb-4">
            <p className="eyebrow mb-1">Account recovery</p>
            <h1 className="font-headline text-headline-lg">Reset password</h1>
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            Enter your registered email. We'll send you a one-time reset link, valid for one hour.
          </p>
          <form onSubmit={requestReset} className="flex flex-col gap-4">
            <Field label="Registered email">
              <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <button className="btn-green w-full" disabled={busy || sent}>Send reset link</button>
            {sent && (
              <p className="font-mono text-label-sm text-success">
                If that email is registered, a reset link is on its way. Check your inbox.
              </p>
            )}
          </form>
          <button type="button" className="self-start font-body text-label-lg text-on-surface-variant hover:text-on-surface" onClick={() => setMode("login")}>
            ← Back to sign in
          </button>
        </>
      )}
    </div>
  );
}
