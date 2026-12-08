# Pratapgarh Chess Association: registration portal

Schools register themselves. Once the association approves a school, the school registers its
players. The association admin sees every school and the players under each one, and can export
them to Excel. Razorpay payments come later.

| Layer    | Tech                                                       |
|----------|------------------------------------------------------------|
| Frontend | React 19, TypeScript, Vite, Tailwind                       |
| Backend  | FastAPI, SQLAlchemy 2, Alembic, Pydantic v2                |
| Database | PostgreSQL 16                                              |
| Auth     | Email + password (bcrypt), signed session cookie, 2 roles  |

## Migrations are run by hand

The backend never migrates on its own (`RUN_MIGRATIONS=false`). After pulling a change that adds a file
under `backend/migrations/versions/`, run `alembic upgrade head` yourself (see below).

## Run it locally (Docker)

```bash
docker compose up --build
docker compose exec backend alembic upgrade head
docker compose exec backend python -m app.seed_admin   # creates admin@example.com / changeme123
```

- Site: http://localhost:5173
- API docs: http://localhost:8001/docs

## Run it locally (no Docker, Windows)

You need Python 3.11+, Node 20+, and a local Postgres with a `pca` user and database.

```powershell
cd backend
python -m venv .venv; .venv\Scripts\activate
pip install -r requirements-dev.txt
copy .env.example .env            # then edit it (DB URL, admin login, SMTP)
alembic upgrade head
python -m app.seed_admin          # creates or resets the admin from ADMIN_EMAIL / ADMIN_PASSWORD
uvicorn server:app --port 8001 --reload
```

```powershell
cd frontend
npm install
npm run dev                       # /api is proxied to localhost:8001
```

## Tests

```bash
cd backend
TEST_DATABASE_URL=postgresql+psycopg2://pca:pca@localhost:5432/pca_test pytest
```

The tests wipe and rebuild that database, so point them at a throwaway one.

## How it works

**Roles.** `admin` (the association) and `school`. A school account owns exactly one school.

**School lifecycle.** `pending` → `approved` or `rejected`. A rejected school that edits its details
goes back to `pending`. Only approved schools can add, edit or remove players. After approval a
school can still update its contacts, but only the admin can change its name, board or affiliation
number.

**Players.** Each gets a registration number like `PCA-26-00042`. The age category (U-7 … U-19) is
computed from date of birth: a player is in U-X if they are under X on 1 January of `SEASON_YEAR`.
This is the FIDE convention; confirm it with the association.

**Staff accounts.** Admins add association staff from *Staff accounts*; each gets an emailed link (also shown
to copy) to set their own password. Roles: **Admin** (everything), **Reviewer** (approve, reject and edit
schools; view and export), **Viewer** (read-only). The *Can change the player cap* permission can be given
to any reviewer or viewer; admins always have it. Nobody can demote or deactivate themselves, and there is
always at least one active admin.
The **main admin** is the account whose email is `ADMIN_EMAIL` in `.env`. Only it can create admins, change
roles or permissions, or deactivate / reset the password of another admin. Other admins can add reviewers and
viewers (without extra permissions) and manage their passwords. Nobody else can touch the main admin account.

Admins can also create a staff account **with a password** instead of an email invite (or set a new password
for an existing one later) and share it themselves. Staff change their own password on *Settings*.

**Activity log and notifications.** Every change made through the portal is written to the `activity_log`
table in the same transaction as the change: registrations, approvals and rejections, profile and player edits,
staff and settings changes, password resets, and sign-ins (including failed ones). Staff see it under
*Notifications*, filterable and searchable, with the full before/after in a dialog. The unread badge counts
other people's changes since you last opened the page (sign-ins are listed but not counted). The same events,
plus one line per write request, also go to the backend's stdout (`docker compose logs backend`); set
`LOG_LEVEL=DEBUG` for more.

**Player cap.** Set on the admin *Settings* page (stored in the `app_settings` table). Until someone saves
it there, `MAX_PLAYERS_PER_SCHOOL` from `.env` is used.

**Email.** Plain SMTP, configured in `.env` (`SMTP_HOST`, `SMTP_USER`, ...). For Gmail use
`smtp.gmail.com`, port 587, `starttls` and an App Password. With `SMTP_HOST` empty, emails are printed to
the backend console instead, which is handy for testing. Emails go out when a school registers, is approved
or rejected, and for "forgot password" (a one-time link valid for 1 hour). The admin can also generate a
temporary password from a school's page.
Each email is sent before the change it announces is saved: if the mail server refuses it, the registration,
approval or rejection is rolled back and the user sees an error, so nobody is left waiting for an email that
never went out. The cause (bad SMTP login, refused address, unreachable server) is in the backend log.

