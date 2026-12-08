# Ravoo

Ravoo is a booking app for beauty, grooming and local service professionals.
Clients discover pros, browse their work, and book appointments. Pros manage
their agenda, availability, portfolio, clients and finances.

One [Expo](https://expo.dev) + [Expo Router](https://docs.expo.dev/router/introduction)
codebase serves **iOS, Android and web**. All data (users, pros, services,
portfolio, reviews, appointments, clients, working hours, expenses, payouts,
favorites and messages) lives in **MongoDB**, behind a small Node/Express API
in `server/`.

```
Expo app (src/)  ──HTTP + JWT──▶  Ravoo API (server/)  ──▶  MongoDB
```

## Run it

You need Node 22+ and a MongoDB server (local, Docker, or a free
[MongoDB Atlas](https://www.mongodb.com/atlas) cluster).

```bash
# 1. API + database
cd server
npm install
cp .env.example .env      # edit MONGODB_URI / JWT_SECRET if needed
npm run seed              # demo data (safe to re-run)
npm run dev               # http://localhost:4000

# 2. App (in another terminal, from the repo root)
npm install
npx expo start
```

From the repo root you can also use `npm run server`, `npm run server:seed`
and `npm run server:test`.

Pick a target from the Expo terminal:

- **web**: press `w` (opens in the browser)
- **iOS**: press `i` (needs macOS + Xcode simulators)
- **Android**: press `a` (needs an Android emulator)
- **Expo Go**: scan the QR code. The phone must be on the same Wi-Fi as the
  computer running the API.

### Demo accounts

After `npm run seed` (password `ravoo123` for all):

| Account | Email |
| --- | --- |
| Client (Leila) | `leila@ravoo.tn` |
| Pro (Sami Barber Studio) | `sami@ravoo.tn` |
| Other pros | `ines@`, `mehdi@`, `nour@`, `karim@ravoo.tn` |

The sign-in sheet also has **Demo client** / **Demo pro** buttons.

## Environment

**App** (`.env` at the repo root, optional):

```
EXPO_PUBLIC_API_URL=http://192.168.1.10:4000
```

Leave it unset in development: the app calls port 4000 on the machine that
serves the Expo bundle (also from a phone running Expo Go). Set it when the API
is deployed elsewhere.

**API** (`server/.env`):

```
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB=ravoo
PORT=4000
JWT_SECRET=<long random string>   # required when NODE_ENV=production
```

## Database (MongoDB)

Collections, all keyed by UUID strings (`_id`, exposed as `id`):

| Collection | Holds |
| --- | --- |
| `users` | accounts (email, bcrypt hash, name, phone, role, client preferences) |
| `pros` | business profiles, one per pro user (`user_id`) |
| `services`, `working_hours` | what a pro sells and when they open (0 = Sunday) |
| `appointments` | bookings and blocked time, with `client_id` for client bookings |
| `portfolio_items`, `reviews` | public work and ratings (rating is recomputed on each review) |
| `clients`, `pro_client_notes` | each pro's CRM, updated when visits are marked done |
| `expenses`, `payouts` | pro finances |
| `favorites`, `messages` | saved pros and client↔pro conversations |

Indexes are created automatically when the API starts.

## API overview

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/signup`, `POST /auth/login`, `GET/PATCH /auth/me` |
| Pros | `GET /pros`, `GET /pros/:slug`, `GET/POST/PATCH /pros/me`, `GET /pros/:id/busy` |
| Services & hours | `GET /pros/:id/services`, `PUT /pros/me/services`, `GET /pros/:id/hours`, `PUT /pros/me/hours` |
| Bookings | `GET /appointments?scope=pro\|client`, `POST /appointments`, `PATCH/DELETE /appointments/:id` |
| Portfolio & reviews | `GET/POST /portfolio`, `PATCH/DELETE /portfolio/:id`, `GET/POST /reviews` |
| Pro CRM & money | `GET/POST /clients`, `GET/PUT /notes`, `GET/POST /expenses`, `DELETE /expenses/:id`, `GET/POST /payouts` |
| Social | `GET /favorites`, `PUT/DELETE /favorites/:proId`, `GET/POST /messages`, `GET /messages/threads` |

Rules enforced by the server:

- A pro only reads and edits their own agenda, clients, notes and finances.
- Clients only see their own bookings, pay the published price, and can only
  cancel (Pending/Confirmed) bookings.
- Double booking the same slot and booking a paused pro are refused.
- The busy-slots endpoint never exposes client names.

## What's inside

- `src/app/`: file-based routes
  - Client: `index` (onboarding), `home`, `search`, `inspiration`,
    `pro/[slug]`, `book/[slug]`, `book/success`, `appointments`, `account`
  - Professional: `pro/index` (dashboard), `pro/agenda`, `pro/availability`,
    `pro/portfolio`, `pro/clients`, `pro/finances`, `pro/profile`, `pro/setup`
- `src/components/`: shared UI (`ui.tsx`), app shell/nav (`layout.tsx`),
  modal flows (`sheets.tsx`), rows and cards (`parts.tsx`)
- `src/lib/`: global store (`store.tsx`), API client (`http.ts`, `api.ts`),
  auth (`auth.ts`), types, dates, metrics, theme
- `server/`: Express API (`src/app.js`), MongoDB access (`src/db.js`), auth
  (`src/auth.js`), demo seed (`src/seed.js`), integration tests (`test/`)

## Behaviour

- Screens read through the shared store in `src/lib/store.tsx`. Bookings are
  refreshed every 20 seconds, so pros see new requests and clients see answers.
- The login token is stored with AsyncStorage. Device-only data is limited to
  the onboarding flag, the last mode (client/pro) and an offline copy of the
  client profile.
- Booking times come from the pro's `working_hours` minus taken slots, in 24h
  format (`14:30`).
- Payment happens at the salon; the app does not take card payments.
- CSV export uses `expo-sharing` on native and a Blob download on web.

## Checks

```bash
npx tsc --noEmit                     # typecheck
npx expo lint                        # lint
npm run server:test                  # API integration tests (uses MongoDB db "ravoo_test")
npx expo export --platform web       # production web build into dist/
```

## Platform notes

- iOS and Android builds need a Mac/Android toolchain or EAS
  (`npx eas-cli@latest build`). This repo does not commit `ios/` or `android/`;
  they are generated by Expo.
- For a phone build, deploy the API somewhere reachable over HTTPS and set
  `EXPO_PUBLIC_API_URL`.
- Web is exported as a single-page app (`web.output: "single"`).
