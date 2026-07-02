"""Choublak backend API tests — auth, profile, discover, swipe, match, chat, konbit, safety."""
import os
import uuid
import time
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://bloom-together-7.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

DEMO_PW = "Choublak2026!"
EMMANUEL = "emmanuel@choublak.demo"
NAIKA = "naika@choublak.demo"

session = requests.Session()
session.headers.update({"Content-Type": "application/json"})


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# ---------- Health ----------
def test_health_root():
    r = session.get(f"{API}/")
    assert r.status_code == 200
    body = r.json()
    assert body.get("app") == "Choublak"


# ---------- Auth: register + login ----------
@pytest.fixture(scope="session")
def new_user():
    email = f"test_{uuid.uuid4().hex[:8]}@example.com"
    payload = {"email": email, "password": "TestPass123!", "name": "TEST User"}
    r = session.post(f"{API}/auth/register", json=payload)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "token" in data and "user" in data
    assert data["user"]["profile_complete"] is False
    return {"email": email, "password": payload["password"], "token": data["token"], "user": data["user"]}


def test_register_duplicate_rejected(new_user):
    r = session.post(f"{API}/auth/register", json={"email": new_user["email"], "password": "AnotherPw1!", "name": "Dup"})
    assert r.status_code == 400


def test_login_new_user(new_user):
    r = session.post(f"{API}/auth/login", json={"email": new_user["email"], "password": new_user["password"]})
    assert r.status_code == 200
    assert "token" in r.json()


def test_login_demo_emmanuel():
    r = session.post(f"{API}/auth/login", json={"email": EMMANUEL, "password": DEMO_PW})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["user"]["name"] == "Emmanuel"
    assert data["user"]["profile_complete"] is True


def test_login_wrong_password():
    r = session.post(f"{API}/auth/login", json={"email": EMMANUEL, "password": "wrong"})
    assert r.status_code == 401


@pytest.fixture(scope="session")
def emmanuel_token():
    r = session.post(f"{API}/auth/login", json={"email": EMMANUEL, "password": DEMO_PW})
    assert r.status_code == 200
    return r.json()["token"]


@pytest.fixture(scope="session")
def naika_token():
    r = session.post(f"{API}/auth/login", json={"email": NAIKA, "password": DEMO_PW})
    assert r.status_code == 200
    return r.json()["token"]


def test_me_returns_user(emmanuel_token):
    r = session.get(f"{API}/auth/me", headers=_auth(emmanuel_token))
    assert r.status_code == 200
    u = r.json()["user"]
    assert u["name"] == "Emmanuel"


def test_me_no_token():
    r = session.get(f"{API}/auth/me")
    assert r.status_code == 401


# ---------- Profile ----------
def test_profile_complete_flow(new_user):
    payload = {
        "name": "TEST Bloom",
        "age": 28,
        "gender": "women",
        "seeking": "men",
        "city": "Brooklyn",
        "state": "NY",
        "generation": "first-gen",
        "languages": ["Kreyòl", "English"],
        "kreyol_fluency": "fluent",
        "relationship_goal": "long-term",
        "interests": ["Konpa", "Food", "Books", "Travel"],
        "bio": "Testing bloom.",
    }
    r = session.put(f"{API}/profile/me", json=payload, headers=_auth(new_user["token"]))
    assert r.status_code == 200, r.text
    u = r.json()["user"]
    assert u["profile_complete"] is True
    assert u["age"] == 28
    # verify persistence
    r2 = session.get(f"{API}/auth/me", headers=_auth(new_user["token"]))
    assert r2.json()["user"]["profile_complete"] is True


# ---------- Discover ----------
def test_discover_for_emmanuel(emmanuel_token):
    r = session.get(f"{API}/discover", headers=_auth(emmanuel_token))
    assert r.status_code == 200
    profiles = r.json()["profiles"]
    assert isinstance(profiles, list)
    assert len(profiles) >= 1
    first = profiles[0]
    assert "compatibility" in first
    assert "shared_interests" in first
    # Emmanuel seeks women — must not return men
    for p in profiles:
        assert p.get("gender") == "women"
    # sorted descending by compatibility
    comps = [p["compatibility"] for p in profiles]
    assert comps == sorted(comps, reverse=True)


# ---------- Swipe + Match ----------
def test_swipe_and_reciprocal_match(emmanuel_token, naika_token):
    # Get Naika's user_id via /auth/me
    naika_me = session.get(f"{API}/auth/me", headers=_auth(naika_token)).json()["user"]
    emm_me = session.get(f"{API}/auth/me", headers=_auth(emmanuel_token)).json()["user"]

    # Clean previous swipes/matches so test is deterministic — undo repeatedly for both
    for tok in (emmanuel_token, naika_token):
        for _ in range(20):
            r = session.post(f"{API}/swipe/undo", headers=_auth(tok))
            if not r.json().get("ok"):
                break

    # Emmanuel likes Naïka (no reciprocal yet)
    r = session.post(f"{API}/swipe", json={"target_id": naika_me["user_id"], "action": "like"}, headers=_auth(emmanuel_token))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["ok"] is True
    assert body["is_match"] is False

    # Naïka likes Emmanuel back -> match
    r2 = session.post(f"{API}/swipe", json={"target_id": emm_me["user_id"], "action": "like"}, headers=_auth(naika_token))
    assert r2.status_code == 200
    b2 = r2.json()
    assert b2["is_match"] is True
    assert b2["match"]["match_id"].startswith("mch_")
    return b2["match"]["match_id"]


