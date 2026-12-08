import io
import logging
import re

from PIL import Image

from test_flow import STUDENT, login_admin, school_payload


def _approved_school(client):
    payload = school_payload()
    sid = client.post("/api/auth/register-school", json=payload).json()["school"]["id"]
    admin = type(client)(client.app)
    login_admin(admin)
    admin.post(f"/api/admin/schools/{sid}/approve")
    return payload, admin


def _jpeg(w=800, h=500) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (w, h), (200, 30, 30)).save(buf, "JPEG")
    return buf.getvalue()


def test_school_codes_are_sequential(client):
    _, admin = _approved_school(client)
    other = type(client)(client.app)
    _approved_school(other)
    codes = sorted(s["code"] for s in admin.get("/api/admin/schools", params={"status": "approved"}).json())
    nums = [int(c.rsplit("-", 1)[1]) for c in codes]
    assert nums == list(range(1, len(nums) + 1))


def test_photo_upload_and_access(client, tmp_path, monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings, "upload_dir", str(tmp_path))
    _, admin = _approved_school(client)
    sid = client.post("/api/school/students", json=STUDENT).json()["id"]

    r = client.put(f"/api/school/students/{sid}/photo", files={"file": ("p.jpg", _jpeg(), "image/jpeg")})
    assert r.status_code == 200 and r.json()["has_photo"]

    img = client.get(f"/api/photos/students/{sid}")
    assert img.status_code == 200 and Image.open(io.BytesIO(img.content)).size == (600, 600)
    assert admin.get(f"/api/photos/students/{sid}").status_code == 200

    stranger = type(client)(client.app)
    _approved_school(stranger)
    assert stranger.get(f"/api/photos/students/{sid}").status_code == 404
    assert stranger.put(f"/api/school/students/{sid}/photo", files={"file": ("p.jpg", _jpeg(), "image/jpeg")}).status_code == 404

    bad = client.put(f"/api/school/students/{sid}/photo", files={"file": ("x.jpg", b"not an image", "image/jpeg")})
    assert bad.status_code == 400

    # Replacing deletes the old file; deleting the student deletes the photo.
    client.put(f"/api/school/students/{sid}/photo", files={"file": ("p.jpg", _jpeg(), "image/jpeg")})
    assert len(list((tmp_path / "photos").iterdir())) == 1
    client.delete(f"/api/school/students/{sid}")
    assert list((tmp_path / "photos").iterdir()) == []


def test_password_reset_flow(client, caplog):
    payload = school_payload()
    client.post("/api/auth/register-school", json=payload)
    anon = type(client)(client.app)

    with caplog.at_level(logging.WARNING, logger="pca.email"):
        assert anon.post("/api/auth/forgot-password", json={"email": payload["email"].upper()}).status_code == 200
    token = re.search(r"reset-password\?token=(\S+)", caplog.text).group(1)

    # Unknown email answers the same way.
    assert anon.post("/api/auth/forgot-password", json={"email": "nobody@example.com"}).json() == {"ok": True}

    assert anon.post("/api/auth/reset-password", json={"token": "wrong", "new_password": "brand-new-pass"}).status_code == 400
    assert anon.post("/api/auth/reset-password", json={"token": token, "new_password": "brand-new-pass"}).status_code == 200
    # One-time only.
    assert anon.post("/api/auth/reset-password", json={"token": token, "new_password": "another-pass"}).status_code == 400
    assert anon.post("/api/auth/login", json={"email": payload["email"], "password": "brand-new-pass"}).status_code == 200


def test_emails_on_review(client, caplog):
    payload = school_payload()
    with caplog.at_level(logging.WARNING, logger="pca.email"):
        sid = client.post("/api/auth/register-school", json=payload).json()["school"]["id"]
        admin = type(client)(client.app)
        login_admin(admin)
        admin.post(f"/api/admin/schools/{sid}/reject", json={"reason": "Missing affiliation"})
        admin.post(f"/api/admin/schools/{sid}/approve")
    assert "Application received" in caplog.text
    assert "Missing affiliation" in caplog.text
    assert "Approved:" in caplog.text


def test_public_stats_and_meta(client):
    stats = client.get("/api/public/stats").json()
    assert {"schools", "players", "tehsils_covered", "tehsils_total"} <= stats.keys()
    meta = client.get("/api/meta").json()
    assert meta["genders"] == ["Boy", "Girl"] and "Kunda" in meta["tehsils"]
    assert client.post("/api/auth/register-school", json=school_payload(block="Nowhere")).status_code == 422


def _broken_smtp(monkeypatch, bad_recipient=False):
    from app import emailer

    def fail(*a, **k):
        raise emailer.EmailError("test failure", bad_recipient=bad_recipient)
    monkeypatch.setattr(emailer, "send", fail)


def test_registration_rolls_back_when_email_fails(client, monkeypatch):
    payload = school_payload()
    _broken_smtp(monkeypatch)
    r = client.post("/api/auth/register-school", json=payload)
    assert r.status_code == 503
    assert client.get("/api/auth/me").status_code == 401
    monkeypatch.undo()
    # Nothing was saved, so the same email can register once mail works.
    assert client.post("/api/auth/register-school", json=payload).status_code == 201


def test_registration_reports_bad_address(client, monkeypatch):
    _broken_smtp(monkeypatch, bad_recipient=True)
    r = client.post("/api/auth/register-school", json=school_payload())
    assert r.status_code == 422 and "check the address" in r.json()["detail"]


def test_approval_rolls_back_when_email_fails(client, monkeypatch):
    sid = client.post("/api/auth/register-school", json=school_payload()).json()["school"]["id"]
    admin = type(client)(client.app)
    login_admin(admin)
    _broken_smtp(monkeypatch)
    r = admin.post(f"/api/admin/schools/{sid}/approve")
    assert r.status_code == 502 and "Not approved" in r.json()["detail"]
    detail = admin.get(f"/api/admin/schools/{sid}").json()
    school = detail.get("school", detail)
    assert school["status"] == "pending" and school["code"] is None


def test_bulk_add_and_player_cap(client, monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings, "max_players_per_school", 3)
    _approved_school(client)
    two = {"players": [STUDENT, {**STUDENT, "full_name": "Second Player"}], "consent": True}

    assert client.post("/api/school/students/bulk", json={**two, "consent": False}).status_code == 400
    r = client.post("/api/school/students/bulk", json=two)
    assert r.status_code == 201 and len(r.json()) == 2 and all(p["reg_no"] for p in r.json())

    # 2 + 2 > 3: nothing is added, and the message says how many places are left.
    r = client.post("/api/school/students/bulk", json=two)
    assert r.status_code == 400 and "add 1 more" in r.json()["detail"]
    assert len(client.get("/api/school/students").json()) == 2

    assert client.post("/api/school/students", json={**STUDENT, "consent": True}).status_code == 201
    r = client.post("/api/school/students", json={**STUDENT, "consent": True})
    assert r.status_code == 400 and "no more" in r.json()["detail"]
    assert client.get("/api/meta").json()["max_players"] == 3


def test_bulk_add_reports_the_bad_row(client):
    _approved_school(client)
    bad = {"players": [STUDENT, {**STUDENT, "gender": "X"}], "consent": True}
    r = client.post("/api/school/students/bulk", json=bad)
    assert r.status_code == 422 and r.json()["detail"][0]["loc"][:3] == ["body", "players", 1]
    assert client.get("/api/school/students").json() == []
