from test_extras import _approved_school
from test_flow import STUDENT, login_admin, school_payload


def _staff_with_password(admin, client, email, role):
    r = admin.post("/api/admin/users", json={"email": email, "role": role, "password": "set-by-admin-1"})
    assert r.status_code == 201, r.text
    assert r.json()["invite_link"] is None and r.json()["user"]["password_set"] is True
    c = type(client)(client.app)
    assert c.post("/api/auth/login", json={"email": email, "password": "set-by-admin-1"}).status_code == 200
    return c, r.json()["user"]


def test_admin_sets_password_without_email(client, monkeypatch):
    from app import emailer
    sent = []
    monkeypatch.setattr(emailer, "send", lambda *a, **k: sent.append(a))
    admin = type(client)(client.app)
    login_admin(admin)
    second, user = _staff_with_password(admin, client, "second.admin@example.com", "admin")
    assert sent == []  # no email involved
    assert second.get("/api/admin/users").status_code == 200  # a real admin
    # Admin can later set a new password directly, but not their own this way.
    assert admin.put(f"/api/admin/users/{user['id']}/password", json={"password": "another-pass-2"}).status_code == 200
    me = admin.get("/api/auth/me").json()
    assert admin.put(f"/api/admin/users/{me['id']}/password", json={"password": "another-pass-2"}).status_code == 400
    assert admin.post("/api/admin/users", json={"email": "short@example.com", "role": "viewer", "password": "short"}).status_code == 422


def test_changes_are_logged_and_notified(client):
    admin = type(client)(client.app)
    login_admin(admin)
    admin.post("/api/admin/activity/seen")
    viewer, _ = _staff_with_password(admin, client, "watcher@example.com", "viewer")

    payload, _ = _approved_school(client)
    sid = client.post("/api/school/students", json=STUDENT).json()["id"]
    client.put(f"/api/school/students/{sid}", json={**STUDENT, "full_name": "Aarav K. Singh"})
    client.delete(f"/api/school/students/{sid}")
    type(client)(client.app).post("/api/auth/login", json={"email": payload["email"], "password": "wrong-one"})

    feed = admin.get("/api/admin/activity").json()
    actions = [e["action"] for e in feed["items"]]
    for a in ["school.registered", "school.approved", "player.added", "player.updated", "player.removed",
              "staff.created", "auth.login_failed"]:
        assert a in actions, a
    # The admin's own actions and sign-ins don't count as unread; the school's changes do.
    assert feed["unread"] >= 4
    own = [e for e in feed["items"] if e["action"] in ("staff.created", "school.approved")]
    assert own and not any(e["unread"] for e in own)

    upd = next(e for e in feed["items"] if e["action"] == "player.updated")
    detail = admin.get(f"/api/admin/activity/{upd['id']}").json()
    assert detail["details"]["full_name"] == ["Aarav Singh", "Aarav K. Singh"]

    assert admin.get("/api/admin/activity", params={"category": "players"}).json()["items"][0]["action"].startswith("player.")
    assert admin.get("/api/admin/activity", params={"category": "signins"}).json()["items"][0]["action"].startswith("auth.")
    assert admin.post("/api/admin/activity/seen").json()["unread"] == 0
    assert admin.get("/api/admin/activity/unread").json()["unread"] == 0

    # Viewers can read the feed; schools can't.
    assert viewer.get("/api/admin/activity").status_code == 200
    assert client.get("/api/admin/activity").status_code == 403


def test_rolled_back_change_leaves_no_log(client, monkeypatch):
    from app import emailer
    admin = type(client)(client.app)
    login_admin(admin)
    sid = client.post("/api/auth/register-school", json=school_payload()).json()["school"]["id"]

    def fail(*a, **k):
        raise emailer.EmailError("down")
    monkeypatch.setattr(emailer, "send", fail)
    assert admin.post(f"/api/admin/schools/{sid}/approve").status_code == 502
    approved = [e for e in admin.get("/api/admin/activity").json()["items"]
                if e["action"] == "school.approved" and e["target_id"] == sid]
    assert approved == []


def test_only_main_admin_changes_permissions(client):
    owner = type(client)(client.app)
    login_admin(owner)
    assert owner.get("/api/auth/me").json()["is_owner"] is True
    other, other_user = _staff_with_password(owner, client, "deputy.admin@example.com", "admin")
    assert other.get("/api/auth/me").json()["is_owner"] is False
    _, viewer = _staff_with_password(owner, client, "plain.viewer@example.com", "viewer")
    owner_id = owner.get("/api/auth/me").json()["id"]

    # A second admin can add plain reviewers/viewers and manage their passwords...
    assert other.post("/api/admin/users", json={"email": "v2@example.com", "role": "viewer", "password": "pass-word-9"}).status_code == 201
    assert other.put(f"/api/admin/users/{viewer['id']}/password", json={"password": "pass-word-10"}).status_code == 200
    assert other.put(f"/api/admin/users/{viewer['id']}", json={"is_active": False}).status_code == 200
    # ...but not change roles or permissions, create admins, or touch admins.
    assert other.put(f"/api/admin/users/{viewer['id']}", json={"role": "reviewer"}).status_code == 403
    assert other.put(f"/api/admin/users/{viewer['id']}", json={"permissions": ["settings"]}).status_code == 403
    assert other.post("/api/admin/users", json={"email": "a2@example.com", "role": "admin", "password": "pass-word-9"}).status_code == 403
    assert other.post("/api/admin/users", json={"email": "r2@example.com", "role": "reviewer", "permissions": ["settings"], "password": "pass-word-9"}).status_code == 403
    assert other.put(f"/api/admin/users/{owner_id}", json={"is_active": False}).status_code == 403
    assert other.put(f"/api/admin/users/{owner_id}/password", json={"password": "hijack-123"}).status_code == 403
    # The main admin can.
    assert owner.put(f"/api/admin/users/{viewer['id']}", json={"role": "reviewer", "permissions": ["settings"]}).status_code == 200
    assert owner.put(f"/api/admin/users/{other_user['id']}", json={"role": "viewer"}).status_code == 200
