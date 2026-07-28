# ScriptSync

Secure multi-tenant SaaS platform for dubbing script preparation, translation review, and voice annotation. Built with Next.js 15, PostgreSQL, and TPN-grade content security.

![Next.js](https://img.shields.io/badge/Next.js-15-black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791)
![License](https://img.shields.io/badge/license-MIT-green)

## Features

### Core
- **Multi-tenant RBAC** — 5 roles (Studio Admin, Project Manager, Translator, Reviewer, Voice Director) with 15 granular permissions, company-level data isolation
- **Magic Link Auth** — Passwordless JWT authentication (HS256 via `jose`) with optional TOTP gate
- **Script Translation Workflow** — Segment-level translation editing with status pipeline: pending → translated → reviewing → approved/rejected
- **In-Browser Audio Recording** — Web Audio API with AudioWorklet for 48kHz/16-bit mono recording, WAV encoding, real-time level metering
- **Forensic Watermarking** — Canvas-based video player with diagonal email+timestamp watermark pattern, session ID tracking, TPN compliance label
- **Audit Logging** — Every content access and mutation logged with user, action, resource, IP, timestamp
- **Webhook System** — HMAC-SHA256 signed event delivery (8 event types) with auto-generated secrets

### Technical Stack
- **Frontend**: Next.js 15 App Router (RSC + Client Components), Radix UI, TanStack Query v5, Tailwind CSS
- **Backend**: Route Handlers, Server Components with DB queries, Zod DTO validation
- **Database**: PostgreSQL 16 via Drizzle ORM — 9 tables, 20+ indexes, full relations
- **Auth**: JWT middleware, cookie-based sessions, RBAC permission matrix
- **Logging**: Pino structured JSON logging with header redaction
- **Infra**: Docker multi-stage build, Terraform (S3/CloudFront/RDS), GitHub Actions CI

## Quick Start

### Prerequisites
- Node.js 20+
- PostgreSQL 16+ (local or [Neon](https://neon.tech) free tier)

### 1. Install dependencies

```bash
cd scriptsync
npm install
```

### 2. Configure environment

Create `.env` in the project root:

```env
DATABASE_URL=postgresql://user:password@host:5432/dbname?sslmode=require
JWT_SECRET=your-secret-key-minimum-64-characters-long-for-hs256-security!!
JWT_ISSUER=scriptsync
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

For a free cloud database, create one at [neon.tech](https://neon.tech) and use the provided connection string.

### 3. Run database migrations

```bash
npm run db:generate
npm run db:migrate
```

### 4. Seed demo data

```bash
node --env-file=.env --import tsx src/lib/db/seed.ts
```

This creates:
- 1 company "Demo Studio"
- 5 users (one per role): `admin@demo.studio`, `pm@demo.studio`, `translator@demo.studio`, `reviewer@demo.studio`, `director@demo.studio`
- 1 project "Frozen III — Russian Dub" with 1 episode, 5 segments, 3 translations
- 1 webhook endpoint
- 10 audit log entries

The seed script is idempotent — re-running it will clean and recreate all demo data.

### 5. Start development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Sign in with any demo email (e.g. `admin@demo.studio`) — click the debug "verify instantly" link on the magic link page.

## Demo Walkthrough

1. **Login** → `admin@demo.studio` → click "verify instantly"
2. **Dashboard** → real stats from DB (projects, segments, pending reviews, annotations) + audit activity feed
3. **Projects** → "Frozen III — Russian Dub" → project detail with episode stats
4. **Episode Player** → synthetic canvas video with forensic watermark, segment timeline, play/pause/seek
5. **Translate** → click a segment → edit translation → Save → status updates to "translated"
6. **Review** → Approve/Reject buttons appear for reviewable segments → status changes persist to DB
7. **Record Audio** → microphone recording with level meter (requires HTTPS or localhost)
8. **Webhooks** → Admin → Webhooks → "Create Webhook Endpoint" → select events → endpoint appears in table
9. **Audit Log** → Admin → Audit Log → all actions logged with user, timestamp, resource

### Role-Based Access

| Feature | Admin | PM | Translator | Reviewer | Director |
|---------|-------|----|------------|----------|----------|
| View projects | ✅ | ✅ | ✅ | ✅ | ✅ |
| Create projects | ✅ | ✅ | — | — | — |
| Edit translations | ✅ | — | ✅ | — | — |
| Review translations | ✅ | ✅ | — | ✅ | ✅ |
| Record audio | ✅ | — | — | ✅ | ✅ |
| Manage webhooks | ✅ | — | — | — | — |
| View audit log | ✅ | ✅ | — | — | — |
| Manage users | ✅ | — | — | — | — |

## Project Structure

```
scriptsync/
├── src/
│   ├── app/
│   │   ├── (dashboard)/          # Authenticated layout group
│   │   │   └── dashboard/
│   │   │       ├── page.tsx              # Dashboard — real DB stats + activity
│   │   │       ├── projects/
│   │   │       │   ├── page.tsx          # Project list (search, pagination)
│   │   │       │   └── [id]/
│   │   │       │       ├── page.tsx      # Project detail — episodes, stats
│   │   │       │       └── episodes/
│   │   │       │           └── [episodeId]/
│   │   │       │               ├── page.tsx                # RSC — DB queries
│   │   │       │               └── episode-player-client.tsx # Client — video, editor, recorder
│   │   │       └── admin/
│   │   │           ├── users/page.tsx    # User management
│   │   │           ├── webhooks/         # Webhook endpoints + create form
│   │   │           └── audit-log/page.tsx
│   │   ├── api/
│   │   │   ├── auth/login/route.ts       # Magic link generation
│   │   │   ├── auth/verify/route.ts      # Token verification + JWT issue
│   │   │   ├── projects/route.ts         # CRUD with pagination + search
│   │   │   ├── translations/[segmentId]/ # GET/PUT/PATCH — translate + review
│   │   │   ├── audio/upload/route.ts     # FormData WAV upload + DB record
│   │   │   ├── webhooks/route.ts         # GET/POST webhook endpoints
│   │   │   └── media/presign/route.ts    # S3 presigned URL generation
│   │   ├── auth/login/page.tsx
│   │   └── page.tsx                      # Landing page
│   ├── components/
│   │   ├── ui/                   # Radix + CVA design system (Button, Badge, Card)
│   │   ├── video-player/         # Canvas-based player with forensic watermark
│   │   ├── audio-recorder/       # AudioWorklet recorder with level meter
│   │   ├── script-editor/        # Segment list with inline edit + review
│   │   ├── sidebar.tsx           # Role-aware navigation
│   │   └── providers.tsx         # QueryClient + Toast
│   ├── hooks/
│   │   └── use-projects.ts       # TanStack Query hooks
│   ├── lib/
│   │   ├── db/
│   │   │   ├── schema.ts         # 9 tables, enums, relations, indexes
│   │   │   ├── index.ts          # Drizzle + postgres.js client
│   │   │   └── seed.ts           # Idempotent demo data seed
│   │   ├── auth/
│   │   │   ├── jwt.ts            # HS256 sign/verify via jose
│   │   │   ├── rbac.ts           # Permission matrix, can(), assertCan()
│   │   │   └── session.ts        # Cookie-based session reader
│   │   ├── dto/                  # Zod schemas (auth, project, webhook)
│   │   ├── audit/logger.ts       # Audit log writer
│   │   ├── webhooks/dispatch.ts  # HMAC-SHA256 signed delivery
│   │   ├── s3/presign.ts         # Presigned URL + CloudFront patterns
│   │   ├── api/response.ts       # Standardized JSON responses
│   │   ├── logger.ts             # Pino structured logging
│   │   └── utils.ts              # cn(), formatDuration(), formatTimecode()
│   └── middleware.ts             # JWT verification + header injection
├── drizzle/                      # Generated SQL migrations
├── terraform/                    # AWS infrastructure (S3, RDS, CloudFront)
├── .github/workflows/ci.yml     # CI: typecheck, lint, build, docker, terraform
├── Dockerfile                    # Multi-stage production build
├── docker-compose.yml            # App + PostgreSQL local stack
└── drizzle.config.ts
```

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server with Turbopack |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run typecheck` | TypeScript strict type checking |
| `npm run lint` | ESLint |
| `npm run db:generate` | Generate Drizzle migrations from schema |
| `npm run db:migrate` | Apply migrations to database |
| `npm run db:studio` | Open Drizzle Studio (DB browser) |
| `npm run db:seed` | Seed demo data |

## Docker

Build and run with Docker Compose (requires Docker):

```bash
docker-compose up --build
```

This starts the app on port 3000 with a PostgreSQL 16 container. Run migrations after first start:

```bash
docker-compose exec app npm run db:migrate
docker-compose exec app npm run db:seed
```

## Infrastructure (Terraform)

The `terraform/` directory contains AWS infrastructure configs:

- **S3** — Media and audio storage buckets with KMS encryption, versioning, CORS
- **CloudFront** — CDN distribution with OAC and signed URL key groups
- **RDS** — PostgreSQL 16 with managed credentials, performance insights
- **KMS** — Encryption keys for S3 and RDS

```bash
cd terraform
terraform init
terraform plan
terraform apply
```

## CI/CD

GitHub Actions pipeline (`.github/workflows/ci.yml`):

1. **TypeScript** — strict type checking
2. **Lint** — ESLint
3. **Build** — Next.js production build
4. **Docker** — multi-stage image build (main branch only)
5. **Terraform** — `validate` + `fmt -check`

## Security

- JWT tokens with HS256 signing, httpOnly secure cookies
- RBAC middleware on all API routes and pages
- Company-level data isolation (multi-tenant)
- Zod validation on all API inputs
- CSP headers, X-Frame-Options DENY, Permissions-Policy
- HMAC-SHA256 webhook payload signing
- Forensic watermarking with user email + session ID
- Pino logger redacts authorization headers
- Presigned URL pattern for media access (CloudFront signed URLs in production)

## License

MIT
