# MediLink

Multi-pharmacy medicine discovery and reservation platform, built with Next.js App Router, TypeScript, PostgreSQL, Prisma, Auth.js, Redis, and BullMQ.

## Local development

1. Copy `.env.example` to `.env` and set a random `AUTH_SECRET`.
2. Start PostgreSQL and Redis: `docker compose up -d`.
3. Install dependencies: `npm install`.
4. Generate the Prisma client and apply migrations: `npm run db:generate` and `npm run db:migrate`.
5. Seed the verified medicine catalogue with `npm run db:seed`. Set `SEED_DEMO=1` to also create an approved demo pharmacy with stocked inventory (demo login is printed to the console).
6. Start the website with `npm run dev`. In a second terminal, start reservation expiry processing with `npm run worker:reservations`.
7. To bootstrap a platform administrator, set `SUPER_ADMIN_EMAIL` to an existing account and run `npm run admin:promote`.

Migrations live in `prisma/migrations`; apply them to managed environments with `npm run db:deploy` (a release step, not at web-server startup). `GET /api/health` reports database connectivity for uptime checks.

The public medicine search only returns verified catalog records and labels stock `VERIFIED` only when the pharmacy checked it within the last 30 minutes. Reservation creation is restricted to signed-in customers and atomically places database-backed stock holds. Reservations require pharmacy confirmation; the worker releases holds after 15 minutes.

## Implemented foundation

- Central medicine catalog, identifiers, ingredient records, pharmacy branches, branch-scoped inventory, stock movements, reservations, audit events, subscriptions, notifications, and WhatsApp conversation/message tables.
- Auth.js credentials sign-in with bcrypt password hashes, customer registration, role-bearing sessions, pharmacy membership/branch access checks, and tenant-scoped inventory and reservation endpoints.
- Verified medicine search with distinct strength/form fields and stale-stock labels.
- Transactional reservation holds, locked stock edits, atomic availability guards, stock hold/release/fulfillment history, prescription verification guard for prescription-only products, and a BullMQ expiry worker.
- PostgreSQL/Redis local services through Docker Compose.

## Delivery plan and status

1. **Foundation and trust boundaries — implemented:** schema, customer auth, pharmacy registration/review APIs, tenant access checks, stock/search/reservation APIs, rate limits, audit records, and reservation expiry processing.
2. **Pharmacy operations — next:** dashboard UX, branch/staff administration, catalog entry and inventory workflows, expiry lots, barcode capture, alerts, and reports.
3. **Customer discovery — next:** autocomplete, location-aware distance sorting, medicine photo upload, image matching with confidence and customer confirmation, and reservation checkout refinements.
4. **Messaging and platform operations — in progress:** official WhatsApp verification/signatures, incoming text/image receipt, deduplication, catalogue replies, and handoff flagging are present; media recognition, reservation selection/confirmation in chat, and a pharmacist inbox remain.
5. **Production readiness — next:** provider credentials, deployment manifests, migrations against managed PostgreSQL, operational monitoring/alerts, and database-backed integration/concurrency tests.

## API surface

- `POST /api/auth/register` — create a customer account (passwords must be at least 12 characters).
- `GET /api/medicines/search?q=...` — search verified medicines and branch availability.
- `GET /api/reservations` — list the signed-in customer's reservations (super admins can inspect all).
- `POST /api/reservations` — request and hold stock at one branch.
- `PUT /api/pharmacy/inventory` — create/update branch stock for an authorized pharmacy member.
- `PATCH /api/pharmacy/reservations/:reservationId` — accept or reject a pending reservation.
- `/api/auth/*` — Auth.js sign-in/session endpoints.
- `GET /api/admin/pharmacies` and `PATCH /api/admin/pharmacies/:pharmacyId` — super-admin pharmacy review.
- `GET/POST /api/admin/medicines` and `PATCH /api/admin/medicines/:medicineId` — super-admin catalogue management (list, create, verify, activate/deactivate).
- `GET /api/health` — database connectivity check for uptime monitoring.
- `GET /api/pharmacy/reservations` — pending and historical reservations scoped to the signed-in member's assigned branches.
- `GET/POST /api/webhooks/whatsapp` — WhatsApp verification and signed, deduplicated Cloud API message handling.

## Production setup

Use managed PostgreSQL and Redis, durable object storage for medicine/Rx imagery, TLS, a strong `AUTH_SECRET`, and a separate worker process. Run migrations as a release step, not at web-server startup. Configure rate limits and monitoring before public launch. WhatsApp webhook verification, signature checking, message deduplication, catalogue matching, and text replies use the official Cloud API; image recognition, media download/upload, WhatsApp-based reservation selection, and a pharmacist inbox still require implementation and credentials.
