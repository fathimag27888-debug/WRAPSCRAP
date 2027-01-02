# WRAPSCRAP — Your Waste. Our Responsibility.

WRAPSCRAP is a smart doorstep recycling and waste collection marketplace that looks and feels like
a modern quick-commerce platform (think Blinkit/Zepto-style convenience), dedicated entirely to
waste collection, recyclable materials, scrap selling and recycling services.

Customers can browse recyclable material categories, add items to a **Pickup Basket**, schedule
instant or time-slotted doorstep pickups, pay disposal/pickup charges via Razorpay, and track a
verified collector live. Collectors record digital weights at the doorstep; approved valuations
credit scrap earnings to the customer's wallet; verified materials become traceable inventory
batches for recyclers.

## Technology Stack

### Frontend
- Next.js 15, React 19, TypeScript
- Tailwind CSS with a custom WRAPSCRAP brand design system (emerald/forest/lime palette)
- Framer Motion, Lucide icons, TanStack Query
- Inter + Plus Jakarta Sans typography
- Socket.IO client for live pickup tracking

### Backend
- NestJS, Node.js, TypeScript
- REST API, Socket.IO/WebSocket gateway
- BullMQ for background jobs
- Zod validation
- Swagger API docs

### Database
- PostgreSQL with PostGIS extension (primary). Store geometry data using PostGIS `POINT`, `POLYGON`, etc.
- Redis for caching, rate limiting and dispatch locks. Redis is optional for local development:
  the API falls back to an in-memory store when `REDIS_URL` is empty or Redis is not reachable.

### Authentication
- JWT with refresh token rotation
- OTP verification, RBAC, secure session management

### Payments
- Razorpay (server-side order creation, HMAC signature verification, webhooks)
- Coupon validation and application on paid pickup fees
- Wallet payouts and withdrawal requests

### Notifications, AI and Billing
- Brevo SMTP for invoice and notification email. Brevo email API is the fallback when SMTP login
  is not set.
- Brevo SMS API for SMS receipts (`SMS_PROVIDER=mock` simulates SMS locally).
- Google Gemini for the AI concierge (WRAPSCRAP AI assistant) and complaint classification.
- GST invoices are generated automatically when a payment is captured. Admin and customers can
  also generate and download invoices from their portals.

### Testing
- Jest, Supertest (E2E lifecycle and integration center tests)
- TypeScript type checks and production builds

### Deployment
- Frontend: Vercel
- Backend: Render
- Database: PostgreSQL with PostGIS (Render PostgreSQL, Neon, Supabase or any managed PostgreSQL)
- Redis: Managed Redis (optional for local development)

## Quick Start

### Prerequisites
- Node.js >= 20
- pnpm >= 9 (install via `npm install -g pnpm`)
- Docker (for PostgreSQL + PostGIS)
- Redis (optional, running on 127.0.0.1:6379)

### Installation
```bash
pnpm install
```

### Start PostgreSQL with PostGIS
```bash
docker compose up -d
```

### Environment Setup
Copy `.env.example` to `.env` and fill in the values you need:
```bash
cp .env.example .env
```

Never commit `.env`. For production, set strong random values for `JWT_ACCESS_SECRET`,
`JWT_REFRESH_SECRET`, `OTP_SECRET` and `INTEGRATION_ENCRYPTION_KEY`. Set
`INTEGRATION_ENCRYPTION_KEY` before you save credentials in the admin portal. Do not change the
key later, or the saved credentials cannot be decrypted.

**Gemini AI concierge setup (optional):**
The WRAPSCRAP AI assistant (AI concierge) and complaint classification use Google Gemini.
1. Create a key in Google AI Studio: https://aistudio.google.com/app/apikey
2. Set `GEMINI_API_KEY` in `.env`.
3. Keep `GEMINI_MODEL=gemini-2.5-flash`, or set another model your key can use.
4. You can also enter the key and model in **Admin → System Configuration → Integrations → Google Gemini — AI Concierge**.
   The value saved there overrides `.env`.

Without a Gemini key, the AI assistant falls back to simple rule-based replies. The rest of the
app keeps working.

