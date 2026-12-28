# WRAPSCRAP – Enterprise Integration Control Center & Auth Upgrade

## 1. What was built

- **Centralized Super Admin Integration Center** at **Admin → System Configuration**.
  - Left sidebar sections: General Settings, Integrations & API Keys, Email Configuration,
    SMS Configuration, Payment Gateway, AI Services, Authentication Settings, Notification Settings,
    API Health Monitor, System Logs, Security & Audit Logs.
  - Provider cards for: Brevo SMTP, Brevo Transactional Email API, Brevo SMS API, Razorpay,
    Image Enhancement (Remini listed as unavailable), Authentication & OTP.
  - Every card shows real status from the backend: provider logo, description, health, last
    successful connection, last test time, active/inactive, last error, secret version.
  - Actions: Configure / Edit Configuration modal, Test Connection, Save & Activate,
    Disable Integration, credential rotation, masked credential hints, show/hide toggles.
  - Workflow: enter credentials → Test Connection (real provider call) → Save & Activate.
    Activation is refused until a real test has passed.
- **Runtime configuration**: credentials saved in the Integration Center override `.env` values
  at runtime with safe cache invalidation. No redeploy is needed for credential changes.
- **Secrets management**: AES-256-GCM authenticated encryption at rest
  (`INTEGRATION_ENCRYPTION_KEY`). Secrets are never returned by GET endpoints; only masked hints
  and presence flags are returned. Rotation increments `secretVersion` and requires a new test.
- **Notification engine**: event-driven email + SMS + in-app dispatcher with branded templates,
  retries (3 attempts), deduplication via Redis keys and delivery logs. Events wired into
  registration, pickup creation/acceptance, collector assignment/arrival, valuation, completion,
  payment capture, cancellation and admin alerts.
- **Image enhancement**: provider-adapter flow (`POST /api/v1/images/enhance`) with explicit
  consent flag. Remini is clearly marked unavailable (public API discontinued); Clipdrop/custom
  compatible adapters are supported.
- **Authentication upgrade**:
  - Split-screen premium login/register pages with WRAPSCRAP branded artwork.
  - Roles: Super Admin, Ops Admin, Customer/Household, Collector, Recycler, Corporate.
  - Password login, mobile OTP login, admin MFA step, Google sign-in (only when configured),
    forgot password, secure reset, email verification, refresh-token rotation, logout and
    logout from all devices.
  - Security: bcrypt hashing, login attempt lockout (5 failures → 15 min), OTP expiry/attempt
    limits/resend cooldown, hashed OTP and reset tokens, HTTP-only refresh cookie (in addition
    to bearer tokens for existing clients), audit logs, backend-verified roles.
  - Public registration rejects admin roles at the API validation layer.

## 2. Environment variables

