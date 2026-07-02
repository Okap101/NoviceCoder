// Choublak API client — thin wrapper around the FastAPI backend.
import { storage } from "@/src/utils/storage";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;
const TOKEN_KEY = "choublak_token";

export async function getToken(): Promise<string | null> {
  return (await storage.secureGet(TOKEN_KEY, "")) || null;
}

export async function setToken(token: string) {
  await storage.secureSet(TOKEN_KEY, token);
}

export async function clearToken() {
  await storage.secureRemove(TOKEN_KEY);
}

async function request<T>(
  path: string,
  opts: { method?: string; body?: any; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.auth !== false) {
    const t = await getToken();
    if (t) headers["Authorization"] = `Bearer ${t}`;
  }
  const res = await fetch(`${BASE}/api${path}`, {
    method: opts.method || "GET",
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const raw = await res.text();
  let data: any = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = { raw };
  }
  if (!res.ok) {
    const msg = data?.detail || data?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export const api = {
  register: (email: string, password: string, name: string) =>
    request<{ token: string; user: any }>("/auth/register", {
      method: "POST",
      body: { email, password, name },
      auth: false,
    }),
  login: (email: string, password: string) =>
    request<{ token: string; user: any }>("/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    }),
  googleSession: (session_id: string) =>
    request<{ token: string; user: any }>("/auth/google/session", {
      method: "POST",
      body: { session_id },
      auth: false,
    }),
  me: () => request<{ user: any }>("/auth/me"),
  logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),

  getProfile: () => request<{ user: any }>("/profile/me"),
  updateProfile: (updates: any) =>
    request<{ user: any }>("/profile/me", { method: "PUT", body: updates }),
  verifySelfie: () => request<{ ok: boolean; verified: boolean }>("/verify/selfie", { method: "POST" }),

  discover: () => request<{ profiles: any[] }>("/discover"),
  swipe: (target_id: string, action: "like" | "pass" | "superlike") =>
    request<{ ok: boolean; is_match: boolean; match: any }>("/swipe", {
      method: "POST",
      body: { target_id, action },
    }),
  undoSwipe: () => request<{ ok: boolean; undone?: string }>("/swipe/undo", { method: "POST" }),

  matches: () => request<{ matches: any[] }>("/matches"),
  getMessages: (match_id: string) =>
    request<{ messages: any[]; other: any; icebreakers: string[] }>(`/messages/${match_id}`),
  sendMessage: (match_id: string, text: string) =>
    request<{ message: any }>("/messages", { method: "POST", body: { match_id, text } }),

  listEvents: (city?: string, category?: string) => {
    const q = new URLSearchParams();
    if (city) q.set("city", city);
    if (category) q.set("category", category);
    const qs = q.toString();
    return request<{ events: any[] }>(`/konbit/events${qs ? `?${qs}` : ""}`);
  },
  rsvpEvent: (event_id: string) =>
    request<{ ok: boolean; rsvped: boolean }>(`/konbit/events/${event_id}/rsvp`, {
      method: "POST",
    }),

  report: (target_id: string, reason: string, details?: string) =>
    request<{ ok: boolean }>("/report", { method: "POST", body: { target_id, reason, details } }),
  block: (target_id: string) => request<{ ok: boolean }>(`/block/${target_id}`, { method: "POST" }),
};
