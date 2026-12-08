import { Link, Outlet } from "react-router-dom";
import { homeFor, useAuth } from "@/lib/auth";
import { useMeta } from "@/lib/useMeta";
import { Logo } from "./icons";

export function PublicHeader() {
  const { me } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b border-outline-subtle bg-surface">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-6 py-4">
        <Link to="/" className="flex items-center gap-3">
          <Logo />
          <div>
            <span className="block font-headline text-title-md text-on-surface">Pratapgarh Chess Association</span>
            <span className="eyebrow block">Uttar Pradesh</span>
          </div>
        </Link>
        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          <a href="/#how-it-works" className="font-body text-label-lg text-on-surface-variant transition-colors duration-state-change hover:text-on-surface">How it works</a>
          <a href="/#about" className="font-body text-label-lg text-on-surface-variant transition-colors duration-state-change hover:text-on-surface">About PCA</a>
        </nav>
        <div className="flex items-center gap-3">
          {me ? (
            <Link to={homeFor(me)} className="btn-primary px-4 py-2">My dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn-secondary hidden px-4 py-2 sm:inline-flex">School login</Link>
              <Link to="/register" className="btn-primary px-4 py-2">Register your school</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  const meta = useMeta();
  return (
    <footer className="border-t border-outline bg-dark-surface text-on-dark-surface">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-6 py-10 md:grid-cols-3">
        <div>
          <p className="mb-2 font-headline text-headline-md">Pratapgarh Chess Association</p>
          <p className="font-body text-body-md text-on-dark-surface/75">Pratapgarh, Uttar Pradesh</p>
        </div>
        <div>
          <p className="mb-2 font-mono text-label-sm uppercase text-accent">Secretariat contact</p>
          {meta?.office_email && (
            <a href={`mailto:${meta.office_email}`} className="font-mono text-mono-md text-on-dark-surface/90 hover:text-accent">
              {meta.office_email}
            </a>
          )}
        </div>
        <div>
          <p className="mb-2 font-mono text-label-sm uppercase text-accent">Portals</p>
          <div className="flex flex-col gap-1.5">
            <Link to="/register" className="font-body text-label-lg text-on-dark-surface/90 hover:text-accent">Register a school</Link>
            <Link to="/login" className="font-body text-label-lg text-on-dark-surface/90 hover:text-accent">School coordinator login</Link>
            <Link to="/login" className="font-body text-label-lg text-on-dark-surface/90 hover:text-accent">Association admin portal</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

/** Landing page: full header and footer. */
export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="flex-1"><Outlet /></main>
      <PublicFooter />
    </div>
  );
}

/** Register, login, reset: a quiet header with one link on the right. */
export function AuthLayout({ aside }: { aside?: { to: string; label: string } }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-outline-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-3">
            <Logo size="sm" />
            <span className="font-headline text-title-md text-on-surface">Pratapgarh Chess Association</span>
          </Link>
          {aside && (
            <Link to={aside.to} className="hidden font-body text-label-lg text-on-surface-variant hover:text-on-surface sm:inline">
              {aside.label}
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10 md:py-14"><Outlet /></main>
    </div>
  );
}
