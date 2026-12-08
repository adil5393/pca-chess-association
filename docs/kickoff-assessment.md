# Pratapgarh Chess Association: kickoff assessment

## 1. What NationalClusterWebApp actually is

**Stack (all reusable as a base):**
- Frontend: React 19 + TypeScript + Vite + Tailwind 3, react-router 7, axios, sonner toasts, lucide icons. Capacitor Android wrapper on top.
- Backend: FastAPI + SQLAlchemy 2 + Alembic + Pydantic v2 on PostgreSQL 15.
- Ops: Docker Compose (dev + prod), Nginx serving the build and proxying `/api`, GCE deployment notes, Caddy for HTTPS.

**Auth and roles:**
- One `OrganizerUser` table: bcrypt password hash, `is_admin` flag, and a `permissions` JSON of `{module: view|edit}`.
- Starlette signed-cookie session (`SessionMiddleware`), rolling 7-day expiry. Guards live in `backend/app/security.py` (`require_auth`, `require_admin`, `require_module`).
- Every account is created by an admin. There is **no self-registration, no email verification and no password reset**. Schools never log in: the public Team Portal is unlocked by a registration number.

**Data model:** about 55 tables and 75 Alembic migrations, almost all event-specific: kabaddi tournaments, rounds, pools, buckets, matches and match events, mats, accommodation (buildings, floors, rooms, beds), transport, staff shifts, duties, volunteers, officials, walkie channels, procurement, the knowledge base, contacts, and the gallery.
- `Team` is already a "school" in disguise: `school_code`, `affiliation_number`, contact name/phone/email, region.
- `Participant` is already a "student" in disguise: FK to team, name, gender, DOB, age group, class, father's name, photo, registration number.
- `Payment` is **manual offline billing**: bills, payments, refunds, PDF invoices and receipts. There is no gateway.

**Size:** `Matches.tsx` alone is 207 KB, `exports.py` 125 KB, `staff_reports.py` 109 KB. Roughly 90–95% of the code has nothing to do with the chess brief.

**Housekeeping found:** `requirements.txt` still carries Emergent scaffold leftovers (pymongo, motor, boto3, jq, black/mypy in prod deps). The repo also contains **real people's data from the other client**: `seed_new_angels_roster.py`, `seed_oxford_green_roster.py`, `seed_cluster_winners_active.py`, `data/staff.xlsx`, `attendance_sample.xlsx`, `uploads/`, `photo-originals/`.

### Reuse (port these files)
- Docker Compose, Dockerfiles, nginx.conf, the DEPLOYMENT.md approach
- `config.py`, `database.py`, Alembic setup (not the versions)
- `auth_utils.py` (bcrypt), the SessionMiddleware wiring, and the *pattern* of `security.py` (simplified to two roles)
- Frontend shell: Vite/Tailwind config, `lib/api`, the UI primitives in `components/ui`, the Login page logic, the route-guard pattern
- Photo upload + crop (`react-easy-crop`, `image_utils.py`, `face_crop.py`) for student photos
- Excel export styling (`excel_styler.py`) for admin exports
- PDF plumbing (`receipt.py` / reportlab) for receipts once Razorpay is in, and optionally `id_card.py` for player ID cards

### Strip (do not bring across)
Matches, pools, buckets, rounds, mats, kabaddi scoring, live WebSocket scores, accommodation, transport, staff/volunteers/officials/duties/shifts, procurement, knowledge base, contacts and walkie channels, CBSE scrapers, Google Sheet imports, the Capacitor app, every seed file, all uploads, the 75 migrations, and the existing visual design.

## 2. Branch or separate project?

**Separate repo.** Copy the skeleton above into a fresh repo with a fresh git history. Do not branch.