**Razorpay Test Mode setup (test keys only):**
1. Create an account at https://dashboard.razorpay.com/signup
2. Navigate to Settings -> API Keys -> Generate Test Key
3. Copy the Test Key ID (starts with `rzp_test_`) and Test Key Secret
4. Configure only these two values in one of these places:
   - **Admin → System Configuration → Integrations → Razorpay Payment Gateway**: enter
     **Razorpay Test Key ID** and **Razorpay Test Key Secret**, run the connection test, then activate.
   - Or set them in `.env`:
     - `RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxx`
     - `RAZORPAY_KEY_SECRET=your_test_secret`

Razorpay is used in test mode only. Live keys and extra webhook fields are not needed to configure it.
If Razorpay keys are not configured, the API runs in mock checkout mode so the booking and payment
verification flow can still be exercised locally. With test keys configured, Razorpay test orders
and checkout are used, and signatures are verified server-side.

The API keeps the key secret server-side and returns the public Key ID with each Razorpay order
for checkout.

**Brevo email setup (for invoice email):**
1. Create a Brevo account and verify your sender email or domain.
2. In Brevo, open **SMTP & API → SMTP** and generate an SMTP key.
3. Sign in as Admin and open **Admin → System Configuration → Integrations → Brevo SMTP**.
   Enter host `smtp-relay.brevo.com`, port `587`, the SMTP login, the SMTP key as the password,
   and a verified sender email. Click **Test Connection**, then save and activate.
4. If you use the Brevo email API instead of SMTP, enter a Brevo API key. The app uses SMTP
   first, and uses the API key when no SMTP login is saved.

Saved integration values live in PostgreSQL and override `.env`. Secrets are encrypted and shown
masked in the portal.

### Seed Database
```bash
pnpm seed
```
Seeds service zones for cities across every Indian state and union territory, 17 waste/scrap
materials with city pricing, default accounts (Admin, Customer, Collector, Recycler), and coupons
(`INSTANT20`, `RECYCLE25`).

> Note: `pnpm seed` compiles the API and runs the compiled seed script because the decorator/schema
> metadata requires TypeScript compilation.

### Development
```bash
pnpm dev
```

Or on Windows, run `run.bat` and choose an option from the startup menu (both services, backend
only, or frontend only).

### Database connection monitor and recovery

The API watches the PostgreSQL connection. It runs `SELECT 1` every 15 seconds by default
(`DB_MONITOR_INTERVAL_MS` changes the interval). When the connection is lost, it tries to fix it:
it destroys and re-initialises the TypeORM `DataSource`, and for a local database URL it runs
`docker compose up -d postgres` to start the container again. The API also probes the database
before it starts and uses TypeORM retries at boot.

Health endpoints:
- `GET /health` — overall API health with database and monitor summary
- `GET /health/database` — database monitor state, recovery attempts and last error
- `GET /health/database/recover` — run a manual check and recovery now
- `GET /health/errors` — error monitor state and recent API/process errors
- `GET /health/errors/recover` — run the automatic recovery now
- `POST /health/errors/clear` — clear the recent error list

The error monitor catches every API error (even small 4xx errors), process warnings and
unhandled errors. It logs them, stores the recent list, and runs database recovery at once
when the error looks like a connection or server problem. The web app also retries failed
API calls automatically and shows a small status banner while the API reconnects.

### Running Frontend and Backend Separately

**Backend (NestJS API):**
```bash
cd apps/api
pnpm dev
```
Backend runs on http://localhost:4000

**Frontend (Next.js):**
```bash
cd apps/web
pnpm dev
```
Frontend runs on http://localhost:3000

For a production build, run `pnpm build`, then start the API with
`node apps/api/dist/src/main.js` (or `pnpm --filter @wrapscrap/api start`) and the web app with
`pnpm --filter @wrapscrap/web start`.

### Testing & Checks
```bash
pnpm test          # API tests (2 suites, 8 tests: full lifecycle + integration center)
pnpm typecheck     # TypeScript checks across workspace
pnpm build         # Production build for API and web
```

