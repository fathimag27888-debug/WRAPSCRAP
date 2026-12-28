# WRAPSCRAP Architecture

## Overview
WRAPSCRAP is a modular monolith built as a pnpm workspace monorepo with Turborepo orchestration.

## Backend Architecture
- **Framework**: NestJS with modular structure
- **Database**: MongoDB with Mongoose ODM
- **Cache/Queue**: Redis (ioredis) + BullMQ
- **Real-time**: Socket.IO WebSocket gateway
- **Auth**: JWT + refresh token rotation + OTP

### Module Structure
Each module contains:
- Controllers (REST endpoints)
- Services (business logic)
- Schemas (Mongoose models)
- DTOs (Zod validation)
- Guards (authorization)

### Modules
1. **Auth** — Registration, login, OTP, refresh tokens, profiles
2. **Waste Pricing** — Materials, pricing rules, serviceability
3. **Bookings Dispatch** — Booking lifecycle, smart dispatch, valuation, approval
4. **Payments Wallet** — Razorpay integration, wallet, withdrawals
5. **Collectors** — Onboarding, location tracking, earnings
6. **Recyclers Marketplace** — Inventory browsing, purchase orders
7. **Admin** — Dashboard, user management, finance, audit logs
8. **Notifications Support** — Notifications, Gemini AI assistant, complaints
9. **Integration Center** — Encrypted provider settings (Brevo, Razorpay, Gemini), health and logs
10. **Integrations / Billing** — GST invoice generation, invoice email via Brevo SMTP, billing automation
11. **Realtime** — Socket.IO gateway for live updates

## Frontend Architecture
- **Framework**: Next.js 15 with App Router
- **State**: TanStack Query for server state, React Context for auth
- **Styling**: Tailwind CSS with custom design tokens
- **Components**: Shared UI package with reusable components

### Route Groups
- `/` — Public website
- `/customer` — Customer portal (booking, wallet, sustainability, AI support)
- `/collector` — Collector portal (onboarding, jobs, valuation, earnings)
- `/recycler` — Recycler marketplace (inventory, purchase orders)
- `/admin` — Admin dashboard (overview, users, finance, audit)

## Data Flow
1. Customer creates booking → Backend validates and stores
2. Smart dispatch assigns nearest online verified collector
3. Collector accepts → navigates → verifies weight → submits valuation
4. Backend calculates authoritative valuation
5. Customer approves → Wallet credited + Inventory batch created
6. Payment captured → GST invoice created and emailed via Brevo SMTP
7. Recycler browses inventory → places purchase order (atomic)
8. Admin monitors complete transaction history, integration health and invoices

## Security
- JWT access/refresh tokens with rotation
- RBAC with role-based guards
- Object-level access control
- Rate limiting via Redis
- Input validation with Zod
- Webhook signature verification
- Audit logging for admin actions