- **The data from the other client.** The current history contains real student rosters, staff sheets and photos. A branch carries all of it. If this association ever gets repo access, or another developer joins, that data goes with it. A fresh repo starts clean.
- **The migrations can't be reused anyway.** 75 Alembic versions chain through kabaddi, accommodation and staff tables. You would delete them and start a new initial migration, which is a fresh project in all but name.
- **A branch would never merge back.** The two apps share nothing after week one, so a branch is only a long-lived fork that clutters the other client's repo, which already has 10 branches.
- **Separate deployment, env, domain, database, Razorpay keys and branding.** A separate repo keeps secrets and CI per client, which is cleaner for invoicing and handover too.
- **Effort is about the same.** You're keeping maybe 20 files. Copying 20 files is less work than deleting 500.

Suggested name: `pca-chess-portal`. Keep it private.

## 3. Proposed shape of the new app

**Roles:** `admin` and `school`. One table, `users`, with a `role` column. The JSON permissions system isn't needed.

**Core tables:**
- `users`: id, email, phone, password_hash, role, is_active, email_verified_at
- `schools`: id, owner_user_id, name, board (CBSE / ICSE / UP Board / Other), affiliation_no, address, block/tehsil, principal_name, coordinator_name, coordinator_phone, status (`pending` / `approved` / `rejected` / `suspended`), approved_by, approved_at
- `students`: id, school_id, reg_no (e.g. `PCA-26-00042`), full_name, gender, date_of_birth, class, guardian_name, guardian_phone, photo, fide_id, aicf_id (optional), is_active
- Later, for Razorpay: `events` / `tournaments`, `entries` (student × event), `orders`, `payments` (Razorpay order_id, payment_id, signature, status, webhook log)

**Flows:**
1. School signs up with an email and password, verifies the email, and fills in the school profile. Status is then `pending`.
2. Admin approves. The school can add students only once approved.
3. School adds, edits and lists its own students. It never sees other schools' students; every query is scoped by `school_id` from the session, never from the URL.
4. Admin sees all schools, students per school, filters (school, age category, gender) and Excel export.

**Razorpay later:** standard Orders API, then Checkout, then **server-side signature verification plus a webhook**. Never trust the browser callback alone. Model `entries` and `payments` now, even if they stay unused, so adding payments doesn't mean reshaping the schema.

## 4. Open questions for the client

1. **Approval:** Should the admin approve each school before it can add students? (Recommended: yes, because it stops fake sign-ups.)
2. **Login identity:** Email + password, or mobile OTP? OTP feels natural in India but costs money per SMS. (Recommended: email + password, and collect the mobile number.)
3. **Student fields:** Which ones are mandatory? Do they need a photo, birth-certificate upload, FIDE/AICF ID, or rating? Avoid storing Aadhaar numbers unless the association truly needs them.
4. **Age categories:** U-7, U-9, U-11, U-13, U-15, U-17, U-19? Is the cutoff date for age 1 January (the FIDE convention)? Boys/girls separate?
5. **Is registration one-time or per tournament?** This decides the payment model: an annual school affiliation fee, a per-student registration fee, or a per-student-per-tournament entry fee.
6. **Editing:** Can schools edit or delete students freely, or is there a lock after a deadline or after payment?
7. **Duplicates:** What happens when the same child is registered by two schools? (Suggestion: flag on name + DOB + guardian phone.)
8. **Admin outputs:** Excel lists only, or also printable school-wise lists, ID cards or certificates?
9. **Public site:** Just a registration portal, or a proper association site with about, office-bearers, events, results, gallery and contact?
10. **Language:** English only, or Hindi too?
11. **Business details:** Domain, hosting budget, and whose name the Razorpay account will be under (the association has to do its own KYC).
12. **Consent:** Under India's DPDP Act, processing children's data needs verifiable parental consent. A consent checkbox per student, signed off by the school, is the light-touch version. Worth confirming with the client.

---

## 5. Google Stitch prompt

> Tip: Stitch works best if you generate the landing page first to lock in the look, then ask for each screen one at a time with "same design system as before". Paste the block below as the first prompt.