## Default Accounts (after seeding)
| Role | Phone | Password |
|------|-------|----------|
| Admin | +919900000001 | Wrapscrap@2026 |
| Customer | +919845000022 | Wrapscrap@2026 |
| Collector | +919845000011 | Wrapscrap@2026 |
| Recycler | +919845000033 | Wrapscrap@2026 |

## Marketplace Experience

### Main routes
| Route | Purpose |
|-------|---------|
| `/` | Quick-commerce homepage: hero, promo banners, quick actions, 15 categories, popular materials, how it works, real impact stats, AI assistant |
| `/categories` | Material marketplace with search, collection/condition filters and sorting, plus a city picker with cities across India |
| `/categories/[slug]` | Category detail: item type examples (for example glass window, glass vessel, glass vase), add custom item when not listed, accepted/rejected items, quality requirements, indicative pricing, pickup services |
| `/materials/[slug]` | Material detail with indicative rate, minimums, related materials and add-to-basket |
| `/basket` | "Your Pickup Basket": quantities, condition/notes, photos, coupons, scrap value vs. charges breakdown |
| `/checkout` | 7-step pickup checkout with saved addresses, current location, time slots, collection type, photos, valuation review and Razorpay payment |
| `/track/[id]` | Live collector tracking, status timeline, map, valuation approval and rating |
| `/customer` | Account dashboard: overview, pickups, invoices, wallet, rewards/coupons, addresses, recurring pickups, notifications, support/AI, settings |
| `/collector` | Collector portal: onboarding, online toggle, jobs, navigation, digital weighing, earnings and profile |
| `/recycler` | Recycler marketplace: inventory batches, purchase orders, bids/quotations, analytics and business profile |
| `/admin` | Admin dashboard: KPIs, pickups, users, collectors, recyclers, pricing editor, finance/invoices, coupons, audit logs and System Configuration |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | Authentication pages |
| `/pricing` | Live city-wise material pricing |
| `/how-it-works`, `/sustainability`, `/about`, `/faq`, `/contact`, etc. | Informational pages |

### Key API endpoints
| Method & Path | Description |
|---------------|-------------|
| `GET /api/v1/stats/public` | Real impact stats from completed pickups (waste kg, CO₂, households, collectors, recyclers) |
| `GET /api/v1/coupons` | List active coupons |
| `POST /api/v1/coupons/validate` | Validate a coupon against a pickup fee |
| `POST /api/v1/bookings` | Create pickup with material items, condition/notes, coupon, schedule, photos |
| `GET /api/v1/bookings/:id` | Booking, event timeline and enriched collector info for tracking |
| `POST /api/v1/bookings/:id/decline` | Collector declines an assigned job |
| `GET /api/v1/marketplace/offers` | Recycler's submitted purchase offers |
| `PATCH /api/v1/auth/me` | Update customer profile (name, email, city) |
| `PATCH /api/v1/pricing/materials/:id` | Admin material pricing update (rate and disposal fee per city) |
| `POST /api/v1/support/assistant` | Ask the Gemini AI concierge / support assistant |
| `POST /api/v1/support/ai-classify` | Classify a support complaint with Gemini |
| `POST /api/v1/support/complaints` | Create a support complaint |

### Financial flow
- **Estimated scrap purchase value** — what the customer may earn (indicative until digital weighing).
- **Collection charges** — disposal fees + a ₹29 pickup fee for every pickup type; coupons apply to paid pickup fees.
- **Final verified value** — calculated server-side from collector-recorded weights.
- **Settlement** — approved scrap payout is credited to the customer's WRAPSCRAP wallet; payouts/withdrawals are tracked separately.
- **Invoices** — a GST invoice is created for each captured payment. The invoice shows the
  line items and delivery status. Admin can generate an invoice for any captured payment and send
  it by email. A customer can generate an invoice only for their own completed booking with a
  captured payment.

## Admin integrations, invoices and billing automation

Sign in as an Administrator and open **Admin → System Configuration**. The saved values override
the `.env` file and take effect at once:

| Provider | Fields |
|----------|--------|
| Brevo SMTP | Host, port, login, SMTP key, sender email and name |
| Brevo Email API | API key and verified sender (fallback when SMTP is not set) |
| Brevo SMS | SMS API key and sender ID |
| Razorpay | Razorpay Test Key ID and Razorpay Test Key Secret (test mode only) |
| Google Gemini — AI Concierge | API key and model (default `gemini-2.5-flash`) |
| Billing automation | Invoice email and SMS switches, invoice prefix, company name, GSTIN, address |

Secrets are stored in PostgreSQL and stay masked in the portal. Each section has a test button.
Activation needs a passing test first. See [`docs/INTEGRATION_CENTER.md`](docs/INTEGRATION_CENTER.md)
for setup steps for each provider.

When a payment is captured (checkout verification or Razorpay webhook), the API makes a GST
invoice for that payment and sends it by Brevo SMTP email, plus a short SMS receipt. Admin can
also make an invoice on demand and send it by email. Customers can view and download their own
invoices, and generate one for a completed booking that has a captured payment.

| Method & Path | Description |
|---------------|-------------|
| `GET /api/v1/admin/integrations` | List providers with health, masked credential hints and activation state |
| `POST /api/v1/admin/integrations/:provider/test` | Test a provider connection |
| `POST /api/v1/admin/integrations/:provider/configure` | Save encrypted provider settings |
| `POST /api/v1/admin/integrations/:provider/activate` | Activate a provider after a passed test |
| `POST /api/v1/admin/integrations/:provider/deactivate` | Disable a provider |
| `GET /api/v1/admin/integrations/health` | Health summary for all providers |
| `GET /api/v1/admin/integrations/logs` | Integration and notification logs |
| `POST /api/v1/admin/integrations/test-email` | Send a test email |
| `POST /api/v1/admin/integrations/test-sms` | Send a test SMS |
| `GET /api/v1/admin/invoices` | All invoices with delivery status |
| `GET /api/v1/admin/invoices/:id` | One invoice |
| `POST /api/v1/admin/invoices/generate` | Generate an invoice for a booking with a captured payment |
| `POST /api/v1/admin/invoices/:id/send` | Send an invoice by email (body can include `to`) |
| `POST /api/v1/admin/invoices/:id/resend` | Send an invoice again |
| `GET /api/v1/admin/integrations/legacy` | Legacy integration settings (masked) |
| `PATCH /api/v1/admin/integrations` | Save legacy integration settings |
| `POST /api/v1/admin/integrations/test/email` | Legacy: send a test email |
| `POST /api/v1/admin/integrations/test/sms` | Legacy: send a test SMS |
| `POST /api/v1/admin/integrations/test/gemini` | Legacy: check the Gemini key |
| `POST /api/v1/admin/integrations/test/razorpay` | Legacy: check the Razorpay keys |
| `GET /api/v1/invoices` | Customer: list own invoices |
| `GET /api/v1/invoices/:id` | Customer: view own invoice |
| `POST /api/v1/invoices/booking/:bookingId` | Customer: generate an invoice for own completed booking with a captured payment |

## API Documentation
Swagger docs available at: http://localhost:4000/api/docs

## Project Structure
```
wrapscrap/
├── apps/
│   ├── web/          # Next.js frontend
│   └── api/          # NestJS backend
├── packages/
│   ├── ui/           # Shared UI components
│   ├── shared-types/ # Shared TypeScript types
│   ├── validation/   # Zod validation schemas
│   └── config/       # Brand config, service zones, constants
├── docs/             # Architecture, deployment, security, testing and integration docs
├── run.bat           # Windows startup script (menu for both/frontend/backend)
├── .env.example      # Environment template
└── README.md
```

## Documentation
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system design and data flow
- [`docs/INTEGRATION_CENTER.md`](docs/INTEGRATION_CENTER.md) — admin integration center and provider setup
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — deployment steps
- [`docs/SECURITY.md`](docs/SECURITY.md) — security practices
- [`docs/TESTING.md`](docs/TESTING.md) — test setup and commands
- [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) — current project status

## License
MIT
