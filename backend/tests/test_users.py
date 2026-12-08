import re

from test_flow import login_admin, school_payload


def _invite(admin, email, role, caplog):
    import logging
    caplog.set_level(logging.WARNING, logger="pca.email")
    caplog.clear()
    r = admin.post("/api/admin/users", json={"email": email, "role": role})
    assert r.status_code == 201, r.text
    token = re.search(r"token=([\w-]+)", r.json()["invite_link"]).group(1)
    assert token in caplog.text  # the link was emailed
    return r.json()["user"], token


def _login(client, email, password):
    c = type(client)(client.app)
    r = c.post("/api/auth/login", json={"email": email, "password": password})
    return c, r


def test_staff_invite_and_permissions(client, caplog):
    sid = client.post("/api/auth/register-school", json=school_payload()).json()["school"]["id"]
    admin = type(client)(client.app)
    login_admin(admin)

    viewer, token = _invite(admin, "Viewer@Example.com", "viewer", caplog)
    assert viewer["email"] == "viewer@example.com" and viewer["password_set"] is False
    # Can't log in before setting a password.
    assert _login(client, "viewer@example.com", "anything")[1].status_code == 401
    assert client.post("/api/auth/reset-password", json={"token": token, "new_password": "viewer-pass-1"}).status_code == 200
    v, r = _login(client, "viewer@example.com", "viewer-pass-1")
    assert r.status_code == 200 and r.json()["role"] == "viewer"

    # Viewer: read yes, change no, user admin no.
    assert v.get("/api/admin/schools").status_code == 200
    assert v.get("/api/admin/students/export.xlsx").status_code == 200
    assert v.post(f"/api/admin/schools/{sid}/approve").status_code == 403
    assert v.post(f"/api/admin/schools/{sid}/reset-password").status_code == 403
    assert v.get("/api/admin/users").status_code == 403

    # Reviewer: can approve, can't reset passwords or manage users.
    _, token = _invite(admin, "rev@example.com", "reviewer", caplog)
    client.post("/api/auth/reset-password", json={"token": token, "new_password": "review-pass-1"})
    rv, _ = _login(client, "rev@example.com", "review-pass-1")
    assert rv.post(f"/api/admin/schools/{sid}/approve").status_code == 200
    assert rv.post(f"/api/admin/schools/{sid}/reset-password").status_code == 403
    assert rv.post("/api/admin/users", json={"email": "x@example.com", "role": "admin"}).status_code == 403

    # Schools can't reach staff routes.
    assert client.get("/api/admin/schools").status_code == 403

    # Deactivating logs the viewer out on the next request.
    users = {u["email"]: u for u in admin.get("/api/admin/users").json()}
    assert admin.put(f"/api/admin/users/{users['viewer@example.com']['id']}", json={"is_active": False}).status_code == 200
    assert v.get("/api/admin/schools").status_code == 401


def test_staff_guards(client, caplog):
    admin = type(client)(client.app)
    login_admin(admin)
    me = admin.get("/api/auth/me").json()
    assert admin.put(f"/api/admin/users/{me['id']}", json={"role": "viewer"}).status_code == 400
    assert admin.post("/api/admin/users", json={"email": "admin@example.com", "role": "viewer"}).status_code == 409
    assert admin.post("/api/admin/users", json={"email": "z@example.com", "role": "school"}).status_code == 422
    assert admin.post("/api/admin/users", json={"email": "not-an-email", "role": "viewer"}).status_code == 422
    # A second admin can be demoted while the first stays.
    second, _ = _invite(admin, "second@example.com", "admin", caplog)
    assert admin.put(f"/api/admin/users/{second['id']}", json={"role": "reviewer"}).json()["role"] == "reviewer"
    # Resending an invite spends the old link.
    _, old = _invite(admin, "third@example.com", "viewer", caplog)
    third = [u for u in admin.get("/api/admin/users").json() if u["email"] == "third@example.com"][0]
    assert admin.post(f"/api/admin/users/{third['id']}/invite").status_code == 200
    assert client.post("/api/auth/reset-password", json={"token": old, "new_password": "whatever-123"}).status_code == 400


def test_player_cap_setting_and_permission(client, caplog):
    from test_extras import _approved_school
    from test_flow import STUDENT
    admin = type(client)(client.app)
    login_admin(admin)

    # A reviewer without the permission can read but not change the cap.
    _, token = _invite(admin, "capless@example.com", "reviewer", caplog)
    client.post("/api/auth/reset-password", json={"token": token, "new_password": "cap-pass-123"})
    rv, r = _login(client, "capless@example.com", "cap-pass-123")
    assert r.json()["permissions"] == []
    assert rv.get("/api/admin/settings").status_code == 200
    assert rv.put("/api/admin/settings", json={"max_players_per_school": 2}).status_code == 403

    # Grant it, then the same reviewer can set the cap, and schools feel it.
    uid = [u for u in admin.get("/api/admin/users").json() if u["email"] == "capless@example.com"][0]["id"]
    assert admin.put(f"/api/admin/users/{uid}", json={"permissions": ["settings"]}).json()["permissions"] == ["settings"]
    assert admin.put(f"/api/admin/users/{uid}", json={"permissions": ["nope"]}).status_code == 422
    r = rv.put("/api/admin/settings", json={"max_players_per_school": 1})
    assert r.status_code == 200 and r.json()["max_players_per_school"] == 1 and r.json()["updated_by"] == "capless@example.com"
    assert client.get("/api/meta").json()["max_players"] == 1

    school = type(client)(client.app)
    _approved_school(school)
    assert school.post("/api/school/students", json=STUDENT).status_code == 201
    assert school.post("/api/school/students", json=STUDENT).status_code == 400
    assert rv.put("/api/admin/settings", json={"max_players_per_school": 0}).status_code == 422
    admin.put("/api/admin/settings", json={"max_players_per_school": 20})