```
Design a web app for the Pratapgarh Chess Association (Uttar Pradesh, India): a registration platform where schools sign up, register their student chess players, and an association admin oversees everything. Responsive, desktop-first for admin, mobile-friendly for schools.

MOOD
Quietly elegant, like a well-printed tournament programme or a fine wooden chess set. Calm, confident and editorial. Think a club room with walnut, brass and cream paper, not a tech startup. Lots of whitespace, a deliberate grid, restrained colour. It should feel crafted by a human designer.

AVOID
Purple/blue gradients, glassmorphism, neon, glowing orbs, 3D glossy chess pieces, robots or "AI" imagery, stock photos of a king toppling, emoji, oversized rounded cards everywhere, generic SaaS dashboards with rainbow charts, and full checkerboard backgrounds.

PALETTE
- Ivory paper (background): #F6F2EA
- Light square (surfaces, table stripes): #ECE4D3
- Ebony ink (text, primary buttons): #16181D
- Tournament green (brand, headers, active states): #1F3D2E
- Antique brass (accent, hairlines, highlights; use sparingly): #B08D57
- Muted slate (secondary text): #5E6470
- Status colours, desaturated: approved #3F6B4F, pending #B7832F, rejected #9A3B2E
Dark sections (hero band, admin sidebar) use tournament green or ebony with ivory text.

TYPOGRAPHY
- Display and headings: Fraunces (soft, high-contrast serif), weights 400–600, slight negative tracking. Use italics occasionally for emphasis.
- UI and body: Instrument Sans, 15–16px body, generous line height.
- Data, IDs and labels: IBM Plex Mono for registration numbers (PCA-26-00042), dates, counts and small uppercase eyebrow labels.
No more than three sizes per screen; let the hierarchy come from weight and spacing.

MOTIFS (subtle, never decorative clutter)
- Algebraic board coordinates as a typographic device: tiny mono labels a–h along a section's top edge and 1–8 down the side of the hero, as if the page were a board.
- Hairline 1px brass rules and a thin 8×8 grid used only as a faint texture in the hero or empty states.
- The knight's L-move as the step indicator in multi-step forms (each step connected by an L-shaped line).
- Minimal line-drawn piece icons (knight for schools, pawn for students, king for admin), single weight, brass or ink.
- Square corners or a very small radius (2–4px); cards defined by hairline borders rather than heavy shadows.
- Status shown as small chess-clock-style pills.

SCREENS
Public
1. Landing page: hero with the association name in Fraunces, a one-line purpose, "Register your school" (primary) and "School login" (secondary); how it works in three steps (Register school → Get approved → Add players); upcoming events strip; about the association; footer with contact.
2. School registration, multi-step with the knight-move indicator: (a) account: email, mobile, password; (b) school details: name, board, affiliation number, address, block/tehsil; (c) contacts: principal, chess coordinator; (d) review & submit.
3. "Application received / pending approval" confirmation screen.
4. Login and forgot password.

School portal (sidebar or top nav, school name and status visible)
5. School dashboard: approval status banner, total players, breakdown by age category (U-9…U-19) and gender as a quiet table or small bar strip, "Add player" call to action, recent additions.
6. Players list: searchable, filterable table (name, reg no in mono, gender, DOB, category, class, photo thumbnail), with row actions.
7. Add / edit player form: photo upload with square crop, name, gender, date of birth (auto-shows age category), class, guardian name and phone, optional FIDE ID and AICF ID, consent checkbox.
8. School profile page (read-only after approval, with a "request change" link).

Admin (ebony or tournament-green sidebar)
9. Admin overview: counts for schools (approved / pending), total players, players by category; an approvals queue preview.
10. Approvals queue: pending schools with details and Approve / Reject (with reason).
11. Schools directory: table with status, block, player count; click through to
12. School detail: profile plus that school's full player roster, export to Excel.
13. All players: one table across all schools, filters for school, category, gender, class; export button.

Also design empty states (e.g. "No players yet. Your first move: add a player."), loading skeletons, and a mobile version of screens 5–7.
```
