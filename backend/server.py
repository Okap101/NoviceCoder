"""Choublak backend — Haitian-American dating platform.

Endpoints under /api. MongoDB storage. JWT + Emergent Google Auth.
"""

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header, Request
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import secrets
from pathlib import Path
from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional, Literal
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt as pyjwt
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ.get("JWT_SECRET", "choublak-dev-secret-change-in-prod")
JWT_ALGO = "HS256"
JWT_TTL_DAYS = 30

app = FastAPI(title="Choublak API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("choublak")


# ---------- helpers ----------
def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def make_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def issue_jwt(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "iat": int(now_utc().timestamp()),
        "exp": int((now_utc() + timedelta(days=JWT_TTL_DAYS)).timestamp()),
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


async def get_user_from_token(token: str) -> Optional[dict]:
    """Resolve either a JWT (email/password users) or an Emergent session token."""
    if not token:
        return None
    # Try JWT first
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
        user_id = payload.get("user_id")
        if user_id:
            user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
            if user:
                return user
    except pyjwt.PyJWTError:
        pass
    # Fallback: Emergent session token
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        return None
    expires_at = session.get("expires_at")
    if isinstance(expires_at, datetime):
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < now_utc():
            return None
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    return user


async def current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.split(" ", 1)[1].strip()
    user = await get_user_from_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return user


def public_user(u: dict) -> dict:
    """Return only fields safe to expose."""
    return {
        "user_id": u.get("user_id"),
        "name": u.get("name"),
        "age": u.get("age"),
        "gender": u.get("gender"),
        "city": u.get("city"),
        "state": u.get("state"),
        "bio": u.get("bio"),
        "photos": u.get("photos", []),
        "generation": u.get("generation"),
        "languages": u.get("languages", []),
        "kreyol_fluency": u.get("kreyol_fluency"),
        "relationship_goal": u.get("relationship_goal"),
        "religion": u.get("religion"),
        "interests": u.get("interests", []),
        "verified": u.get("verified", False),
        "profile_complete": u.get("profile_complete", False),
    }


# ---------- models ----------
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class GoogleSessionIn(BaseModel):
    session_id: str


class ProfileIn(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    seeking: Optional[str] = None  # "men","women","everyone"
    city: Optional[str] = None
    state: Optional[str] = None
    bio: Optional[str] = None
    photos: Optional[List[str]] = None  # base64 data URIs
    generation: Optional[Literal["born-in-haiti", "came-as-child", "first-gen", "second-gen"]] = None
    languages: Optional[List[str]] = None
    kreyol_fluency: Optional[Literal["fluent", "conversational", "basic", "learning"]] = None
    relationship_goal: Optional[Literal["marriage", "long-term", "dating", "friendship"]] = None
    religion: Optional[str] = None
    interests: Optional[List[str]] = None


class SwipeIn(BaseModel):
    target_id: str
    action: Literal["like", "pass", "superlike"]


class MessageIn(BaseModel):
    match_id: str
    text: str


class KonbitEventIn(BaseModel):
    title: str
    description: str
    category: str  # "konpa-night","cookout","church","professional","charity","festival"
    date_iso: str
    city: str
    state: str
    image_url: Optional[str] = None


class ReportIn(BaseModel):
    target_id: str
    reason: str
    details: Optional[str] = None


# ---------- routes: auth ----------
@api_router.get("/")
async def root():
    return {"app": "Choublak", "status": "blooming"}


@api_router.post("/auth/register")
async def register(payload: RegisterIn):
    existing = await db.users.find_one({"email": payload.email.lower()}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = make_id("usr")
    user = {
        "user_id": user_id,
        "email": payload.email.lower(),
        "password_hash": hash_password(payload.password),
        "name": payload.name,
        "auth_provider": "password",
        "photos": [],
        "interests": [],
        "languages": [],
        "verified": False,
        "profile_complete": False,
        "created_at": now_utc(),
    }
    await db.users.insert_one(user)
    token = issue_jwt(user_id)
    return {"token": token, "user": public_user(user)}


@api_router.post("/auth/login")
async def login(payload: LoginIn):
    user = await db.users.find_one({"email": payload.email.lower()}, {"_id": 0})
    if not user or not user.get("password_hash"):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = issue_jwt(user["user_id"])
    return {"token": token, "user": public_user(user)}


@api_router.post("/auth/google/session")
async def google_session(payload: GoogleSessionIn):
    """Exchange Emergent session_id for a stored session_token and app user."""
    async with httpx.AsyncClient(timeout=15.0) as http:
        r = await http.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": payload.session_id},
        )
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid Google session")
    data = r.json()
    email = (data.get("email") or "").lower()
    if not email:
        raise HTTPException(status_code=400, detail="Google session missing email")
    session_token = data.get("session_token")
    if not session_token:
        raise HTTPException(status_code=400, detail="Missing session_token")

    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
    else:
        user_id = make_id("usr")
        new_user = {
            "user_id": user_id,
            "email": email,
            "name": data.get("name") or email.split("@")[0],
            "picture": data.get("picture"),
            "auth_provider": "google",
            "photos": [data.get("picture")] if data.get("picture") else [],
            "interests": [],
            "languages": [],
            "verified": False,
            "profile_complete": False,
            "created_at": now_utc(),
        }
        await db.users.insert_one(new_user)
        existing = new_user

    await db.user_sessions.update_one(
        {"session_token": session_token},
        {
            "$set": {
                "session_token": session_token,
                "user_id": user_id,
                "expires_at": now_utc() + timedelta(days=7),
                "created_at": now_utc(),
            }
        },
        upsert=True,
    )
    return {"token": session_token, "user": public_user(existing)}


@api_router.get("/auth/me")
async def me(user=Depends(current_user)):
    return {"user": public_user(user)}


@api_router.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# ---------- routes: profile ----------
@api_router.get("/profile/me")
async def get_my_profile(user=Depends(current_user)):
    return {"user": public_user(user)}


@api_router.put("/profile/me")
async def update_profile(payload: ProfileIn, user=Depends(current_user)):
    updates = {k: v for k, v in payload.dict().items() if v is not None}
    # Determine completion
    merged = {**user, **updates}
    required = ["name", "age", "gender", "city", "generation", "interests"]
    if all(merged.get(k) for k in required) and len(merged.get("interests", [])) >= 3:
        updates["profile_complete"] = True
    updates["updated_at"] = now_utc()
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": updates})
    fresh = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return {"user": public_user(fresh)}


@api_router.post("/verify/selfie")
async def verify_selfie(user=Depends(current_user)):
    """MOCK: mark user as verified — in production this would check a selfie."""
    await db.users.update_one(
        {"user_id": user["user_id"]}, {"$set": {"verified": True, "verified_at": now_utc()}}
    )
    return {"ok": True, "verified": True}


# ---------- routes: discover / swipe / match ----------
@api_router.get("/discover")
async def discover(user=Depends(current_user), limit: int = 20):
    # Users I've already swiped on
    swipes = await db.swipes.find({"actor_id": user["user_id"]}, {"_id": 0}).to_list(1000)
    seen_ids = {s["target_id"] for s in swipes}
    seen_ids.add(user["user_id"])

    seeking = user.get("seeking")
    my_gender = user.get("gender")

    query: dict = {"user_id": {"$nin": list(seen_ids)}, "profile_complete": True}
    if seeking and seeking != "everyone":
        query["gender"] = {"$in": ["men" if seeking == "men" else "women"]} if seeking in ("men", "women") else {"$exists": True}

    candidates = await db.users.find(query, {"_id": 0}).to_list(200)

    # Simple compatibility score: shared interests + shared languages + same relationship goal
    my_interests = set(user.get("interests", []))
    my_langs = set(user.get("languages", []))
    my_goal = user.get("relationship_goal")
    my_gen = user.get("generation")

    scored = []
    for c in candidates:
        # Skip candidates that also filter me out by their "seeking"
        c_seeking = c.get("seeking")
        if c_seeking and c_seeking != "everyone" and my_gender:
            if c_seeking != my_gender:
                continue
        shared_i = len(my_interests & set(c.get("interests", [])))
        shared_l = len(my_langs & set(c.get("languages", [])))
        goal_match = 1 if my_goal and c.get("relationship_goal") == my_goal else 0
        gen_match = 1 if my_gen and c.get("generation") == my_gen else 0
        score = shared_i * 10 + shared_l * 5 + goal_match * 8 + gen_match * 3
        scored.append((score, c))

    scored.sort(key=lambda x: -x[0])
    result = []
    for score, c in scored[:limit]:
        p = public_user(c)
        p["compatibility"] = min(99, 40 + score * 3)
        p["shared_interests"] = list(my_interests & set(c.get("interests", [])))[:3]
        result.append(p)
    return {"profiles": result}


@api_router.post("/swipe")
async def swipe(payload: SwipeIn, user=Depends(current_user)):
    if payload.target_id == user["user_id"]:
        raise HTTPException(status_code=400, detail="Cannot swipe on yourself")
    target = await db.users.find_one({"user_id": payload.target_id}, {"_id": 0})
    if not target:
        raise HTTPException(status_code=404, detail="Target not found")

    await db.swipes.update_one(
        {"actor_id": user["user_id"], "target_id": payload.target_id},
        {
            "$set": {
                "actor_id": user["user_id"],
                "target_id": payload.target_id,
                "action": payload.action,
                "created_at": now_utc(),
            }
        },
        upsert=True,
    )

    is_match = False
    match_doc = None
    if payload.action in ("like", "superlike"):
        reverse = await db.swipes.find_one(
            {
                "actor_id": payload.target_id,
                "target_id": user["user_id"],
                "action": {"$in": ["like", "superlike"]},
            },
            {"_id": 0},
        )
        if reverse:
            match_id = make_id("mch")
            # Ensure not already matched
            existing_match = await db.matches.find_one(
                {"users": {"$all": [user["user_id"], payload.target_id]}}, {"_id": 0}
            )
            if existing_match:
                match_doc = existing_match
            else:
                match_doc = {
                    "match_id": match_id,
                    "users": [user["user_id"], payload.target_id],
                    "created_at": now_utc(),
                    "last_message_at": None,
                }
                await db.matches.insert_one(match_doc)
                match_doc = {k: v for k, v in match_doc.items() if k != "_id"}
            is_match = True

    return {
        "ok": True,
        "is_match": is_match,
        "match": {
            "match_id": match_doc["match_id"],
            "other": public_user(target),
        }
        if match_doc
        else None,
    }


@api_router.post("/swipe/undo")
async def undo_swipe(user=Depends(current_user)):
    last = await db.swipes.find({"actor_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).limit(1).to_list(1)
    if not last:
        return {"ok": False}
    s = last[0]
    await db.swipes.delete_one({"actor_id": user["user_id"], "target_id": s["target_id"]})
    # If a match existed from that swipe, remove it
    await db.matches.delete_one({"users": {"$all": [user["user_id"], s["target_id"]]}})
    return {"ok": True, "undone": s["target_id"]}


@api_router.get("/matches")
async def list_matches(user=Depends(current_user)):
    matches = await db.matches.find({"users": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    out = []
    for m in matches:
        other_id = [u for u in m["users"] if u != user["user_id"]][0]
        other = await db.users.find_one({"user_id": other_id}, {"_id": 0})
        if not other:
            continue
        last_msg = await db.messages.find_one({"match_id": m["match_id"]}, {"_id": 0}, sort=[("created_at", -1)])
        out.append(
            {
                "match_id": m["match_id"],
                "other": public_user(other),
                "created_at": m["created_at"].isoformat() if isinstance(m["created_at"], datetime) else m["created_at"],
                "last_message": last_msg["text"] if last_msg else None,
                "last_message_at": last_msg["created_at"].isoformat() if last_msg and isinstance(last_msg["created_at"], datetime) else None,
            }
        )
    return {"matches": out}


# ---------- routes: chat ----------
ICEBREAKERS = [
    "What's your favorite Konpa song of all time?",
    "Griot or lambi — which are you ordering first?",
    "Best Haitian family gathering memory?",
    "Which artist would you want to see live — Kai, T-Vice, or Nu Look?",
    "What part of Haiti does your family come from?",
    "Sunday church or Sunday soccer?",
    "Favorite proverb your grandmother used to say?",
]


@api_router.get("/messages/{match_id}")
async def get_messages(match_id: str, user=Depends(current_user)):
    match = await db.matches.find_one({"match_id": match_id, "users": user["user_id"]}, {"_id": 0})
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    msgs = await db.messages.find({"match_id": match_id}, {"_id": 0}).sort("created_at", 1).to_list(1000)
    for m in msgs:
        if isinstance(m.get("created_at"), datetime):
            m["created_at"] = m["created_at"].isoformat()
    other_id = [u for u in match["users"] if u != user["user_id"]][0]
    other = await db.users.find_one({"user_id": other_id}, {"_id": 0})
    return {
        "messages": msgs,
        "other": public_user(other) if other else None,
        "icebreakers": ICEBREAKERS[:4] if not msgs else [],
    }


@api_router.post("/messages")
async def send_message(payload: MessageIn, user=Depends(current_user)):
    match = await db.matches.find_one({"match_id": payload.match_id, "users": user["user_id"]}, {"_id": 0})
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    if not payload.text.strip():
        raise HTTPException(status_code=400, detail="Empty message")
    msg = {
        "message_id": make_id("msg"),
        "match_id": payload.match_id,
        "sender_id": user["user_id"],
        "text": payload.text.strip()[:1000],
        "created_at": now_utc(),
    }
    await db.messages.insert_one(msg)
    await db.matches.update_one(
        {"match_id": payload.match_id}, {"$set": {"last_message_at": now_utc()}}
    )
    msg_out = {k: v for k, v in msg.items() if k != "_id"}
    msg_out["created_at"] = msg["created_at"].isoformat()
    return {"message": msg_out}


# ---------- routes: konbit boards ----------
@api_router.get("/konbit/events")
async def list_events(city: Optional[str] = None, category: Optional[str] = None, user=Depends(current_user)):
    q: dict = {}
    if city:
        q["city"] = city
    if category and category != "all":
        q["category"] = category
    events = await db.konbit_events.find(q, {"_id": 0}).sort("date_iso", 1).to_list(200)
    for e in events:
        rsvps = await db.konbit_rsvps.count_documents({"event_id": e["event_id"]})
        e["rsvp_count"] = rsvps
        e["is_rsvped"] = bool(
            await db.konbit_rsvps.find_one({"event_id": e["event_id"], "user_id": user["user_id"]}, {"_id": 0})
        )
    return {"events": events}


@api_router.post("/konbit/events")
async def create_event(payload: KonbitEventIn, user=Depends(current_user)):
    ev = {
        "event_id": make_id("evt"),
        "title": payload.title,
        "description": payload.description,
        "category": payload.category,
        "date_iso": payload.date_iso,
        "city": payload.city,
        "state": payload.state,
        "image_url": payload.image_url,
        "created_by": user["user_id"],
        "created_at": now_utc(),
    }
    await db.konbit_events.insert_one(ev)
    out = {k: v for k, v in ev.items() if k != "_id"}
    out["created_at"] = ev["created_at"].isoformat()
    return {"event": out}


@api_router.post("/konbit/events/{event_id}/rsvp")
async def rsvp_event(event_id: str, user=Depends(current_user)):
    ev = await db.konbit_events.find_one({"event_id": event_id}, {"_id": 0})
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    existing = await db.konbit_rsvps.find_one(
        {"event_id": event_id, "user_id": user["user_id"]}, {"_id": 0}
    )
    if existing:
        await db.konbit_rsvps.delete_one({"event_id": event_id, "user_id": user["user_id"]})
        return {"ok": True, "rsvped": False}
    await db.konbit_rsvps.insert_one(
        {"event_id": event_id, "user_id": user["user_id"], "created_at": now_utc()}
    )
    return {"ok": True, "rsvped": True}


# ---------- routes: trust & safety ----------
@api_router.post("/report")
async def report(payload: ReportIn, user=Depends(current_user)):
    await db.reports.insert_one(
        {
            "report_id": make_id("rpt"),
            "reporter_id": user["user_id"],
            "target_id": payload.target_id,
            "reason": payload.reason,
            "details": payload.details,
            "created_at": now_utc(),
        }
    )
    return {"ok": True}


@api_router.post("/block/{target_id}")
async def block_user(target_id: str, user=Depends(current_user)):
    await db.blocks.update_one(
        {"actor_id": user["user_id"], "target_id": target_id},
        {"$set": {"actor_id": user["user_id"], "target_id": target_id, "created_at": now_utc()}},
        upsert=True,
    )
    # Remove any match
    await db.matches.delete_many({"users": {"$all": [user["user_id"], target_id]}})
    return {"ok": True}


# ---------- seed data ----------
DEMO_PHOTOS = {
    "female": [
        "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=800",
        "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=800",
        "https://images.unsplash.com/photo-1595152772835-219674b2a8a6?w=800",
        "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=800",
        "https://images.unsplash.com/photo-1618085222100-93f0eecad0aa?w=800",
        "https://images.unsplash.com/photo-1607746882042-944635dfe10e?w=800",
        "https://images.unsplash.com/photo-1616683693504-3ea7e9ad6fec?w=800",
    ],
    "male": [
        "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800",
        "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=800",
        "https://images.unsplash.com/photo-1531590878845-12627191e687?w=800",
        "https://images.unsplash.com/photo-1546587348-d12660c30c50?w=800",
        "https://images.unsplash.com/photo-1507081323647-4d250478b919?w=800",
        "https://images.unsplash.com/photo-1489424731084-a5d8b219a5bb?w=800",
        "https://images.unsplash.com/photo-1552058544-f2b08422138a?w=800",
    ],
}

DEMO_USERS = [
    {"name": "Naïka", "age": 27, "gender": "women", "seeking": "men", "city": "Brooklyn", "state": "NY",
     "generation": "first-gen", "kreyol_fluency": "fluent", "languages": ["Kreyòl", "English", "French"],
     "relationship_goal": "long-term", "religion": "Catholic",
     "interests": ["Konpa", "Food", "Travel", "Books", "Gospel"],
     "bio": "Brooklyn-based nurse. Kompa keeps me alive. Looking for someone who values family and can keep up on the dance floor."},
    {"name": "Wideline", "age": 29, "gender": "women", "seeking": "men", "city": "Miami", "state": "FL",
     "generation": "came-as-child", "kreyol_fluency": "fluent", "languages": ["Kreyòl", "English"],
     "relationship_goal": "marriage", "religion": "Protestant",
     "interests": ["Gospel", "Volunteering", "Food", "Carnival", "Konpa"],
     "bio": "Marketing manager. Little Haiti raised me. Faith, family, and griot forever."},
    {"name": "Fabiola", "age": 25, "gender": "women", "seeking": "men", "city": "Boston", "state": "MA",
     "generation": "second-gen", "kreyol_fluency": "conversational", "languages": ["English", "Kreyòl"],
     "relationship_goal": "dating", "religion": "Spiritual",
     "interests": ["Afrobeats", "Books", "Travel", "Hip-Hop", "Professional networking"],
     "bio": "Grad student at BU. Yes I understand Kreyòl but respond in English 😅. Big on books and beach trips."},
    {"name": "Sabine", "age": 31, "gender": "women", "seeking": "men", "city": "Orlando", "state": "FL",
     "generation": "first-gen", "kreyol_fluency": "fluent", "languages": ["Kreyòl", "English", "French"],
     "relationship_goal": "marriage", "religion": "Catholic",
     "interests": ["Konpa", "Zouk", "Food", "Soccer", "Travel"],
     "bio": "Small business owner. Not here to play games — sispann lave men w siye l atè."},
    {"name": "Stephanie", "age": 28, "gender": "women", "seeking": "men", "city": "Silver Spring", "state": "MD",
     "generation": "first-gen", "kreyol_fluency": "fluent", "languages": ["Kreyòl", "English", "French"],
     "relationship_goal": "long-term", "religion": "Catholic",
     "interests": ["Books", "Travel", "Food", "Konpa", "Professional networking"],
     "bio": "Policy analyst in DC. Born in Jérémie. Weekend chef, weekday runner."},
    {"name": "Christelle", "age": 26, "gender": "women", "seeking": "men", "city": "Montréal", "state": "QC",
     "country": "CA",
     "generation": "second-gen", "kreyol_fluency": "conversational", "languages": ["French", "English", "Kreyòl"],
     "relationship_goal": "dating", "religion": "Catholic",
     "interests": ["Konpa", "Zouk", "Books", "Carnival", "Afrobeats"],
     "bio": "UdeM grad. Rosemont raised. Montréal winters are cold but I'm not."},
    {"name": "Melissa", "age": 30, "gender": "women", "seeking": "men", "city": "Laval", "state": "QC",
     "country": "CA",
     "generation": "first-gen", "kreyol_fluency": "fluent", "languages": ["Kreyòl", "French", "English"],
     "relationship_goal": "marriage", "religion": "Protestant",
     "interests": ["Gospel", "Volunteering", "Konpa", "Food", "Soccer"],
     "bio": "Infirmière au CHUM. Faith and family come first. Serious inquiries only."},
    {"name": "Emmanuel", "age": 30, "gender": "men", "seeking": "women", "city": "Brooklyn", "state": "NY",
     "generation": "came-as-child", "kreyol_fluency": "fluent", "languages": ["Kreyòl", "English"],
     "relationship_goal": "long-term", "religion": "Protestant",
     "interests": ["Konpa", "Soccer", "Food", "Gospel", "Books"],
     "bio": "Software engineer, part-time DJ at Konpa nights in Flatbush. Family man in training."},
    {"name": "Widlyn", "age": 33, "gender": "men", "seeking": "women", "city": "Miami", "state": "FL",
     "generation": "first-gen", "kreyol_fluency": "fluent", "languages": ["Kreyòl", "English", "French"],
     "relationship_goal": "marriage", "religion": "Catholic",
     "interests": ["Konpa", "Rabòday", "Travel", "Food", "Carnival"],
     "bio": "Nurse anesthetist. Born in Cap-Haïtien. Looking for a queen to build with."},
    {"name": "Ricardo", "age": 28, "gender": "men", "seeking": "women", "city": "Newark", "state": "NJ",
     "generation": "second-gen", "kreyol_fluency": "conversational", "languages": ["English", "Kreyòl"],
     "relationship_goal": "dating", "religion": "Spiritual",
     "interests": ["Hip-Hop", "Afrobeats", "Soccer", "Books", "Professional networking"],
     "bio": "Financial analyst. Grew up in Newark, roots in Jacmel. Let's grab griot and talk life."},
    {"name": "Jean-Marc", "age": 35, "gender": "men", "seeking": "women", "city": "Boston", "state": "MA",
     "generation": "born-in-haiti", "kreyol_fluency": "fluent", "languages": ["Kreyòl", "French", "English"],
     "relationship_goal": "marriage", "religion": "Catholic",
     "interests": ["Konpa", "Gospel", "Volunteering", "Food", "Books"],
     "bio": "Doctor. Left Pòtoprens at 22. Faith, family, and a good pot of soup joumou are non-negotiable."},
    {"name": "Kervens", "age": 27, "gender": "men", "seeking": "women", "city": "Atlanta", "state": "GA",
     "generation": "second-gen", "kreyol_fluency": "basic", "languages": ["English", "Kreyòl"],
     "relationship_goal": "long-term", "religion": "Spiritual",
     "interests": ["Afrobeats", "Hip-Hop", "Travel", "Professional networking", "Soccer"],
     "bio": "Startup founder in Atlanta. Roots in Léogâne. Learning my Kreyòl one week at a time."},
    {"name": "Steeve", "age": 32, "gender": "men", "seeking": "women", "city": "Montréal", "state": "QC",
     "country": "CA",
     "generation": "first-gen", "kreyol_fluency": "fluent", "languages": ["Kreyòl", "French", "English"],
     "relationship_goal": "marriage", "religion": "Catholic",
     "interests": ["Konpa", "Soccer", "Food", "Volunteering", "Travel"],
     "bio": "Ingénieur civil. Montréal-Nord. Family means everything — la fanmi, se tout."},
    {"name": "Marckenson", "age": 29, "gender": "men", "seeking": "women", "city": "Ottawa", "state": "ON",
     "country": "CA",
     "generation": "came-as-child", "kreyol_fluency": "fluent", "languages": ["Kreyòl", "French", "English"],
     "relationship_goal": "long-term", "religion": "Protestant",
     "interests": ["Gospel", "Books", "Professional networking", "Food", "Konpa"],
     "bio": "Policy advisor on Parliament Hill. Bilingual heart, Haitian soul."},
]

DEMO_EVENTS = [
    {"title": "Konpa Nights Brooklyn", "category": "konpa-night", "city": "Brooklyn", "state": "NY",
     "description": "Live band Friday night at Kings Theatre. Featuring Kai and special guests. Doors 9pm.",
     "date_iso": "2026-03-14T21:00:00Z",
     "image_url": "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=800"},
    {"title": "Haitian Professionals Mixer", "category": "professional", "city": "Miami", "state": "FL",
     "description": "Network with Haitian-American doctors, lawyers, engineers, entrepreneurs. Light bites and rum punch.",
     "date_iso": "2026-03-08T18:30:00Z",
     "image_url": "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=800"},
    {"title": "Community Cookout in Little Haiti", "category": "cookout", "city": "Miami", "state": "FL",
     "description": "Griot, diri kole, akra, and pikliz. Bring your family. Free entry — donations welcome.",
     "date_iso": "2026-03-22T14:00:00Z",
     "image_url": "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800"},
    {"title": "Sunday Gospel Service", "category": "church", "city": "Boston", "state": "MA",
     "description": "Bilingual worship in Kreyòl and English. All are welcome. Coffee hour after service.",
     "date_iso": "2026-03-09T10:30:00Z",
     "image_url": "https://images.unsplash.com/photo-1438032005730-c779502df39b?w=800"},
    {"title": "Ayiti Charity 5K Run", "category": "charity", "city": "Orlando", "state": "FL",
     "description": "Run to raise funds for schools in Gonaïves. T-shirt included with registration.",
     "date_iso": "2026-04-05T08:00:00Z",
     "image_url": "https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=800"},
    {"title": "Haitian Flag Day Festival", "category": "festival", "city": "Brooklyn", "state": "NY",
     "description": "All-day celebration on Nostrand Ave. Food vendors, live music, family activities.",
     "date_iso": "2026-05-18T12:00:00Z",
     "image_url": "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=800"},
]


async def seed_data():
    # Indexes
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.matches.create_index("users")
    await db.swipes.create_index([("actor_id", 1), ("target_id", 1)], unique=True)

    # Demo users
    import unicodedata
    def slug(name: str) -> str:
        n = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
        return n.lower().replace("-", "").replace(" ", "")

    existing_count = await db.users.count_documents({"email": {"$regex": "@choublak.demo$"}})
    if existing_count == 0:
        for i, du in enumerate(DEMO_USERS):
            photos_pool = DEMO_PHOTOS["female"] if du["gender"] == "women" else DEMO_PHOTOS["male"]
            photo = photos_pool[i % len(photos_pool)]
            user_id = make_id("usr")
            u = {
                "user_id": user_id,
                "email": f"{slug(du['name'])}@choublak.demo",
                "password_hash": hash_password("Choublak2026!"),
                "auth_provider": "password",
                "verified": True,
                "profile_complete": True,
                "photos": [photo],
                "created_at": now_utc(),
                **du,
            }
            await db.users.insert_one(u)
        logger.info(f"Seeded {len(DEMO_USERS)} demo users")

    # Demo events
    ev_count = await db.konbit_events.count_documents({})
    if ev_count == 0:
        for e in DEMO_EVENTS:
            ev = {
                "event_id": make_id("evt"),
                "created_by": "seed",
                "created_at": now_utc(),
                **e,
            }
            await db.konbit_events.insert_one(ev)
        logger.info(f"Seeded {len(DEMO_EVENTS)} konbit events")


@app.on_event("startup")
async def on_startup():
    await seed_data()


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
