import itertools

from app.categories import age_category
from datetime import date

_n = itertools.count(1)


def school_payload(**over):
    i = next(_n)
    data = {
        "email": f"school{i}@example.com",
        "password": "secret-pass",
        "name": f"Test Public School {i}",
        "board": "CBSE",
        "block": "Kunda",
        "contact_name": "Coordinator",
        "contact_phone": "+91 98765 43210",
    }
    data.update(over)
    return data


STUDENT = {"full_name": "Aarav Singh", "gender": "Boy", "date_of_birth": "2015-05-10", "student_class": "VI", "consent": True}


def login_admin(c):
    r = c.post("/api/auth/login", json={"email": "admin@example.com", "password": "admin-pass-123"})
    assert r.status_code == 200, r.text
    assert r.json()["role"] == "admin"


def test_age_category_cutoff():
    # Under X on 1 January of the season year.
    assert age_category(date(2015, 1, 1), 2026) == "U-13"   # turns 11 on 1 Jan: not under 11
    assert age_category(date(2015, 1, 2), 2026) == "U-11"
    assert age_category(date(2006, 1, 1), 2026) is None


def test_school_lifecycle(client):
    r = client.post("/api/auth/register-school", json=school_payload())
    assert r.status_code == 201, r.text
    me = r.json()
    assert me["role"] == "school" and me["school"]["status"] == "pending" and me["school"]["code"] is None
    school_id = me["school"]["id"]

    # Phone normalised.
    assert client.get("/api/school/profile").json()["contact_phone"] == "9876543210"

    # Pending school cannot add students.
    assert client.post("/api/school/students", json=STUDENT).status_code == 403
    # ...and cannot reach admin routes.
    assert client.get("/api/admin/schools").status_code == 403

    admin = type(client)(client.app)
    login_admin(admin)
    pending = admin.get("/api/admin/schools", params={"status": "pending"}).json()
    assert any(s["id"] == school_id for s in pending)
    approved = admin.post(f"/api/admin/schools/{school_id}/approve").json()
    assert approved["status"] == "approved" and approved["code"].startswith("PCA-SCH-")

    r = client.post("/api/school/students", json=STUDENT)
    assert r.status_code == 201, r.text
    student = r.json()
    assert student["reg_no"].startswith("PCA-") and student["category"]
    sid = student["id"]
    assert student["consent_at"] and not student["has_photo"]
    assert client.post("/api/school/students", json={**STUDENT, "consent": False}).status_code == 400

    r = client.put(f"/api/school/students/{sid}", json={**STUDENT, "full_name": "Aarav Pratap Singh"})
    assert r.json()["full_name"] == "Aarav Pratap Singh"

    # Identity fields locked after approval.
    profile = client.get("/api/school/profile").json()
    r = client.put("/api/school/profile", json={**profile, "name": "Renamed"})
    assert r.status_code == 400
    r = client.put("/api/school/profile", json={**profile, "contact_name": "New Coordinator"})
    assert r.status_code == 200

    detail = admin.get(f"/api/admin/schools/{school_id}").json()
    assert detail["school"]["student_count"] == 1
    assert detail["students"][0]["full_name"] == "Aarav Pratap Singh"

    rows = admin.get("/api/admin/students", params={"school_id": school_id}).json()
    assert len(rows) == 1 and rows[0]["school_name"].startswith("Test Public School")
    cat = rows[0]["category"]
    assert len(admin.get("/api/admin/students", params={"category": cat, "school_id": school_id}).json()) == 1

    assert len(admin.get("/api/admin/students", params={"class_band": "IV-VI", "school_id": school_id}).json()) == 1
    assert admin.get("/api/admin/students", params={"class_band": "X-XII", "school_id": school_id}).json() == []

    xlsx = admin.get("/api/admin/students/export.xlsx")
    assert xlsx.status_code == 200 and xlsx.content[:2] == b"PK"

    stats = admin.get("/api/admin/stats").json()
    assert stats["students_total"] >= 1 and stats["schools"]["approved"] >= 1

    assert client.delete(f"/api/school/students/{sid}").status_code == 204


def test_schools_are_isolated(client):
    a = type(client)(client.app)
    b = type(client)(client.app)
    a_id = a.post("/api/auth/register-school", json=school_payload()).json()["school"]["id"]
    b_id = b.post("/api/auth/register-school", json=school_payload()).json()["school"]["id"]
    admin = type(client)(client.app)
    login_admin(admin)
    for sid in (a_id, b_id):
        admin.post(f"/api/admin/schools/{sid}/approve")
    student_id = a.post("/api/school/students", json=STUDENT).json()["id"]

    assert b.get(f"/api/school/students/{student_id}").status_code == 404
    assert b.put(f"/api/school/students/{student_id}", json=STUDENT).status_code == 404
    assert b.delete(f"/api/school/students/{student_id}").status_code == 404
    assert b.get("/api/school/students").json() == []


def test_reject_then_resubmit_and_password_reset(client):
    payload = school_payload()
    sid = client.post("/api/auth/register-school", json=payload).json()["school"]["id"]
    admin = type(client)(client.app)
    login_admin(admin)
    r = admin.post(f"/api/admin/schools/{sid}/reject", json={"reason": "Affiliation number missing"})
    assert r.json()["status"] == "rejected"

    profile = client.get("/api/school/profile").json()
    assert profile["rejection_reason"] == "Affiliation number missing"
    r = client.put("/api/school/profile", json={**profile, "affiliation_no": "2131234"})
    assert r.json()["status"] == "pending"

    temp = admin.post(f"/api/admin/schools/{sid}/reset-password").json()["temporary_password"]
    fresh = type(client)(client.app)
    assert fresh.post("/api/auth/login", json={"email": payload["email"], "password": temp}).status_code == 200


def test_auth_edges(client):
    payload = school_payload()
    assert client.post("/api/auth/register-school", json=payload).status_code == 201
    assert client.post("/api/auth/register-school", json={**payload, "email": payload["email"].upper()}).status_code == 409
    assert client.post("/api/auth/register-school", json=school_payload(contact_phone="12345")).status_code == 422
    assert client.post("/api/auth/login", json={"email": payload["email"], "password": "wrong"}).status_code == 401
    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").status_code == 401
