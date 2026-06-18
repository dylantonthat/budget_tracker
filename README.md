# Budget Tracker

Personal finance dashboard — React + Vite frontend, Vercel serverless API, Prisma + Postgres (Neon).

## Prerequisites

- Node.js 20+
- npm
- [Neon](https://neon.tech) account (free — 100 projects)
- [Plaid](https://dashboard.plaid.com) developer account (sandbox is free)
- [Vercel](https://vercel.com) account (free Hobby tier)

## Quick start

### 1. Install dependencies

```bash
npm install
```

### 2. Environment variables

```bash
cp .env.example .env.local
cp .env.local .env
```

Prisma CLI reads `.env`; `vercel dev` reads `.env.local`. Keep both in sync (or symlink).

Fill in `.env.local`:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Neon Postgres connection string (Dashboard → Connection Details) |
| `JWT_SECRET` | Random secret string (32+ chars) |
| `AUTH_USERNAME` | Your login username |
| `AUTH_PASSWORD_HASH` | bcrypt hash of your password (see below) |
| `PLAID_CLIENT_ID` | Plaid sandbox client ID |
| `PLAID_SECRET` | Plaid sandbox secret |
| `PLAID_ENV` | `sandbox` for local dev |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis URL for login rate limiting (optional) |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis token for login rate limiting (optional) |

**Generate a password hash:**

```bash
node -e "import('bcryptjs').then(b => console.log(b.hashSync('YOUR_PASSWORD', 10)))"
```

### 3. Database setup (Neon)

1. Create a project at [neon.tech](https://neon.tech)
2. Copy the connection string into `DATABASE_URL` in `.env.local`
3. Apply schema and seed data:

```bash
npm run db:migrate
npm run db:seed
```

For Vercel production, use Neon's **pooled** connection string (hostname contains `-pooler`).

### 4. Plaid sandbox

1. Create app at [dashboard.plaid.com](https://dashboard.plaid.com) → copy **Sandbox** `client_id` and `secret`
2. Enable **Transactions** and **Investments** products
3. Add to `.env.local` and `.env`, then verify:

```bash
npm run plaid:check
```

4. In app: Settings → Connected Banks → connect sandbox bank (`user_good` / `pass_good`) → open Transactions to see auto-synced spending

### 5. Vercel local dev (one-time setup)

The app code does **not** use Vercel login — only the **dev server** does. Your `api/` routes run via `vercel dev`.

**Important:** Use the **project-local CLI** (`npm run …`), not a globally installed `vercel` command. An old global install (v39) shows the deprecated "Continue with GitHub" redirect. This project uses **Vercel CLI 54+** with the [OAuth 2.0 Device Flow](https://vercel.com/changelog/new-vercel-cli-login-flow).

**Option A — Device flow login (recommended):**
```bash
npm run vercel:login    # shows a code + vercel.com/device URL (new flow)
npm run vercel:link
npm run dev:stack
```

**Option B — Token (no terminal login):**

Create a token at [vercel.com/account/tokens](https://vercel.com/account/tokens), add to `.env.local`:
```
VERCEL_TOKEN="your-token-here"
```
Then `npm run dev:stack` works without `vercel login`.

**Check your setup:**
```bash
npm run vercel:auth-check
```

`npm run dev:stack` runs `npx vercel dev` — Vite for the React UI **and** `/api` serverless routes at `http://localhost:3000`. (`npm run dev` runs Vite only — no API routes.)

### 6. Verify

1. Open `http://localhost:3000/login` — sign in
2. Dashboard shows your Safe to Spend based on pre-configured compensation
3. Settings → Connected Banks → connect sandbox bank → Transactions page shows spending grouped by bank
4. Change salary, tax settings, or balances anytime via **Settings**

## User flow

- **Login** → Dashboard directly (no onboarding wizard)
- **Day to day** → Dashboard, Transactions, Analytics
- **Change compensation, balances, or budget** → Settings

## Editing your compensation

Compensation and tax values live in [config/compensation.json](config/compensation.json). You can change them two ways:

**Option A — Edit the file (recommended for bulk changes)**

1. Edit `config/compensation.json` (base salary, 401k, bonuses, RSU, tax jurisdiction, filing status, effective tax rate, employment start date, etc.)
2. Sync to the database:

```bash
npm run db:seed
```

**Option B — Edit in the app**

1. Go to **Settings → Income & Equity**
2. Change any field and click **Save Income**
3. Changes save to the database immediately (the JSON file is unchanged)

Editable fields include tax jurisdiction, filing status, effective tax rate, base salary, 401k contribution, day-1 and anniversary bonuses, RSU grant value, cliff months, employment start date, RSU growth rate, and the RSU cash-flow toggle. Recurring TC ($190k) and FY Year 1 TC ($220k) are computed from those inputs.

**401k note:** Paycheck 401k deferral is configured in `config/compensation.json` (not as a budget category). It is already subtracted from Net Monthly / Safe to Spend via the income model.

## Editing your budget

Monthly category targets live in [config/budget.json](config/budget.json). You can change them two ways:

**Option A — Edit the file (recommended for bulk changes)**

1. Edit `config/budget.json` (rent, groceries, dining, brokerage, etc.)
2. Sync to the database:

```bash
npm run db:seed
```

**Option B — Edit in the app**

1. Go to **Settings → Budget Categories**
2. Change any monthly target (saves on blur)

After seeding, hard-refresh the Dashboard to clear stale cached totals if values look outdated.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Full-stack local dev (Vite + API via Vercel) |
| `npm run dev:vite` | UI only, no API |
| `npm run build` | Production frontend build |
| `npm run db:migrate` | Create/apply Prisma migrations |
| `npm run db:push` | Push schema without migration (quick hack) |
| `npm run db:seed` | Seed default categories + income config |
| `npm run db:studio` | Open Prisma Studio |

## Deploy to Vercel

1. Push to GitHub and import in Vercel (or `npx vercel`)
2. Add all env vars from the table above in the Vercel dashboard
3. Use Neon **pooled** `DATABASE_URL` for production
4. Build command is `npm run build` (set in `vercel.json`). To run Prisma migrations on deploy, change `buildCommand` in `vercel.json` to `npm run vercel-build` (prisma generate → migrate deploy → vite build)

## Troubleshooting

### `npm install` hangs or never finishes

If `npm ping` hangs but `npm ping --strict-ssl=false` returns `PONG`, your machine has an **SSL certificate verification** issue (common with antivirus HTTPS scanning or VPN). This is machine-local — changing WiFi usually does not fix it.

**Quick workaround (dev only):**
```bash
npm config set strict-ssl false
npm install
```

If `prisma generate` fails with `unable to verify the first certificate`, also run:
```powershell
# PowerShell
$env:NODE_TLS_REJECT_UNAUTHORIZED='0'
npx prisma generate
```

**Proper fix:** Disable HTTPS/SSL inspection in your antivirus, update Windows root certificates, or add your organization's root CA via `NODE_EXTRA_CA_CERTS`.

**Vercel CLI `unable to verify the first certificate`:** Same SSL issue as npm. The `npm run vercel:login` and `npm run dev:stack` scripts already set `NODE_TLS_REJECT_UNAUTHORIZED=0` for local dev. Or use a `VERCEL_TOKEN` from [vercel.com/account/tokens](https://vercel.com/account/tokens) (created in your browser) to skip CLI login entirely.

## Architecture

```
src/          React frontend (Vite)
api/          Vercel serverless API routes
config/       Editable defaults (compensation.json, budget.json)
prisma/       Database schema + seed
```

Auth is single-user via env-configured username + bcrypt password hash. All API routes require a JWT cookie except `/api/auth/login`.
