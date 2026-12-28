# WRAPSCRAP Testing

## Test Frameworks
- **Jest** — Unit and integration tests
- **Supertest** — HTTP API testing
- **mongodb-memory-server** — In-memory MongoDB for tests

## Running Tests
```bash
# Run all tests
pnpm test

# Run API tests only
pnpm --filter @wrapscrap/api test

# Run with coverage
pnpm --filter @wrapscrap/api test -- --coverage

# Typecheck
pnpm typecheck
```

## Test Coverage
### Unit Tests (planned)
- Authentication (register, login, OTP, refresh)
- Pricing calculations
- Dispatch algorithm (haversine, ranking)
- Booking transitions (state machine)
- Payment signature verification
- Wallet ledger operations
- Inventory atomic operations

### Integration Tests (implemented)
Current result: **2 suites passed, 8 tests passed**.

- `test/integration-center.spec.ts` — Integration Center: credential encryption, masked
  responses, admin-only access, test-before-activate rule, secret rotation, auth policy,
  OTP expiry, password reset single-use token, logout-all, and Gemini provider status.
- `test/app.e2e.spec.ts` — Full E2E lifecycle:
  1. Health check & serviceability
  2. Admin OTP login
  3. Material seeding
  4. Customer registration
  5. RBAC verification (customer blocked from admin)
  6. Collector registration & onboarding
  7. Admin approval of collector
  8. Collector goes online
  9. Customer creates booking → auto-dispatch
  10. Collector accepts → EN_ROUTE → ARRIVED → INSPECTING
  11. Collector submits authoritative valuation
  12. Customer approves → wallet credited + inventory batch created
  13. Recycler registration & approval
  14. Recycler browses inventory → places purchase order
  15. Overselling prevention verified
  16. Razorpay HMAC signature verification
  17. Admin audit logs

### Security Tests (implemented in E2E)
- Unauthorized admin access (403 for customer)
- Cross-user data access (booking ownership check)
- Invalid tokens (401)
- Duplicate payment prevention (idempotency)

### Performance Tests (planned)
- Concurrent booking creation
- Collector assignment contention (Redis locks)
- API response time benchmarks
- Database query performance
- WebSocket connection load

## Test Environment
- `NODE_ENV=test` enables in-memory MongoDB
- MongooseModule.forRoot uses MongoMemoryServer URI
- All external services (Razorpay, Redis) use mock/dev modes
- JWT secrets use dev defaults

## CI/CD
Run these checks before you push:
1. `pnpm install`
2. `pnpm typecheck`
3. `pnpm test`
4. `pnpm build`