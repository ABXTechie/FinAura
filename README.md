# FinAura — personal finance intelligence

> **Your money has a future. See it.**

FinAura is a personal finance intelligence platform for students, young professionals and salaried people in India. Most finance apps tell you what already happened to your money. FinAura also shows what happens next. It does this with three layers:

1. **A deterministic financial engine.** Analytics, cash-flow forecasting, What-If simulations and an explainable health score, all written in plain, unit-tested JavaScript.
2. **An interactive product.** Two experiences share that one engine: a **public demo** that needs no sign-up, and a **private dashboard** behind Google sign-in.
3. **An AI explanation layer.** Gemini or Groq explains numbers that the engine has already computed. The model never calculates a financial figure. Each rupee amount in its answer is checked against the computed figures.

INR-first: amounts use Indian digit grouping (₹1,23,456) and the demo data is realistic and Indian. Every name and number in the demo is fictional.

---

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Quick start (local, no cloud accounts needed)](#quick-start-local-no-cloud-accounts-needed)
- [Full setup](#full-setup) · [MongoDB Atlas](#1-mongodb-atlas) · [Firebase](#2-firebase-authentication) · [AI provider](#3-ai-provider-optional)
- [Environment variables](#environment-variables)
- [Demo data & seeding](#demo-data--seeding)
- [Testing](#testing)
- [Deployment (Vercel + Render)](#deployment)
- [API reference](#api-reference)
- [How the calculations work](#how-the-calculations-work)
- [Security & privacy](#security--privacy)

---

## Features

| Area | What it does |
|---|---|
| **Landing page** | Hero, an interactive dashboard preview and a live What-If slider, all running on the real engine with demo data. Also: feature bento, assistant preview, security section and CTAs. |
| **Explore Live Demo** | The complete app with no login, using a fictional profile ("Alex Mehra", ₹65,000/month, ₹48,650 opening balance, about 150 transactions over 4+ months). A **DEMO MODE** banner is always visible. Edits stay in the visitor's browser tab (`sessionStorage`) and can be reset at any time. |
| **Google sign-in** | Firebase Authentication (Google provider). The ID token is verified by the Firebase Admin SDK on every API call, and every record is scoped to the verified UID. |
| **Overview** | Current balance, 30-day projected balance, *available to spend* (balance minus obligations due before your next income), income, expenses, savings rate and recurring cost. Also monthly income-vs-expense bars, a category breakdown, upcoming events, recent transactions and computed insights. Date filters: this month, last month, last 3 months, custom. |
| **Transactions** | Add, edit and delete income and expenses. Includes search, type/category/date filters, sorting by date or amount, pagination, and merchant-based category suggestions ("Swiggy" → Food). Two layers of duplicate-submission protection. |
| **Subscriptions** | Weekly, monthly, quarterly and yearly recurring payments, with monthly and yearly totals and a 30-day renewal timeline. Flags overlapping services (e.g. YouTube Premium + YouTube Music) and price changes found in payment history (e.g. Netflix ₹499 → ₹649). A detail side panel offers pause, resume, cancel and "simulate cancelling". |
| **Cash Flow** | Day-by-day forecast over 30, 60 or 90 days, with 7/15/30-day checkpoints, the lowest point and low-balance warnings. The chart shows recorded and projected balance together. Also: daily in/out bars, an obligations timeline, income and expense calendars, a scheduled-events manager, and the forecast's assumptions in full. |
| **Savings goals** | Goals with a target, optional deadline, amount already saved and an optional monthly plan. Shows progress, required monthly amount, pace (from the plan or the last 90 days), projected finish date and an on track / at risk / off track status. Each goal's monthly amount is **tested against the cash-flow forecast**, which reports whether it fits and the most you can spare per month. Contributions are recorded as Savings transfers: they lower the balance but count as saving, not spending. Goals feed the forecast, the health score, the overview, insights and Ask FinAura, and hand off to the What-If Lab. |
| **What-If Lab** ★ | Simulates purchases, trips, new subscriptions, monthly savings, EMIs, expense increases, income changes and cancelling a recurring payment. A live slider drives a baseline-vs-simulated chart. Shows lowest balance, monthly impact, days below zero and obligations at risk. Scenarios can be saved, edited, deleted, stacked, compared side by side and reset. |
| **Financial Health** | A 0–100 score built from 5 weighted, measurable factors. Shows each factor's score, weight and points contributed, the full formula, a history chart and targeted suggestions. Labelled as an *indicative wellness score*, not a credit score. |
| **Ask FinAura** | A chat assistant with suggested prompts, a typing indicator, conversation history and fact cards. Answers are grounded in engine-computed facts, and a deterministic fallback answers when no AI is available. |
| **Settings** | Profile, account and opening balance, theme (dark/light/system), currency (INR), low-balance threshold and privacy information. Also: delete financial data, delete account, sign out, and restore or clear demo data. |

---

## Architecture

```
                ┌──────────────────────────────── shared/ ────────────────────────────────┐
                │  Deterministic engine (pure ES modules, no dependencies, unit-tested)   │
                │  dates · money · recurrence · analytics · recurring · forecast ·        │
                │  simulation · health · duplicates · dashboard · assistant · seed/demo   │
                └──────────────┬───────────────────────────────────────┬──────────────────┘
                               │ same functions                        │ same functions
          ┌────────────────────▼─────────────┐          ┌──────────────▼───────────────────────┐
          │ client/ (React + Vite)           │          │ server/ (Express + MongoDB)          │
          │                                  │  HTTPS   │                                      │
          │ /demo  → DemoFinanceProvider     │◀────────▶│ /api/demo/*   public, read-only,      │
          │          engine runs in browser  │          │               never touches the DB    │
          │          edits in sessionStorage │          │ /api/*        requireAuth (Firebase   │
          │ /app   → ApiFinanceProvider      │          │               ID token) → user-scoped │
          │          Firebase ID token on    │          │               Mongoose queries        │
          │          every request           │          │ /api/ai/ask   engine facts → LLM →    │
          └──────────────────────────────────┘          │               number check → fallback │
                                                         └───────────────┬──────────────────────┘
                                                                         │
                                         MongoDB Atlas ◀─────────────────┤──────▶ Gemini / Groq
                                         Firebase Admin ◀────────────────┘        (summaries only)
```

The demo and the private dashboard run the **same engine functions**. The page components are also shared: they read data from a `FinanceContext`, which has two implementations. `DemoFinanceProvider` computes in the browser. `ApiFinanceProvider` calls REST endpoints, and those run the same engine on the server. A test confirms that both paths produce identical numbers.

---

## Tech stack

- **Frontend:** React 19, Vite, JavaScript (ES modules), Tailwind CSS v4, shadcn/ui-style components on Radix primitives, Framer Motion, Lucide, Recharts, React Router, Axios, Sonner (toasts).
- **Backend:** Node.js, Express 5, MongoDB Atlas with Mongoose, Firebase Admin SDK, Zod, Helmet, CORS, express-rate-limit, node-cron, compression.
- **AI:** Gemini (`generateContent` REST API) or Groq (OpenAI-compatible API), called from the backend with `fetch`. No SDKs and no keys in the browser.
- **Testing:** Node's built-in test runner (`node:test`), Supertest and mongodb-memory-server.
- **Deploy:** Vercel (frontend), Render (API), MongoDB Atlas (database), Firebase (auth).

---

## Repository layout

```
FinAura/
├── shared/                 # deterministic financial engine (used by client AND server)
│   ├── engine/
│   │   ├── dates.js        # calendar-date maths on 'YYYY-MM-DD' strings (no timezone drift)
│   │   ├── money.js        # rounding, ₹ formatting with Indian grouping
│   │   ├── recurrence.js   # weekly/monthly/quarterly/yearly schedules, monthly/yearly equivalents
│   │   ├── categories.js   # category catalogue + merchant-based suggestions
│   │   ├── analytics.js    # balances, totals, category breakdowns, ranges, monthly series
│   │   ├── recurring.js    # subscription summary, duplicate & price-change detection
│   │   ├── forecast.js     # cash-flow forecasting engine
│   │   ├── simulation.js   # What-If scenarios, comparison
│   │   ├── goalPlan.js     # goal contributions, savings transfers, monthly plan schedule
│   │   ├── goals.js        # goal progress, pace, projected finish, cash-flow affordability
│   │   ├── health.js       # weighted financial health score + history
│   │   ├── duplicates.js   # duplicate-submission fingerprinting
│   │   ├── dashboard.js    # composes the views (overview, cashflow, health, simulation)
│   │   └── assistant.js    # intent detection, grounded facts, fallback answers, system prompt
│   ├── seed/demo.js        # deterministic demo dataset generator (seeded PRNG)
│   └── test/engine.test.js
├── server/
│   ├── src/
│   │   ├── config/         # env, db, firebase
│   │   ├── controllers/    # thin HTTP handlers
│   │   ├── middleware/     # auth, validation, rate limits, error handler
│   │   ├── models/         # User, Account, Transaction, RecurringPayment, FinancialEvent, Scenario, MonthlySnapshot
│   │   ├── routes/         # REST routes
│   │   ├── services/       # business logic (analytics, forecasting, recurring, simulation, financialHealth, ai, demo, …)
│   │   ├── validators/     # Zod schemas
│   │   ├── jobs/           # node-cron scheduler
│   │   ├── app.js
│   │   └── server.js
│   ├── scripts/            # dev-memory.js (in-memory Mongo), seed-user.js
│   └── tests/              # API, auth, isolation and AI-verification tests
├── client/
│   └── src/
│       ├── components/     # ui/ (shadcn-style), layout/, charts/, forms/, landing/
│       ├── context/        # AuthContext, FinanceContext (demo + API providers)
│       ├── pages/          # Landing, Login, NotFound, app/* (8 app pages)
│       ├── hooks/ lib/
│       └── index.css       # design tokens (dark + light), Tailwind v4 theme
├── render.yaml             # Render blueprint for the API
└── client/vercel.json      # SPA rewrites + security headers
```

---

## Quick start (local, no cloud accounts needed)

Requirements: **Node.js 20+** and npm.

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure local env files
cp server/.env.example server/.env          # set AUTH_DEV_MODE=true, leave MONGODB_URI empty
cp client/.env.example client/.env.local    # set VITE_ENABLE_DEV_AUTH=true

# 3. Start the API with a throwaway in-memory MongoDB (first run downloads a mongod binary)
npm run dev:api:memory

# 4. In another terminal, start the web app
npm run dev:web
```

Open http://localhost:5173.

- **Explore Live Demo** works straight away. It doesn't even need the API, except for the assistant, which falls back to answering in the browser when the API is down.
- On **/login**, the **Continue in local dev mode** button signs you in as a local developer, so you can try the private dashboard without Firebase. This mode is impossible in production: the API rejects `dev:` tokens unless `AUTH_DEV_MODE=true` **and** `NODE_ENV !== 'production'`, and the button only appears in Vite dev builds.
- On an empty account, **Start from sample data** copies the demo profile into your private records.

---

## Full setup

### 1. MongoDB Atlas

1. Create a free cluster at <https://cloud.mongodb.com>.
2. **Database Access** → add a database user with a strong password.
3. **Network Access** → allow your IP (and `0.0.0.0/0` for Render's dynamic IPs, or use Render's static outbound IPs on paid plans).
4. **Connect → Drivers** → copy the connection string into `server/.env`:
   ```
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/finaura?retryWrites=true&w=majority
   ```
5. Run `npm run dev:api`. Indexes are created automatically by Mongoose.

### 2. Firebase Authentication

1. Create a project at <https://console.firebase.google.com>.
2. **Build → Authentication → Get started → Sign-in method → Google → Enable.**
3. **Authentication → Settings → Authorized domains:** add `localhost` and your Vercel domain (e.g. `finaura.vercel.app`).
4. **Project settings → General → Your apps → Add web app.** Copy the config into `client/.env.local`:
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project
   VITE_FIREBASE_APP_ID=...
   ```
   (These web config values are public identifiers, not secrets.)
5. **Project settings → Service accounts → Generate new private key.** Give the API the credentials in **one** of three ways:
   - save the file as `server/firebase-service-account.json` and set `FIREBASE_SERVICE_ACCOUNT_PATH=./firebase-service-account.json` (git-ignored; local development), **or**
   - `FIREBASE_SERVICE_ACCOUNT_JSON` = the whole JSON (raw, or base64-encoded with `base64 -w0 key.json`), **or**
   - `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (keep the `\n` escapes, in quotes).
6. Set `AUTH_DEV_MODE=false` and restart both apps. **Continue with Google** now signs in with Google.

> Never commit the service-account key. `.env` files are git-ignored.

### 3. AI provider (optional)

FinAura works fully without an AI key, because the engine writes the answers itself. To get natural-language explanations:

- **Gemini:** create a key at <https://aistudio.google.com/apikey>, then set `AI_PROVIDER=gemini` and `GEMINI_API_KEY=...`. Optionally set `GEMINI_MODEL` (default `gemini-3.5-flash-lite`).
- **Groq:** create a key at <https://console.groq.com/keys>, then set `AI_PROVIDER=groq` and `GROQ_API_KEY=...`. Optionally set `GROQ_MODEL` (default `openai/gpt-oss-120b`).

`GET /api/auth/config` reports whether AI is enabled.

---

## Environment variables

### `server/.env`

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | yes | `development` / `production` |
| `PORT` | no | default `5000` |
| `MONGODB_URI` | yes | MongoDB Atlas connection string (`dev:memory` sets it for you) |
| `CLIENT_ORIGIN` | yes | Comma-separated allowed browser origins (CORS), e.g. `https://finaura.vercel.app` |
| `ALLOW_VERCEL_PREVIEWS` | no | `true` to allow `https://*.vercel.app` preview origins |
| `APP_TIMEZONE` | no | default `Asia/Kolkata`; defines "today" for forecasts |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | for Google auth | Service-account JSON (raw or base64) |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | alternative | Individual service-account fields |
| `AUTH_DEV_MODE` | no | `true` enables local dev sign-in; **ignored in production** |
| `AI_PROVIDER` | no | `gemini` \| `groq` \| `none` (auto-detected from keys) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | no | Gemini settings |
| `GROQ_API_KEY`, `GROQ_MODEL` | no | Groq settings |
| `AI_TIMEOUT_MS` | no | default `15000` |
| `ENABLE_CRON` | no | default `true`; daily roll-forward of billing dates + month-end snapshots |

### `client/.env.local`

| Variable | Description |
|---|---|
| `VITE_API_URL` | API base URL, e.g. `http://localhost:5000` or `https://finaura-api.onrender.com` |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Firebase web config |
| `VITE_ENABLE_DEV_AUTH` | `true` shows the local dev sign-in button (only in `vite dev`) |

---

## Demo data & seeding

- The demo dataset comes from `shared/seed/demo.js`. It uses a **seeded PRNG** (`mulberry32`) and generates dates *relative to today*, so the demo always looks current. The same date always produces exactly the same data; a test asserts this.
- It contains about 150 transactions across 4+ months: salary, rent, family transfer, food delivery, groceries, transport, shopping, entertainment, travel, healthcare and education. It also has 12 recurring payments (weekly, monthly, quarterly and yearly) and 6 scheduled events: salary, a phone EMI with an end date, an electricity estimate, a freelance invoice, an insurance premium and a wedding. Finally, there are 3 saved scenarios and 3 savings goals (an emergency fund that is slightly behind, a trip that is on track, and a laptop that doesn't fit the cash flow) with their contribution history.
- Deliberate storylines: an overlapping subscription pair, a Netflix price increase, a Diwali shopping spike, a Goa trip, and a lumpy month before the insurance premium.
- **The demo is never stored in MongoDB.** `GET /api/demo/data` returns the generated dataset. In the browser, the dataset is generated locally and visitor edits live in `sessionStorage`, so each tab is its own isolated demo session.
- **Reset:** use the *Reset* button in the demo banner, the user menu, or **Settings → Restore original demo data**.
- **Seed a real account with the sample profile:** sign in and click **Start from sample data** on an empty dashboard, or run:
  ```bash
  npm --prefix server run seed:user -- --uid=<firebaseUid>
  ```

---

## Testing

```bash
npm test               # engine tests + API tests
npm run test:engine    # only the shared engine (fast, no database)
```

- **Engine (47 tests):** date maths across month and leap-year boundaries; balance calculations, including negative balances; missing income and zero expenses; recurrence for every frequency, including the no-drift 31st-of-month case and end dates; duplicate and price-change detection; forecasting with multiple recurring payments and completed events; discretionary-spend estimation; every What-If scenario type, plus EMI duration, cancellations, obligations at risk and comparison totals; health-score weights, contributions and edge cases; duplicate fingerprints; categorisation; INR formatting; demo determinism and cross-view consistency; assistant grounding; and savings goals (savings vs spending, required monthly amount, plan and history pace, on-track/late/overdue states, forecast integration, cash-flow affordability and emergency-fund coverage).
- **API (20 tests, in-memory MongoDB, mocked Firebase verifier):** auth middleware (missing, invalid and dev tokens; a client-supplied `userId` is rejected); full transaction CRUD with filters, search and sort; validation; idempotent replays and rapid duplicate rejection; cross-user isolation (read, update and delete); computed views agreeing with stored data; scenario validation; data deletion scoped to one user; demo endpoint isolation (no DB writes, no private data, no write routes); and savings goals (contributions, idempotency, progress and forecast updates, ownership checks, unlinking on delete, validation). 2 more tests cover the AI number verifier.

---

## Deployment

### API → Render

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repo. `render.yaml` creates `finaura-api` with `rootDir: server`.
   (Manual alternative: **Web Service**, root directory `server`, build `npm ci --omit=dev`, start `npm start`, health check `/api/health`.)
3. Set the secret env vars: `MONGODB_URI`, `CLIENT_ORIGIN` (your Vercel URL), `FIREBASE_SERVICE_ACCOUNT_JSON`, and optionally `GEMINI_API_KEY` or `GROQ_API_KEY`.
4. Deploy, then check `https://<service>.onrender.com/api/health`.

> The server imports the engine from `../shared`. Render clones the whole repository, so this works with `rootDir: server`.

### Frontend → Vercel

1. In Vercel, choose **Add New → Project** and import the repo.
2. Set **Root Directory** to `client`. Keep "Include files outside the root directory in the Build Step" **enabled** (the default), because the client imports `../shared`.
3. Framework preset: **Vite** (`client/vercel.json` already sets the build, output, SPA rewrites and security headers).
4. Env vars: `VITE_API_URL=https://<service>.onrender.com` plus the four `VITE_FIREBASE_*` values. Do **not** set `VITE_ENABLE_DEV_AUTH`.
5. Deploy, then add the Vercel domain to Firebase **Authorized domains** and to the API's `CLIENT_ORIGIN`.

### Post-deploy checklist

- [ ] `/` loads and **Explore Live Demo** works without signing in
- [ ] `/demo/ask` answers questions (the API is reachable and CORS is configured)
- [ ] **Continue with Google** signs in and lands on `/app`
- [ ] Adding a transaction updates the Overview, Cash Flow and Health pages
- [ ] `AUTH_DEV_MODE` is unset or `false` on Render

---

## API reference

All responses have the shape `{ success: true, data }` or `{ success: false, error: { code, message, details? } }`.

| Method & path | Auth | Description |
|---|---|---|
| `GET /api/health` | – | Liveness |
| `GET /api/auth/config` | – | Whether Firebase Admin and AI are configured |
| `GET /api/demo/data` | – | Generated demo dataset (read-only) |
| `POST /api/demo/ai/ask` | – | Assistant on demo data; optional `state` = the visitor's in-browser copy (validated, never stored) |
| `POST /api/auth/session` | ✔ | Verify token, upsert user, ensure primary account |
| `GET/PATCH /api/users/me` | ✔ | Profile & preferences |
| `GET /api/users/me/state` | ✔ | All of the user's records |
| `POST /api/users/me/sample-data` | ✔ | Copy the sample profile into the user's private records |
| `DELETE /api/users/me/data` · `DELETE /api/users/me` | ✔ | Delete financial data · delete account |
| `GET /api/accounts` · `PATCH /api/accounts/:id` | ✔ | Account & opening balance |
| `GET/POST /api/transactions` · `PATCH/DELETE /api/transactions/:id` | ✔ | CRUD. `GET` supports `from, to, type, category, q, sort=date\|amount, order, page, limit`; `POST` accepts `clientRequestId` for idempotency |
| `GET /api/transactions/suggest-category?text=` | ✔ | Category suggestion |
| `GET/POST /api/recurring` · `PATCH/DELETE /api/recurring/:id` · `GET /api/recurring/summary` | ✔ | Recurring payments + intelligence |
| `GET/POST /api/financial-events` · `PATCH/DELETE /api/financial-events/:id` | ✔ | Expected income, bills, EMIs |
| `GET/POST /api/scenarios` · `PATCH/DELETE /api/scenarios/:id` | ✔ | Saved What-If scenarios |
| `GET/POST /api/goals` · `PATCH/DELETE /api/goals/:id` · `GET /api/goals/summary` | ✔ | Savings goals; summary includes progress, pace and cash-flow affordability |
| `POST /api/goals/:id/contributions` | ✔ | `{ amount, date, notes?, clientRequestId? }` → a Savings transfer linked to the goal |
| `POST /api/scenarios/simulate` | ✔ | `{ scenarioIds?, scenarios?, horizonDays, includeDiscretionary }` |
| `GET /api/analytics/overview?preset=&from=&to=` | ✔ | Dashboard analytics |
| `GET /api/cashflow?horizon=30&includeDiscretionary=true` | ✔ | Forecast |
| `GET /api/financial-health` | ✔ | Score, factors, history, snapshots |
| `POST /api/ai/ask` | ✔ | `{ question, history? }` |

---

## How the calculations work

**Current balance** = opening balance + Σ income − Σ expenses for every recorded transaction up to and including today. FinAura never claims to know a live bank balance.

**Projected balance (day *d*)** = current balance + scheduled income ≤ *d* − scheduled bills, EMIs and recurring payments ≤ *d* − (estimated everyday spending × days elapsed). Everyday spending is the average of non-recurring expenses over the last 90 days. You can turn it off, and the forecast page lists every assumption.

**Available to spend** = current balance − obligations due before the next expected income.

**Savings goals**: saved = amount already saved + Σ contributions. Required monthly amount = remaining ÷ months left. Pace = the goal's monthly plan, or else the average of the last 90 days of contributions. Projected finish = today + remaining ÷ pace. A goal is *on track* if it finishes by its deadline, *at risk* if it finishes up to 2 months late, and *off track* otherwise. **Affordability**: FinAura reruns the forecast with the goal's monthly amount added (on top of every other goal's plan) and checks the lowest projected balance against your comfort threshold. A binary search finds the largest monthly amount (to the nearest ₹100) that still keeps the balance above it. Goal contributions are Savings transfers: they reduce the balance but are excluded from expenses, so they raise the savings rate.

**What-If**: each scenario becomes dated, signed cash-flow adjustments. A cancellation becomes reversals of the cancelled payment's future charges. The forecast then runs twice, once as the *baseline* and once as *simulated*, and FinAura compares end balances, lowest points, days below zero and obligations that would no longer be covered.

**Financial health** = Σ factor score × weight:

| Factor | Weight | Scoring (piecewise-linear) |
|---|---|---|
| Savings rate | 25% | 0% → 0, 10% → 50, 20% → 80, ≥30% → 100 |
| Emergency fund ((balance + emergency-fund goal savings) ÷ avg monthly expenses) | 25% | 0 → 0, 1 mo → 35, 3 → 70, ≥6 → 100 |
| Recurring burden (rent + EMIs + subscriptions ÷ income) | 20% | ≤30% → 100, 40% → 75, 55% → 40, ≥70% → 0 |
| Spending consistency (coefficient of variation) | 15% | ≤10% → 100, 25% → 70, 50% → 30, ≥75% → 0 |
| Upcoming obligation coverage (balance ÷ 30-day obligations) | 15% | ≤0.5× → 0, 1× → 50, 2× → 85, ≥3× → 100 |

These figures are measured over the last 3 complete months, or month-to-date for brand-new users. The score is an *indicative wellness score*: not a credit score, and not financial advice.

**AI grounding:**
1. Detect the question's intent.
2. Compute the facts with the engine.
3. Send only those facts and an engine-written reference answer to the LLM, under strict rules.
4. Extract every ₹ amount from the reply and check it against the computed figures.
5. If any amount can't be verified, or the provider fails or is rate-limited, return the engine's own answer instead.

---

## Security & privacy

- Firebase ID tokens are verified server-side, with revocation checks, on every private request. The user comes **only** from the verified token. Strict Zod schemas reject unknown fields such as a `userId` in the body.
- Every Mongoose query includes the authenticated `userId`. Requests for other users' records return 404 and reveal nothing.
- Requests are rate-limited globally, per user for AI calls, and per IP for the demo assistant.
- Helmet secure headers, a CORS allow-list, a 600 KB JSON body limit and centralized error handling, with no stack traces or internal messages in production.
- The demo cannot read or write user records. There are no demo write endpoints, and demo state lives in the visitor's tab.
- AI calls are made only from the backend. The model receives computed summaries for one question, never database access or raw history.
- FinAura never collects bank credentials, card numbers, UPI PINs or OTPs, and has no bank integration. Users can delete all their financial data, or their whole account, from Settings.

---

*FinAura provides estimates and simulations for personal planning. It is not a bank, not a credit bureau, and does not provide financial advice.*
