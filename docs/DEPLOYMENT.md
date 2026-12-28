# WRAPSCRAP Deployment Guide

## Prerequisites
- Node.js >= 20
- pnpm >= 9
- MongoDB Atlas account (or self-hosted MongoDB with replica set)
- Redis instance (managed or self-hosted)
- Vercel account (frontend)
- Render account (backend)
- GitHub Actions configured

## Environment Variables
Copy `.env.example` to `.env` and configure all required values.

### Required for Production
- `NODE_ENV=production`
- `MONGODB_URI` — MongoDB Atlas connection string with replica set
- `REDIS_URL` — Managed Redis URL
- `JWT_ACCESS_SECRET` — Strong random secret (32+ chars)
- `JWT_REFRESH_SECRET` — Strong random secret (32+ chars)
- `OTP_SECRET` — Strong random secret (32+ chars)
- `RAZORPAY_KEY_ID` — Production Razorpay key
- `RAZORPAY_KEY_SECRET` — Production Razorpay secret
- `RAZORPAY_WEBHOOK_SECRET` — Production webhook secret
- `INTEGRATION_ENCRYPTION_KEY` — Strong random key for encrypted integration credentials. Set it before saving credentials in the admin portal and do not change it later.
- `WEB_ORIGIN` — Production frontend URL
- `NEXT_PUBLIC_API_URL` — Production API URL
- `GEMINI_API_KEY` — Gemini key for the AI assistant (optional; can also be set in the admin portal)

## Frontend (Vercel)
1. Connect GitHub repository to Vercel
2. Set root directory to `apps/web`
3. Build command: `pnpm build`
4. Output directory: `.next`
5. Configure environment variables in Vercel dashboard

## Backend (Render)
1. Create new Web Service
2. Connect GitHub repository
3. Set root directory to `apps/api`
4. Build command: `pnpm install && pnpm build`
5. Start command: `node dist/src/main.js`
6. Configure environment variables in Render dashboard

## Database (MongoDB Atlas)
1. Create M0/M10 cluster
2. Enable replica set (required for transactions)
3. Configure IP whitelist for backend server
4. Create database user with read/write access
5. Get connection string and set as `MONGODB_URI`

## Redis
1. Use managed Redis (Upstash, Redis Cloud, or Render Redis)
2. Get connection URL and set as `REDIS_URL`
3. Enable persistence for data durability

## Pre-deploy checks
Run these commands before you deploy or push:
- `pnpm typecheck` — TypeScript checks on all packages
- `pnpm test` — API tests
- `pnpm build` — Production build for API and web

## Database Seeding
After deployment, run the seed script:
```bash
pnpm seed
```

This creates:
- Service zones (Mysuru, Bengaluru, Mangaluru)
- Waste materials with pricing rules
- Default admin, customer, collector, and recycler accounts

## Monitoring
- Backend logs: Render dashboard
- Frontend analytics: Vercel Analytics
- Error tracking: Configure Sentry (optional)
- Database monitoring: MongoDB Atlas dashboard