import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { KingIcon, KnightIcon, PawnIcon } from "@/components/icons";
import { api } from "@/lib/api";
import { pad2, seasonLabel } from "@/lib/format";
import { useMeta } from "@/lib/useMeta";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

function Files({ dark }: { dark?: boolean }) {
  return (
    <div className={`grid grid-cols-8 border-b pb-2 ${dark ? "mb-6 border-outline/40" : "mb-8 border-outline-subtle"}`} aria-hidden>
      {FILES.map((f) => (
        <span key={f} className={`font-mono text-label-sm ${dark ? "text-center text-on-primary/70" : "text-on-surface-variant"}`}>{f}</span>
      ))}
    </div>
  );
}

interface PublicStats { schools: number; players: number; tehsils_covered: number; tehsils_total: number }

const MOVES = [
  { n: 1, tag: "School", title: "Register your school", icon: KnightIcon, tint: false,
    body: "Submit your school's affiliation details, tehsil, principal contact and designated chess coordinator." },
  { n: 2, tag: "Verification", title: "Get approved by PCA", icon: KingIcon, tint: true,
    body: "The association verifies your board affiliation and activates your school portal. You'll be notified by email." },
  { n: 3, tag: "Roster", title: "Add student players", icon: PawnIcon, tint: false,
    body: "Register players with date of birth, photo, and optional FIDE or AICF ID. Age categories are assigned automatically." },
];

export default function Home() {
  const meta = useMeta();
  const [stats, setStats] = useState<PublicStats | null>(null);
  useEffect(() => {
    api.get<PublicStats>("/public/stats").then((r) => setStats(r.data)).catch(() => {});
  }, []);
  const season = meta ? seasonLabel(meta.season_year) : "";
  const cats = meta?.categories ?? [];

  return (
    <>
      <section className="relative overflow-hidden border-b border-outline bg-primary text-on-primary">
        <div className="mx-auto max-w-7xl px-6 py-8">
          <Files dark />
          <div className="board-grid-faint relative grid grid-cols-1 items-stretch gap-8 border border-outline/40 p-6 md:p-10 lg:grid-cols-12">
            <div className="hidden flex-col justify-between border-r border-outline/40 pr-4 lg:col-span-1 lg:flex" aria-hidden>
              {[8, 7, 6, 5, 4, 3, 2, 1].map((r) => <span key={r} className="font-mono text-label-sm text-on-primary/70">{r}</span>)}
            </div>
            <div className="flex flex-col justify-center gap-6 py-4 lg:col-span-7">
              <p className="font-mono text-label-sm uppercase text-on-primary/90">Official District Registry{season && ` · Season ${season}`}</p>
              <h1 className="text-balance font-headline text-display-lg-mobile md:text-display-lg">
                Pratapgarh Chess <em className="font-normal italic">Association</em>
              </h1>
              <p className="max-w-prose text-pretty font-body text-body-md text-on-primary/90">
                The school and student player registry for Pratapgarh district, Uttar Pradesh. Built for coaches,
                principals and tournament arbiters.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link to="/register" className="btn border-surface bg-surface px-6 py-3 text-on-surface hover:bg-surface-container">Register your school</Link>
                <Link to="/login" className="btn border-outline bg-transparent px-6 py-3 text-on-primary hover:bg-on-primary/10">School login</Link>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-6 rounded-sm border border-outline/60 bg-dark-surface p-6 text-on-dark-surface lg:col-span-4">
              <div className="border-b border-outline/40 pb-4">
                <p className="mb-1 font-mono text-label-sm uppercase text-accent">District ledger</p>
                <h2 className="font-headline text-headline-md">{season ? `${season} season` : "This season"}</h2>
              </div>
              <dl className="grid grid-cols-2 gap-4">
                <div className="border-b border-outline/30 pb-3">
                  <dt className="font-mono text-label-sm uppercase text-on-dark-surface/70">Affiliated schools</dt>
                  <dd className="mt-1 font-headline text-headline-lg tabular-nums">{stats ? pad2(stats.schools) : "—"}</dd>
                </div>
                <div className="border-b border-outline/30 pb-3">
                  <dt className="font-mono text-label-sm uppercase text-on-dark-surface/70">Registered players</dt>
                  <dd className="mt-1 font-headline text-headline-lg tabular-nums">{stats ? pad2(stats.players) : "—"}</dd>
                </div>
                <div>
                  <dt className="font-mono text-label-sm uppercase text-on-dark-surface/70">Tehsils covered</dt>
                  <dd className="mt-1 font-headline text-headline-md tabular-nums">
                    {stats ? `${pad2(stats.tehsils_covered)} / ${pad2(stats.tehsils_total)}` : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-label-sm uppercase text-on-dark-surface/70">Age divisions</dt>
                  <dd className="mt-2 font-mono text-mono-md tabular-nums">{cats.length ? `${cats[0]} to ${cats[cats.length - 1]}` : "—"}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl border-b border-outline-subtle px-6 py-12 md:py-16">
        <Files />
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="eyebrow mb-2">Procedure</p>
            <h2 className="font-headline text-headline-lg">Three moves to tournament readiness</h2>
          </div>
          <p className="max-w-md font-body text-body-md text-on-surface-variant">
            Every participating school completes a one-time verification before registering its players.
          </p>
        </div>
        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
          {MOVES.map(({ n, tag, title, body, icon: Icon, tint }) => (
            <article key={n} className={`flex h-full flex-col gap-4 rounded border border-outline-subtle p-6 ${tint ? "bg-surface-container" : "bg-surface"}`}>
              <div className="flex items-center justify-between border-b border-outline-subtle pb-3">
                <span className="eyebrow">Move {n} · {tag}</span>
                <Icon />
              </div>
              <h3 className="font-headline text-headline-md">{title}</h3>
              <p className="font-body text-body-md text-on-surface-variant">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="about" className="mx-auto max-w-7xl px-6 py-12 md:py-16">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="eyebrow mb-2">About PCA</p>
            <h2 className="text-balance font-headline text-headline-lg">Stewarding scholastic chess across Pratapgarh</h2>
          </div>
          <div className="flex max-w-prose flex-col gap-4 lg:col-span-7">
            <p className="text-pretty font-body text-body-md">
              The Pratapgarh Chess Association coordinates district-level chess for CBSE, ICSE and UP Board schools
              across {meta?.tehsils.join(", ") ?? "the district's tehsils"}.
            </p>
            <p className="text-pretty font-body text-body-md text-on-surface-variant">
              Registering schools and students in one place means accurate age categories, clean pairing lists and
              transparent selection records.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
