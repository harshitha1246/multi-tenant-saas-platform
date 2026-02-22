# Partnr Multi-Tenant SaaS Platform

Production-ready multi-tenant SaaS platform for tenant onboarding, team management, project planning, and task tracking with strict tenant isolation and RBAC.

## Features
- Multi-tenant data isolation using `tenant_id`
- Roles: `super_admin`, `tenant_admin`, `user`
- JWT authentication (24h expiry)
- Tenant registration with transactional create (tenant + admin)
- Subscription plans (`free`, `pro`, `enterprise`) with user/project limits
- User management, project CRUD, task CRUD and status updates
- Health endpoint with DB connectivity check: `/api/health`
- Dockerized deployment with `database`, `backend`, `frontend`

## Tech Stack
- Frontend: React 19.2 + Vite 7.2
- Backend: Node.js 18 + Express 4.22
- Database: PostgreSQL 15
- Auth/Security: JWT + bcrypt
- Containerization: Docker + Docker Compose

## Architecture
- Frontend (React) consumes REST APIs from backend
- Backend enforces auth, RBAC, tenant isolation, and plan limits
- PostgreSQL stores tenant-scoped data (`tenants`, `users`, `projects`, `tasks`, `audit_logs`)

See design docs:
- `docs/research.md`
- `docs/PRD.md`
- `docs/architecture.md`
- `docs/technical-spec.md`

## Quick Start (Docker)

### Prerequisites
- Docker Desktop

### Run
```bash
docker-compose up -d --build
```

### Required URLs
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000/api`
- Health: `http://localhost:5000/api/health`

### Required service names and ports
- `database`: `5432:5432`
- `backend`: `5000:5000`
- `frontend`: `3000:3000`

## Environment Variables

Backend variables are documented in `backend/.env.example` and committed development values are in `backend/.env`.

Key variables:
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
- `JWT_SECRET`, `JWT_EXPIRES_IN`
- `PORT`, `NODE_ENV`, `FRONTEND_URL`

Frontend variables are in `docker-compose.yml`:
- `VITE_API_URL=/api`
- `VITE_PROXY_TARGET=http://backend:5000`

## Database Initialization

Migrations and seed data run automatically before backend starts (`backend/src/db/initDatabase.js`).

Seeded credentials are documented in `submission.json`.

## API Documentation

Complete endpoint docs are in:
- `docs/API.md`

Includes all required auth, tenant, user, project, and task endpoints.

## Local Development (Non-Docker)

### Prerequisites
- Node.js 18+
- PostgreSQL 15+

### Backend
1. Update `backend/.env` to use `DB_HOST=localhost` and valid DB credentials.
2. Ensure the database `saas_db` exists.
3. Run:

```bash
cd backend
npm install
npm run dev
```

Migrations and seed data run automatically on startup.

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Frontend will run on `http://localhost:5173` by default and proxy `/api` to the backend.

## Test Credentials

From `submission.json`:
- Super Admin: `superadmin@system.com` / `Admin@123`
- Demo Tenant Subdomain: `demo`
- Tenant Admin: `admin@demo.com` / `Demo@123`
- Users: `user1@demo.com` / `User@123`, `user2@demo.com` / `User@123`