| Variable | Purpose |
|---|---|
| `INTEGRATION_ENCRYPTION_KEY` | Master key for AES-256-GCM credential encryption. Set a long random value in production. |
| `DEFAULT_COUNTRY_CODE` | Default country code for SMS (default `+91`). |
| `BREVO_SMTP_HOST/PORT/USER/PASS/FROM` | Legacy fallback values (admin portal values win when active). |
| `BREVO_EMAIL_API_KEY`, `BREVO_SMS_API_KEY`, `SMS_SENDER` | Legacy fallback values. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Legacy fallback values. |
| `ADMIN_ALLOWLIST_PHONES`, `ADMIN_ALLOWLIST_EMAILS` | Admin OTP allowlist. |
| `WEB_ORIGIN` | Used in email links (reset, verification) and tracking. |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL`, `OTP_SECRET` | Auth secrets (existing). |

Provider credentials normally live in MongoDB (`integration_configs`, encrypted), not in `.env`.

## 3. Database changes

- `users`: added `emailVerifiedAt`, `emailVerificationTokenHash`, `emailVerificationExpiresAt`,
  `failedLoginAttempts`, `lockedUntil`, `mfaEnabled`; role enum extended with `CORPORATE`,
  `OPS_ADMIN`, `SUPER_ADMIN`.
- New collection `integration_configs`: `provider`, `service`, `environment`,
  `encryptedCredentials` (AES-256-GCM object), `publicConfiguration`, `isEnabled`, `isValidated`,
  `healthStatus`, `lastTestedAt`, `lastSuccessfulAt`, `lastError`, `secretVersion`,
  `validatedFingerprint`, `createdBy`, `updatedBy`, timestamps.
- New collection `integration_logs`: connection-test / activation / notification delivery logs.
- New collection `password_reset_tokens`: hashed one-time reset tokens with expiry.
- Existing `audit_logs` records all integration and auth actions.

## 4. Admin endpoints (Super Admin only: `ADMIN` or `SUPER_ADMIN`)

All under `api/v1`:

| Method & Path | Purpose |
|---|---|
| `GET /admin/integrations` | List all providers with health, masked credential hints, validation and activation state. |
| `GET /admin/integrations/:provider` | Single provider detail. |
| `POST /admin/integrations/:provider/test` | Real connection test (body may contain unsaved fields and `sendTo`). |
| `POST /admin/integrations/:provider/configure` | Validate and save configuration (secrets encrypted). |
| `PATCH /admin/integrations/:provider` | Partial update. |
| `POST /admin/integrations/:provider/activate` | Activate after validation; live Razorpay needs `{ confirmLive: true }`. |
| `POST /admin/integrations/:provider/deactivate` | Disable integration. |
| `POST /admin/integrations/:provider/rotate-secret` | Rotate secrets, increment secret version, invalidate validation. |
| `GET /admin/integrations/health` | Global health snapshot and counts. |
| `GET /admin/integrations/logs` | Integration/notification logs (`?provider=&limit=`). |
| `POST /admin/integrations/test-email` | Send test email (`to`, optional `provider`). |
| `POST /admin/integrations/test-sms` | Send test SMS (`to`). |
| `POST /admin/integrations/razorpay/test` | Validate Razorpay credentials (read-only, never creates a charge). |
| `POST /images/enhance` | Authenticated image enhancement request with `consent: true`. |

Auth endpoints: `POST /auth/register`, `/auth/login`, `/auth/otp/send`, `/auth/otp/verify`,
`/auth/mfa/verify`, `/auth/refresh`, `/auth/logout`, `/auth/logout-all`,
`/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email`,
`/auth/resend-verification`, `/auth/google`, `GET/PATCH /auth/me`.

Legacy endpoints (`/admin/integrations/legacy`, `PATCH /admin/integrations`,
`/admin/integrations/test/email|sms|gemini|razorpay`) remain for compatibility with old clients.

## 5. Brevo setup

1. Create a Brevo account and verify your sender domain or sender email (Senders, Domains & Dedicated IPs).
2. **SMTP**: Brevo → SMTP & API → SMTP tab → Generate a new SMTP key. In Admin → System
   Configuration → Email Configuration → Brevo SMTP enter:
   - Host `smtp-relay.brevo.com`, Port `587`, Encryption `STARTTLS`
   - SMTP Username (shown next to the SMTP key, e.g. `9xxxxx@smtp-brevo.com`)
   - SMTP Password = the SMTP key (do not paste an API key here)
   - Sender Name `WRAPSCRAP`, Sender Email (verified sender), optional Reply-To.
   Run **Test Connection** (optionally send a test email), then **Save & Activate**.
3. **Email API**: Brevo → SMTP & API → API Keys → create an API key with email permission.
   Configure Brevo Transactional Email API with the API key and verified sender. This key is
   separate from the SMTP password.
4. **SMS**: create an API key with SMS permission and configure Brevo SMS with an approved
   sender ID (6 chars, e.g. `WRAPSC`), default country code `+91`, and enable transactional SMS.
   Brevo SMS sender IDs/credits may require Brevo account approval.
5. **Authentication & OTP**: run Test Connection (requires a configured Brevo SMS or Email
   channel), adjust OTP expiry/attempts/cooldown and admin MFA, then Save & Activate.

## 6. Razorpay setup

1. Create a Razorpay account and complete KYC for live payments.
2. Dashboard → Account & Settings → API Keys → generate **Test** keys (`rzp_test_…`).
3. Configure Payment Gateway: Mode `Test`, Test Key ID, Test Key Secret, Test Webhook Secret.
   Run **Test Connection** (read-only orders check), then **Save & Activate**.
4. Webhooks: Dashboard → Settings → Webhooks → add `https://<api-host>/api/v1/payments/razorpay/webhook`
   with events `payment.captured`, `payment.failed`, `order.paid`, and use the webhook secret
   entered in the admin portal.

## 7. Switching Razorpay from test to live

1. Complete Razorpay KYC and generate Live keys (`rzp_live_…`) and a live webhook secret.
2. In Admin → System Configuration → Payment Gateway → Edit Razorpay:
   change Mode to `Live`, enter Live Key ID, Live Key Secret, Live Webhook Secret.
3. Run **Test Connection** using the live keys (still read-only; no charge is created).
4. Tick the explicit **live confirmation** checkbox and click **Save & Activate**.
   Without `confirmLive: true`, the backend refuses live activation.
5. Update the Razorpay webhook to use the live webhook secret and URL.

## 8. Testing results

`cd apps/api && npx jest --runInBand` → **2 suites passed, 8 tests passed**:
- Secrets encryption/decryption, masking and error sanitisation.
- Admin-only access to integration endpoints; admin self-registration blocked.
- Configure → test requirement → activate workflow; secrets never returned; validation reset on change.
- Remini marked provider-unavailable and cannot be activated.
- Auth policy validation/activation, secret rotation (version bump), deactivation, logs and audit records.
- OTP expiry rejection; password reset token single-use; logout-all revokes refresh tokens.
- Forgot-password returns a clear service-unavailable message when email is not configured.
- Existing end-to-end Customer → Collector → Wallet → Inventory → Recycler → Admin lifecycle test.

`cd apps/api && npx tsc --noEmit` and `cd apps/web && npx tsc --noEmit` both pass.
No real Brevo or Razorpay credentials were available in this environment, so live provider
delivery (actual email/SMS receipt and real Razorpay payment) was not executed here — use the
Test Connection / Send test buttons in the admin portal after entering real credentials.

## 9. External approvals / verification required

- **Brevo**: verified sender email/domain; SMS sender ID/credits approval; transactional SMS
  availability for India.
- **Razorpay**: KYC/account activation for live mode; webhook configuration in the Razorpay dashboard.
- **Remini**: no public API is available (discontinued); requires choosing Clipdrop or another
  compatible provider with its own API key.
- **Google sign-in**: optional; requires a Google Cloud OAuth client ID configured in
  Authentication Settings (frontend Google button integration still needs the client ID wiring).
- **Image enhancement custom providers**: must support the configured endpoint/auth contract
  (POST `{ image_url }` returning a result URL field).
