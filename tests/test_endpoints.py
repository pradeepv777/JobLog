"""Tests for interviews, resume security, auth edge cases, dashboard, and analytics."""

import io
from fastapi import HTTPException
import pytest

from app.auth.jwt_handler import create_access_token
from app.routers.resume import MAX_FILE_SIZE, safe_path, sanitize_pdf_filename
from tests.conftest import SAMPLE_APPLICATION


def _create_app(client, auth_headers):
    resp = client.post("/applications", json=SAMPLE_APPLICATION, headers=auth_headers)
    assert resp.status_code == 201
    return resp.json()["id"]


def test_email_case_insensitive_register_and_login(client):
    reg = client.post(
        "/auth/register",
        json={"name": "Alice", "email": "Alice@Example.com", "password": "strongpassword1"},
    )
    assert reg.status_code == 201

    dup = client.post(
        "/auth/register",
        json={"name": "Alice2", "email": "alice@example.com", "password": "strongpassword1"},
    )
    assert dup.status_code == 400

    login = client.post(
        "/auth/login",
        data={"username": "ALICE@example.com", "password": "strongpassword1"},
    )
    assert login.status_code == 200


def test_non_numeric_jwt_sub_returns_401(client):
    token = create_access_token(data={"sub": "not-an-int"})
    resp = client.get("/applications", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


def test_invalid_application_id_returns_404(client, auth_headers):
    assert client.get("/applications/0", headers=auth_headers).status_code == 404
    assert client.get("/applications/-5", headers=auth_headers).status_code == 404


def test_safe_path_blocks_sibling_prefix():
    with pytest.raises(HTTPException) as exc:
        safe_path("../resumes_evil/secret.pdf")
    assert exc.value.status_code == 400


def test_sanitize_pdf_filename_strips_header_chars():
    assert sanitize_pdf_filename('cv"; evil=1.pdf') == "cv__ evil_1.pdf"
    assert sanitize_pdf_filename("../../bad/my resume.pdf") == "my resume.pdf"
    assert sanitize_pdf_filename("notes.txt") == "resume.pdf"


def test_resume_rejects_fake_pdf_and_oversized_file(client, auth_headers):
    fake = io.BytesIO(b"not a real pdf")
    resp = client.post(
        "/resume/upload",
        files={"file": ("fake.pdf", fake, "application/pdf")},
        headers=auth_headers,
    )
    assert resp.status_code == 400

    big = io.BytesIO(b"%PDF-1.4\n" + b"0" * MAX_FILE_SIZE)
    resp = client.post(
        "/resume/upload",
        files={"file": ("big.pdf", big, "application/pdf")},
        headers=auth_headers,
    )
    assert resp.status_code == 413


def test_interviews_list_and_ownership(client, auth_headers, auth_headers_b):
    app_id = _create_app(client, auth_headers)
    payload = {
        "application_id": app_id,
        "round": "Technical 1",
        "date": "2027-01-15",
        "time": "10:00:00",
        "interviewer": "Sam",
        "notes": "Focus on SQL",
        "result": "Scheduled",
    }
    created = client.post("/interviews", json=payload, headers=auth_headers)
    assert created.status_code == 201
    inv_id = created.json()["id"]

    # User A sees the enriched interview via GET /interviews
    all_a = client.get("/interviews", headers=auth_headers)
    assert all_a.status_code == 200
    assert len(all_a.json()) == 1
    assert all_a.json()[0]["company"] == SAMPLE_APPLICATION["company"]

    # User B sees none and cannot read/delete User A's interview
    assert client.get("/interviews", headers=auth_headers_b).json() == []
    assert client.get(f"/interviews/application/{app_id}", headers=auth_headers_b).status_code == 403
    assert client.delete(f"/interviews/{inv_id}", headers=auth_headers_b).status_code == 403

    assert client.delete(f"/interviews/{inv_id}", headers=auth_headers).status_code == 204


def test_dashboard_and_analytics_smoke(client, auth_headers):
    _create_app(client, auth_headers)
    dash = client.get("/dashboard", headers=auth_headers)
    assert dash.status_code == 200
    assert dash.json()["total_applications"] == 1

    analytics = client.get("/analytics", headers=auth_headers)
    assert analytics.status_code == 200
    assert analytics.json()["applications"]["total"] == 1


def test_auth_me_returns_current_user(client, auth_headers):
    client.cookies.clear()
    assert client.get("/auth/me").status_code == 401
    me = client.get("/auth/me", headers=auth_headers)
    assert me.status_code == 200
    assert me.json()["email"] == "usera@example.com"
    assert me.json()["name"] == "Test User"
    assert "hashed_password" not in me.json()


def test_password_max_bytes_and_blank_name_rejected(client):
    assert client.post(
        "/auth/register",
        json={"name": "   ", "email": "blank@example.com", "password": "strongpassword1"},
    ).status_code == 422

    too_long = "a" * 73
    assert client.post(
        "/auth/register",
        json={"name": "Long", "email": "long@example.com", "password": too_long},
    ).status_code == 422

    # Oversized login password must fail cleanly with 401, not 500
    assert client.post(
        "/auth/login",
        data={"username": "usera@example.com", "password": too_long},
    ).status_code == 401


def test_put_application_preserves_omitted_job_description(client, auth_headers):
    payload = {**SAMPLE_APPLICATION, "job_description": "Python FastAPI SQL"}
    app_id = client.post("/applications", json=payload, headers=auth_headers).json()["id"]

    # Omitting job_description must preserve existing text
    update_resp = client.put(
        f"/applications/{app_id}",
        json={**SAMPLE_APPLICATION, "status": "Interview"},
        headers=auth_headers,
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["job_description"] == "Python FastAPI SQL"
    assert update_resp.json()["status"] == "Interview"


def test_search_matches_role_escapes_wildcards_and_sorts_by_role(client, auth_headers):
    client.post(
        "/applications",
        json={**SAMPLE_APPLICATION, "company": "Beta Co", "role": "Backend Engineer"},
        headers=auth_headers,
    )
    client.post(
        "/applications",
        json={**SAMPLE_APPLICATION, "company": "Alpha Co", "role": "100% Data Analyst"},
        headers=auth_headers,
    )

    by_role = client.get("/applications?search=Backend", headers=auth_headers).json()
    assert by_role["total"] == 1
    assert by_role["items"][0]["company"] == "Beta Co"

    # Literal '%' must not match unrelated rows
    by_pct = client.get("/applications?search=%25", headers=auth_headers).json()
    assert by_pct["total"] == 1
    assert by_pct["items"][0]["company"] == "Alpha Co"

    sorted_apps = client.get("/applications?sort_by=role&order=asc", headers=auth_headers).json()
    assert sorted_apps["items"][0]["role"] == "100% Data Analyst"


def test_analytics_upcoming_only_counts_scheduled_future(client, auth_headers):
    app_id = _create_app(client, auth_headers)
    for round_name, result in [
        ("Future Scheduled", "Scheduled"),
        ("Future Completed", "Completed"),
        ("Future Cancelled", "Cancelled"),
    ]:
        client.post(
            "/interviews",
            json={
                "application_id": app_id,
                "round": round_name,
                "date": "2099-05-01",
                "time": "10:00:00",
                "interviewer": "Panel",
                "notes": "",
                "result": result,
            },
            headers=auth_headers,
        )

    analytics = client.get("/analytics", headers=auth_headers).json()
    assert analytics["interviews"]["total"] == 3
    assert analytics["interviews"]["upcoming"] == 1


def test_app_resume_ownership_and_corrupt_pdf_ats(client, auth_headers, auth_headers_b):
    payload = {**SAMPLE_APPLICATION, "job_description": "Python SQL"}
    app_id = client.post("/applications", json=payload, headers=auth_headers).json()["id"]

    corrupt = io.BytesIO(b"%PDF-1.4\nnot valid pdf body")
    up = client.post(
        f"/resume/application/{app_id}/upload",
        files={"file": ("bad.pdf", corrupt, "application/pdf")},
        headers=auth_headers,
    )
    assert up.status_code == 201

    # Other user cannot download or delete this resume
    assert client.get(f"/resume/application/{app_id}/download", headers=auth_headers_b).status_code == 403
    assert client.delete(f"/resume/application/{app_id}", headers=auth_headers_b).status_code == 403

    # Corrupt PDF returns 400, not 500
    ats = client.get(f"/resume/application/{app_id}/ats-match", headers=auth_headers)
    assert ats.status_code == 400


def test_config_rejects_disallowed_jwt_algorithm():
    from app.config import Settings

    with pytest.raises(ValueError):
        Settings(
            DATABASE_URL="postgresql+psycopg://u:p@localhost:5432/db",
            SECRET_KEY="x" * 32,
            ALGORITHM="none",
            ACCESS_TOKEN_EXPIRE_MINUTES=30,
        )


def test_delete_account_removes_user_and_data(client, auth_headers):
    app_resp = client.post(
        "/applications",
        json={"company": "DeleteCo", "role": "Engineer", "salary": 100000, "status": "Applied"},
        headers=auth_headers,
    )
    assert app_resp.status_code == 201
    app_id = app_resp.json()["id"]

    iv_resp = client.post(
        "/interviews",
        json={
            "application_id": app_id,
            "round": "Phone Screen",
            "date": "2027-01-10",
            "time": "10:00:00",
            "interviewer": "Alex",
            "notes": "Initial call",
            "result": "Scheduled",
        },
        headers=auth_headers,
    )
    assert iv_resp.status_code == 201

    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n"
    up_resp = client.post(
        f"/resume/application/{app_id}/upload",
        files={"file": ("cv.pdf", pdf_bytes, "application/pdf")},
        headers=auth_headers,
    )
    assert up_resp.status_code == 201
    dl_resp = client.get(f"/resume/application/{app_id}/download?inline=true", headers=auth_headers)
    assert dl_resp.status_code == 200
    assert dl_resp.content == pdf_bytes
    assert dl_resp.headers["content-type"] == "application/pdf"

    del_resp = client.delete("/auth/account", headers=auth_headers)
    assert del_resp.status_code == 204

    me_resp = client.get("/auth/me", headers=auth_headers)
    assert me_resp.status_code == 401


def test_change_password_and_reset_flow(client, auth_headers):
    from unittest.mock import patch

    bad = client.post(
        "/auth/change-password",
        json={"current_password": "wrongpassword", "new_password": "NewPassword123!"},
        headers=auth_headers,
    )
    assert bad.status_code == 400

    old_refresh = client.cookies.get("refresh_token")
    ok = client.post(
        "/auth/change-password",
        json={"current_password": "securepassword123", "new_password": "NewPassword123!"},
        headers=auth_headers,
    )
    assert ok.status_code == 200
    assert old_refresh
    client.cookies.set("refresh_token", old_refresh, path="/auth")
    assert client.post("/auth/refresh").status_code == 401

    # Forgot password returns generic 200 for unknown emails too
    unknown = client.post("/auth/forgot-password", json={"email": "nobody@example.com"})
    assert unknown.status_code == 200

    sent_urls = []
    with patch("app.routers.auth._send_reset_email", side_effect=lambda _to, url: sent_urls.append(url)):
        me = client.get("/auth/me", headers=auth_headers).json()
        fp = client.post("/auth/forgot-password", json={"email": me["email"]})
        assert fp.status_code == 200
    assert len(sent_urls) == 1
    raw_token = sent_urls[0].split("token=")[1]

    rst = client.post("/auth/reset-password", json={"token": raw_token, "new_password": "ResetPassword99!"})
    assert rst.status_code == 200

    # Token is single-use
    reuse = client.post("/auth/reset-password", json={"token": raw_token, "new_password": "AnotherPassword88!"})
    assert reuse.status_code == 400

    login_ok = client.post("/auth/login", data={"username": me["email"], "password": "ResetPassword99!"})
    assert login_ok.status_code == 200


def test_application_optional_detail_fields_and_url_validation(client, auth_headers):
    bad_url = client.post(
        "/applications",
        json={
            "company": "BadCo",
            "role": "Engineer",
            "salary": 120000,
            "status": "Applied",
            "job_url": "javascript:alert(1)",
        },
        headers=auth_headers,
    )
    assert bad_url.status_code == 422

    created = client.post(
        "/applications",
        json={
            "company": "DetailCo",
            "role": "Backend Engineer",
            "salary": 180000,
            "status": "Applied",
            "job_url": "https://detailco.example.com/jobs/1",
            "location": "Remote",
            "applied_date": "2026-12-27",
            "notes": "Referred by Sam",
        },
        headers=auth_headers,
    )
    assert created.status_code == 201
    app_id = created.json()["id"]

    # Omitting optional fields on PUT must preserve existing values
    upd = client.put(
        f"/applications/{app_id}",
        json={"company": "DetailCo", "role": "Backend Engineer", "salary": 190000, "status": "Interview"},
        headers=auth_headers,
    )
    assert upd.status_code == 200
    body = upd.json()
    assert body["job_url"] == "https://detailco.example.com/jobs/1"
    assert body["location"] == "Remote"
    assert body["applied_date"] == "2026-12-27"
    assert body["notes"] == "Referred by Sam"


def test_ats_synonym_matching():
    from app.routers.resume import _compute_ats_match

    res = _compute_ats_match(
        resume_text="Experienced with JS, k8s, and postgres pipelines.",
        job_description="Looking for JavaScript, Kubernetes, PostgreSQL, and Rust.",
    )
    assert "javascript" in res["matched_keywords"]
    assert "kubernetes" in res["matched_keywords"]
    assert "postgresql" in res["matched_keywords"]
    assert "rust" in res["missing_keywords"]
    assert res["match_score"] == 75

    rev = _compute_ats_match(
        resume_text="Built services with JavaScript, Kubernetes, and PostgreSQL.",
        job_description="Required js, k8s, and postgres.",
    )
    assert rev["match_score"] == 100


def test_shared_ownership_helpers_enforce_404_and_403(client, auth_headers, auth_headers_b):
    from app.auth.dependencies import get_owned_application, get_owned_interview
    from app.database import get_db
    from app.main import app as fastapi_app
    from app.models.user import User

    app_id = _create_app(client, auth_headers)
    iv_resp = client.post(
        "/interviews",
        json={
            "application_id": app_id,
            "round": "Tech",
            "date": "2026-12-30",
            "time": "10:00:00",
            "interviewer": "Sam",
            "notes": "Focus on Python",
            "result": "Scheduled",
        },
        headers=auth_headers,
    )
    assert iv_resp.status_code == 201
    iv_id = iv_resp.json()["id"]

    db_gen = fastapi_app.dependency_overrides[get_db]()
    db = next(db_gen)
    try:
        owner = db.query(User).filter(User.email == "usera@example.com").first()
        other = db.query(User).filter(User.email == "userb@example.com").first()
        assert owner is not None and other is not None

        assert get_owned_application(app_id, db, owner).id == app_id
        with pytest.raises(HTTPException) as exc:
            get_owned_application(app_id, db, other)
        assert exc.value.status_code == 403
        with pytest.raises(HTTPException) as exc:
            get_owned_application(999999, db, owner)
        assert exc.value.status_code == 404

        assert get_owned_interview(iv_id, db, owner).id == iv_id
        with pytest.raises(HTTPException) as exc:
            get_owned_interview(iv_id, db, other)
        assert exc.value.status_code == 403
        with pytest.raises(HTTPException) as exc:
            get_owned_interview(999999, db, owner)
        assert exc.value.status_code == 404
    finally:
        db_gen.close()


def test_cookie_auth_refresh_rotation_and_logout(client):
    client.post(
        "/auth/register",
        json={"name": "Cookie User", "email": "cookie@example.com", "password": "securepassword123"},
    )
    login_res = client.post(
        "/auth/login",
        data={"username": "cookie@example.com", "password": "securepassword123"},
    )
    assert login_res.status_code == 200
    assert "access_token" in client.cookies
    assert "refresh_token" in client.cookies
    old_refresh = client.cookies.get("refresh_token")

    # Cookie-only GET /auth/me works without Authorization header
    me = client.get("/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "cookie@example.com"

    # Cross-origin refresh request is rejected by CSRF origin check
    csrf_res = client.post("/auth/refresh", headers={"Origin": "https://evil.example"})
    assert csrf_res.status_code == 403

    # Refresh rotates refresh token
    ref = client.post("/auth/refresh")
    assert ref.status_code == 200
    new_refresh = client.cookies.get("refresh_token")
    assert new_refresh and new_refresh != old_refresh

    # Old refresh token is rejected
    client.cookies.set("refresh_token", old_refresh, path="/auth")
    bad_ref = client.post("/auth/refresh")
    assert bad_ref.status_code == 401

    # Logout clears cookies
    client.cookies.set("refresh_token", new_refresh, path="/auth")
    lo = client.post("/auth/logout")
    assert lo.status_code == 204
    assert "access_token" not in client.cookies
