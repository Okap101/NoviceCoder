# Choublak — Product Requirements Document (MVP)

## Product
**Choublak** (Haitian Creole for hibiscus) is a culturally-rooted dating platform for Haitian Americans in the US. Tagline: **"Find Your Bloom."**

## Mission
Help Haitian Americans build meaningful romantic relationships through a platform that genuinely understands Haitian culture — not another Tinder clone. Culture is the product.

## Target Market (Phase 1)
Haitian diaspora living in the United States.

## MVP Feature Set (shipped)
1. **Auth** — Email/password (JWT + bcrypt) and Emergent-managed Google Auth (both).
2. **Cultural Profile Setup** — 4-step onboarding: Basics (name/age/gender/seeking/location), Roots (generation, languages, Kreyòl fluency), Values (relationship goal, faith, bio), Interests (min 3 from Konpa/Rara/Rabòday/Zouk/Gospel/Afrobeats/Hip-Hop/Books/Food/Travel/Carnival/Soccer/Professional networking/Volunteering).
3. **Discover / Swipe** — Deck of profiles with compatibility score (shared interests + languages + goal + generation), Like / Pass / Super Like / Undo. Mutual like → **"It's a Bloom!"** match modal.
4. **Matches & Chat** — Bouquet screen with new blooms carousel + conversations list. Chat with Haitian-culture icebreakers on empty threads.
5. **Konbit Boards** — Neighborhood community events feed with categories (Konpa Nights, Cookouts, Professional, Church, Charity, Festivals). RSVP toggle.
6. **Trust & Safety** — Verify badge (selfie mock), block, report.
7. **Profile & Settings** — Edit profile, logout.

## Design Tokens (locked)
- Hibiscus Red `#D93846`, Soft Hibiscus Pink `#F4A3B4`, Deep Tropical Green `#1B4D3E`, Cream `#F4F0E6`, Warm White `#FDFBF7`.
- Explicitly AVOID: Haitian flag palette, palm trees, passport stamps, tourism visuals.

## Tech Stack
- Frontend: Expo Router, React Native, expo-secure-store, expo-web-browser (Google Auth), expo-linear-gradient, @expo/vector-icons.
- Backend: FastAPI, MongoDB (Motor), PyJWT, bcrypt, httpx.

## Non-Goals (Phase 1)
- AI compatibility scoring (rule-based only for MVP).
- Kreyòl UI (English first; add later).
- Haiti / Canada / France / DR / Bahamas markets.

## Follow-ups
- Full Kreyòl localization.
- AI conversation starters and compatibility explanations.
- Photo upload from camera roll with multi-photo carousels.
- ID verification integration.
- Push notifications for new matches and messages.