If sending fails with `CERTIFICATE_VERIFY_FAILED ... self-signed certificate in certificate chain`, antivirus
(Norton, Avast and similar) is inspecting mail traffic with its own certificate. Export that certificate for the
backend to trust, in PowerShell from the repo folder:

```powershell
mkdir backend\certs -Force
Get-ChildItem Cert:\LocalMachine\Root, Cert:\CurrentUser\Root |
  Where-Object { $_.Subject -match 'Norton|Avast|AVG|Mail Shield|Web Shield' } |
  ForEach-Object { "-----BEGIN CERTIFICATE-----`n" + [Convert]::ToBase64String($_.RawData, 'InsertLineBreaks') + "`n-----END CERTIFICATE-----" } |
  Set-Content -Encoding ascii backend\certs\antivirus-root.pem
```

then set `SMTP_CA_FILE=/app/certs/antivirus-root.pem` in `.env` and `docker compose up -d backend`.
Certificate checks stay on; this only adds one more trusted issuer. Not needed on the production server.

**Photos.** Optional per player, cropped square in the browser, re-encoded server-side to a 600×600
JPEG (max 2 MB upload) and stored in `UPLOAD_DIR` (default `backend/uploads/`). Only the player's own
school and admins can view them. Back that folder up along with the database.

**School codes.** `PCA-SCH-001`, `002`, ... assigned on first approval. Before that a school is
referred to by its application ref, `PCA-APP-26-007`.

### API

| Area   | Endpoints |
|--------|-----------|
| Auth   | `POST /api/auth/register-school`, `login`, `logout`, `GET /api/auth/me`, `POST /api/auth/change-password`, `forgot-password`, `reset-password` |
| School | `GET/PUT /api/school/profile`, `GET/POST /api/school/students`, `GET/PUT/DELETE /api/school/students/{id}`, `PUT /api/school/students/{id}/photo` |
| Admin  | `GET /api/admin/stats`, `GET /api/admin/schools?status=&block=&q=`, `GET/PUT /api/admin/schools/{id}`, `POST .../approve`, `.../reject`, `.../reset-password`, `GET /api/admin/students?school_id=&gender=&category=&class_band=&q=`, `GET /api/admin/students/export.xlsx` |
| Photos | `GET /api/photos/students/{id}` (owning school or admin) |
| Public | `GET /api/health`, `GET /api/meta` (dropdown values), `GET /api/public/stats` |

Every school endpoint is scoped to the logged-in school. A student id from another school returns 404.

### Layout

```
backend/app/
  models.py        users, schools, students
  schemas.py       request/response models and validation
  security.py      password hashing and role guards
  categories.py    age-category rules
  routers/         auth, school, admin, meta
  seed_admin.py    create or reset the admin account
  emailer.py       SMTP sending and the email texts
  photos.py        player photo validation and storage
  options.py       boards, tehsils, classes, genders
frontend/src/
  pages/public     Home, Register (4 steps)
  pages/auth       Login + forgot password, ResetPassword, Registered
  pages/school     Dashboard, Players, PlayerForm, Profile
  pages/admin      Overview, Approvals, Schools, SchoolDetail, Players
  components/      PortalLayout (sidebar + mobile bar), ui.tsx (shared pieces), icons
stitch_UI/         the Stitch designs the frontend is built from
```

Design tokens (colours, fonts, type scale) in `frontend/tailwind.config.js` are copied from the Stitch export.

## Deploy

Same pattern as before: one VM, `docker-compose.prod.yml`, Nginx serving the build and proxying
`/api`, Caddy in front for HTTPS.

```bash
cp .env.example .env.production   # fill it in
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
docker compose --env-file .env.production -f docker-compose.prod.yml exec backend alembic upgrade head
docker compose --env-file .env.production -f docker-compose.prod.yml exec backend python -m app.seed_admin
```

## Later: Razorpay

Add `events`, `entries` (student × event) and `payments` tables. Create a Razorpay Order on the
server, open Checkout in the browser, then mark the payment paid only after verifying the signature
server-side and receiving the `payment.captured` webhook.
