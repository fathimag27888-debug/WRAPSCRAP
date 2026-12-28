# WRAPSCRAP Security

## OWASP Practices Followed
- **A01:2021 - Broken Access Control**: RBAC with role-based guards; object-level access prevents customers accessing other customers' bookings; collectors only access assigned bookings; admins cannot create themselves via public registration.
- **A02:2021 - Cryptographic Failures**: JWT with HS256, salted bcrypt password hashing (12 rounds), OTP HMAC with secret, Razorpay HMAC-SHA256 signature verification.
- **A03:2021 - Injection**: Zod schema validation on all inputs; MongoDB parameterized queries; no raw SQL; Mongoose ODM protects against NoSQL injection.
- **A04:2021 - Insecure Design**: Secure by design with least-privilege access; all admin actions recorded in audit logs; input sanitization; MIME type verification for uploads.
- **A05:2021 - Security Misconfiguration**: CORS restricted to approved origins; environment-based config (dev/prod); secrets never hardcoded; admin allowlist for phones/emails only.
- **A06:2021 - Vulnerable Components**: Regular dependency updates via pnpm; vulnerable components minimized; peer dependencies locked.
- **A07:2021 - Identification & Authentication**: JWT with sub/role/phone/cityCode; refresh token revocation; OTP with 5-attempt limit + rate limiting; session revocation.
- **A08:2021 - Software Failures**: Input validation on all endpoints; error boundaries; failed request handling; graceful degradation; idempotency keys for payments.
- **A09:2021 - Security Logging & Monitoring**: Audit logs for all admin actions; notification delivery status tracking; failed attempt counting; intrusion detection via rate limiting.
- **A10:2021 - Server-Side Request Forgery**: CORS restrictions; input validation on all URLs; proxy restrictions.

## Authentication Security
- Access tokens: 15min TTL, signed with JWT_ACCESS_SECRET
- Refresh tokens: 30-day TTL, HMAC-hashed, single-use (revoked on use)
- OTP: 5-minute expiry, 6-digit, rate-limited to 5 attempts/10min per phone
- Admin allowlist: Only pre-approved phones can register as ADMIN
- Password: bcrypt with 12 rounds minimum; 8-char minimum

## Authorization Security
- Guards: `JwtAuthGuard` (validates Bearer token), `RolesGuard` (checks required roles)
- Roles: `CUSTOMER`, `COLLECTOR`, `RECYCLER`, `CORPORATE`, `ADMIN`, `OPS_ADMIN`, `SUPER_ADMIN` — enforced by server-side guards; public registration rejects admin roles
- Object-level: `canActivate` checks `String(booking.customerId) === user.sub` or collector assignment

## Financial Security
- Never trust frontend payment status; always verify Razorpay signature server-side
- Idempotency keys prevent duplicate payment requests
- Separate flows: customer payment vs. collector settlement vs. recycler purchase
- Wallet: withdrawable cash vs. non-withdrawable promotional credits clearly distinguished
- Minimum withdrawal: ₹50; commissions applied per-role

## File Upload Security
- MIME type verification
- File size limits
- Secure storage via Cloudinary/S3 with signed URLs
- No executable files allowed

## Rate Limiting
- OTP: 5 attempts per 10 minutes per phone number
- General API: configurable per-endpoint via Redis rate limiter
- WebSocket: connection limits per authenticated user

## Database Security
- No embedded unlimited history in user/booking documents
- Financial ledger records independent of booking documents
- Transactions backed by MongoDB replica set
- Regular backups configured
- Indexes for query performance and access pattern optimization