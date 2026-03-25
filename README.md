# api1 — Task Management API

NestJS REST API for task management with JWT authentication, Redis rate limiting, and PostgreSQL persistence. Designed to handle **100 000 requests per day** and scale horizontally.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | NestJS 10 |
| Language | TypeScript 5 |
| Database | PostgreSQL 16 (TypeORM) |
| Cache / Rate-limit store | Redis 7 (ioredis) |
| Auth | JWT (passport-jwt) + bcrypt |
| Validation | class-validator / class-transformer |
| Security headers | helmet |
| API docs | Swagger (OpenAPI 3) |

---

## Security measures

- **JWT access tokens** (15 min expiry by default) — short TTL limits the blast radius of token leakage.
- **bcrypt** (12 rounds) for password hashing — resistant to brute-force and GPU attacks.
- **Helmet** — sets secure HTTP headers (CSP, HSTS, X-Frame-Options, etc.).
- **CORS** — explicit allowed origins; wildcard only in development.
- **Global `ValidationPipe`** with `whitelist: true` and `forbidNonWhitelisted: true` — strips / rejects unknown properties, preventing mass-assignment attacks.
- **Rate limiting (Redis-backed)** — two throttle windows applied globally, stricter limits on auth endpoints:
  - `short`: 100 req / min per IP (login: 10, register: 5)
  - `daily`: 100 000 req / day per IP
- **Resource isolation** — each user can only read / mutate their own tasks (ownership check in `TasksService`).
- **UUID primary keys** — non-guessable resource identifiers.
- **Parameterised queries** — TypeORM QueryBuilder never interpolates raw user input into SQL.
- **Secrets via environment variables** — nothing sensitive is hard-coded.

---

## Getting started

### 1. Prerequisites

- Node.js ≥ 20
- Docker & Docker Compose

### 2. Start infrastructure

```bash
docker compose up -d
```

This starts **PostgreSQL 16** on `5432` and **Redis 7** on `6379`.

### 3. Configure environment

```bash
cp .env.example .env
# Edit .env — change JWT_SECRET and JWT_REFRESH_SECRET at minimum
```

### 4. Install dependencies

```bash
npm install
```

### 5. Run in development

```bash
npm run start:dev
```

API: `http://localhost:3000/api`  
Swagger: `http://localhost:3000/api/docs`

---

## API endpoints

### Auth — `/api/auth`

| Method | Path | Description | Auth |
|---|---|---|---|
| `POST` | `/register` | Create account | — |
| `POST` | `/login` | Get JWT token | — |

### Tasks — `/api/tasks`

| Method | Path | Description |
|---|---|---|
| `POST` | `/` | Create task |
| `GET` | `/` | List tasks (pagination, filter, search) |
| `GET` | `/:id` | Get task |
| `PATCH` | `/:id` | Update task |
| `DELETE` | `/:id` | Delete task |

All task endpoints require `Authorization: Bearer <token>`.

#### Query params for `GET /tasks`

| Param | Type | Description |
|---|---|---|
| `page` | number | Page number (default 1) |
| `limit` | number | Items per page 1–100 (default 20) |
| `status` | TaskStatus | Filter by status |
| `priority` | TaskPriority | Filter by priority |
| `search` | string | Full-text search on title & description |

---

## Scalability notes

- **Connection pool** — PostgreSQL pool is configured with `max: 20 / min: 5` connections — tune via env vars.
- **Redis-backed rate limiting** — throttler counters are stored in Redis, so multiple API instances share the same rate limits (safe for horizontal scaling behind a load balancer).
- **Stateless JWT auth** — any instance can verify tokens without shared session storage.
- **Composite DB indexes** on `(userId, status)` and `(userId, createdAt)` speed up common list queries.
- **`DB_SYNCHRONIZE=false` in production** — use `npm run migration:run` to apply schema changes safely.

---

## Available scripts

```bash
npm run start:dev        # Development (watch mode)
npm run build            # Compile to dist/
npm run start:prod       # Run compiled build
npm run migration:generate  # Generate migration from entity changes
npm run migration:run       # Apply pending migrations
npm run migration:revert    # Revert last migration
npm run test             # Unit tests
npm run test:cov         # Coverage report
```