def test_swipe_self_rejected(emmanuel_token):
    me = session.get(f"{API}/auth/me", headers=_auth(emmanuel_token)).json()["user"]
    r = session.post(f"{API}/swipe", json={"target_id": me["user_id"], "action": "like"}, headers=_auth(emmanuel_token))
    assert r.status_code == 400


def test_swipe_undo(emmanuel_token):
    # perform a pass then undo
    r = session.get(f"{API}/discover", headers=_auth(emmanuel_token))
    profiles = r.json()["profiles"]
    if not profiles:
        pytest.skip("No discover profiles left")
    target = profiles[0]["user_id"]
    session.post(f"{API}/swipe", json={"target_id": target, "action": "pass"}, headers=_auth(emmanuel_token))
    u = session.post(f"{API}/swipe/undo", headers=_auth(emmanuel_token))
    assert u.status_code == 200
    assert u.json()["ok"] is True


# ---------- Matches + Messages ----------
def test_matches_and_messages(emmanuel_token, naika_token):
    # Ensure match exists
    test_swipe_and_reciprocal_match(emmanuel_token, naika_token)

    r = session.get(f"{API}/matches", headers=_auth(emmanuel_token))
    assert r.status_code == 200
    matches = r.json()["matches"]
    assert len(matches) >= 1
    match_id = matches[0]["match_id"]

    # empty messages -> icebreakers present
    m = session.get(f"{API}/messages/{match_id}", headers=_auth(emmanuel_token))
    assert m.status_code == 200
    mb = m.json()
    assert isinstance(mb["messages"], list)
    if len(mb["messages"]) == 0:
        assert len(mb["icebreakers"]) >= 1

    # send a message
    txt = f"TEST message {uuid.uuid4().hex[:6]}"
    s = session.post(f"{API}/messages", json={"match_id": match_id, "text": txt}, headers=_auth(emmanuel_token))
    assert s.status_code == 200, s.text
    assert s.json()["message"]["text"] == txt

    # verify persistence
    m2 = session.get(f"{API}/messages/{match_id}", headers=_auth(naika_token))
    assert m2.status_code == 200
    texts = [msg["text"] for msg in m2.json()["messages"]]
    assert txt in texts


# ---------- Konbit ----------
def test_konbit_events_list(emmanuel_token):
    r = session.get(f"{API}/konbit/events", headers=_auth(emmanuel_token))
    assert r.status_code == 200
    events = r.json()["events"]
    assert len(events) >= 6
    for e in events:
        assert "event_id" in e
        assert "rsvp_count" in e
        assert "is_rsvped" in e


def test_konbit_filter_category(emmanuel_token):
    r = session.get(f"{API}/konbit/events", params={"category": "konpa-night"}, headers=_auth(emmanuel_token))
    assert r.status_code == 200
    events = r.json()["events"]
    assert len(events) >= 1
    for e in events:
        assert e["category"] == "konpa-night"


def test_konbit_rsvp_toggle(emmanuel_token):
    r = session.get(f"{API}/konbit/events", headers=_auth(emmanuel_token))
    ev = r.json()["events"][0]
    eid = ev["event_id"]
    initial = ev["is_rsvped"]

    r1 = session.post(f"{API}/konbit/events/{eid}/rsvp", headers=_auth(emmanuel_token))
    assert r1.status_code == 200
    assert r1.json()["rsvped"] == (not initial)

    r2 = session.post(f"{API}/konbit/events/{eid}/rsvp", headers=_auth(emmanuel_token))
    assert r2.status_code == 200
    assert r2.json()["rsvped"] == initial


# ---------- Trust & Safety ----------
def test_report_creates(emmanuel_token, naika_token):
    naika = session.get(f"{API}/auth/me", headers=_auth(naika_token)).json()["user"]
    r = session.post(f"{API}/report", json={"target_id": naika["user_id"], "reason": "spam", "details": "TEST"}, headers=_auth(emmanuel_token))
    assert r.status_code == 200
    assert r.json()["ok"] is True


def test_verify_selfie_mock(new_user):
    r = session.post(f"{API}/verify/selfie", headers=_auth(new_user["token"]))
    assert r.status_code == 200
    assert r.json()["verified"] is True
    m = session.get(f"{API}/auth/me", headers=_auth(new_user["token"]))
    assert m.json()["user"]["verified"] is True


def test_block_removes_match(emmanuel_token, naika_token):
    # ensure match
    test_swipe_and_reciprocal_match(emmanuel_token, naika_token)
    naika = session.get(f"{API}/auth/me", headers=_auth(naika_token)).json()["user"]
    r = session.post(f"{API}/block/{naika['user_id']}", headers=_auth(emmanuel_token))
    assert r.status_code == 200
    # confirm match is gone for emmanuel
    matches = session.get(f"{API}/matches", headers=_auth(emmanuel_token)).json()["matches"]
    assert not any(naika["user_id"] in [m["other"]["user_id"]] for m in matches)


# ---------- Google Auth (skipped without real session) ----------
def test_google_session_invalid():
    r = session.post(f"{API}/auth/google/session", json={"session_id": "invalid-fake-session-id"})
    # Should return 401 (invalid) — do not accept 500
    assert r.status_code in (401, 400), f"Unexpected status: {r.status_code} body={r.text}"
