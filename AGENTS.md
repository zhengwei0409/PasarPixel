# PasarPixel

## Communication

- Use roughly 60% Chinese when explaining changes. Keep key technical terms in English.
- Keep explanations direct, brief and beginner-friendly.

## Project context

PasarPixel is a pnpm monorepo for a digital asset marketplace that supports traditional licensing and Solana NFT purchases. Buyers browse and purchase assets. Sellers upload assets and manage listings. Admins manage accounts, moderate content and monitor the platform. An account can have multiple roles.

- The frontend uses React, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod, Axios and Phantom Wallet.
- All four Node.js services use Express, TypeScript and Prisma. Each service owns its PostgreSQL schema and migrations. Amazon S3 stores asset files.
- Local development uses Docker Compose and Solana Devnet. Stripe Connect handles card payments, Resend delivers transactional email and RabbitMQ carries asynchronous events.
- Use Git and GitHub for version control. Preserve uncommitted changes and avoid unrelated changes to schemas, dependencies and APIs.

| Service | Internal port | Responsibilities |
| --- | --- | --- |
| auth-service | 3001 | Password and Google OAuth 2.0 sign-in, JWTs, refresh tokens, 2FA, roles and account status |
| main-api | 3002 | Profiles, stores, seller applications, assets, carts, orders, Stripe Checkout, moderation, reports, NFT snapshots and SOL order fulfillment |
| notification-service | 3003 | RabbitMQ consumers, Resend email, in-app notifications and read status |
| blockchain-service | 3004 | Phantom wallet binding, Metaplex Core minting, SOL purchases, on-chain proofs and periodic reconciliation |

## Layered Architecture

HTTP requests follow the flow below. Access the database only when an operation needs to read or persist data.

```text
Route → Middleware → Controller → Service → Prisma → Database
RabbitMQ → Consumer → Service
Background worker → Service
Service → External integration
```

- **Routes** register only the HTTP method, path, middleware and controller. Preserve registration order. Wire dependencies and global middleware in the application entry point.
- **Middleware** handles authentication, authorization, request validation and rate limiting. Use standalone functions or factories when configuration is required. Existing validators pass parsed input through `res.locals.input`. Delegate database-backed permission checks to services.
- **Controllers** are standalone functions. Read validated input and caller identity, call a service and handle HTTP status codes, headers, JSON, redirects and file streams. Preserve response shapes.
- **Services** group business logic by domain. Prefer factory functions with dependency injection, following `walletService(db, clientOrigin)`. Accept plain data and return domain results. Use Prisma directly for queries and transactions without adding a DAO layer. Coordinate external APIs, storage and event publishing. Keep ownership, state transition and concurrency checks that depend on database state here.
- **Consumers** bind queues, parse messages, call services and acknowledge or reject deliveries with `ack` or `nack`. Preserve retry, idempotency and failure handling rules.
- **Dependency direction** runs from outer layers to inner layers. Services must never import routes, controllers, middleware or consumers, or accept Express `Request` or `Response` objects. Communicate across services using HTTP or events. Never access another service's database directly.
- **Errors and utilities** should follow existing conventions. Define custom errors as classes extending `Error`. Preserve each API's error format. Auth and Main API use `ServiceError`. Blockchain uses `HttpError`. Write utilities as standalone pure functions where practical.

## Contracts and integrations

- Route browser requests through Kong at `http://localhost:8000` during local development. Docker Compose exposes the four backend ports only on the internal network. Configure global CORS in Kong.
- Use `client/src/lib/apiClient.ts` and `VITE_API_URL` for frontend requests. The Axios interceptor attaches a Bearer token to protected requests. Preserve public path exceptions and session refresh behavior.
- Main API, Notification and Blockchain verify identity and roles through Auth's `/auth/me` endpoint. Only Auth uses `JWT_SECRET`. Protected internal calls use the `x-internal-token` header and `INTERNAL_SERVICE_TOKEN`.
- Register the Stripe webhook with `express.raw()` before `express.json()` so platform and Connect signatures can be verified against the raw body. Preserve idempotency checks for payments and blockchain fulfillment.
- Name each RabbitMQ fanout exchange after its event. Each subscribing service binds its own durable queue, such as `user.registered.main-api` or `user.registered.notification`. Auth publishes `user.registered` and `password.reset`. Main API publishes seller, asset and order events. Auth consumes seller role changes and user deletions.
- Account moderation uses the dedicated `account.moderation.notification` queue and a retry queue. Preserve publisher confirmations and deduplication by moderation ID.
- When sending both email and an in-app notification, catch `sendEmail()` errors separately so email failure does not prevent the database write. The email-only `password.reset` event passes delivery failures to the consumer.
- Keep exchange and queue constants in `shared/utils/messaging.ts` and event types in `shared/types/events.ts`. Check both publishers and consumers when changing contracts.

## Directory structure

```text
client/src/
  components/  pages/  hooks/  services/  stores/  types/  lib/
services/{auth-service,main-api,notification-service,blockchain-service}/
  prisma/             schema.prisma, migrations/ and service-specific seeds
  src/
    index.ts          startup, consumers and background jobs
    app.ts            Express composition and global middleware
    routes/           endpoint registrations
    middleware/       authentication, authorization and validation
    controllers/      HTTP handlers
    services/         domain operations and transaction boundaries
    consumers/        RabbitMQ subscribers where applicable
    lib/              clients, adapters and helpers
  tests/              service unit and integration tests
shared/               types/ and utils/
gateway/kong/kong.yml Kong routes and CORS
infra/docker/         local and EC2 Compose files
programs/             Solana Anchor purchase program (Rust)
tests/                shared test helpers and admin integration tests
```

Frontend pages render the UI, hooks manage TanStack Query and services wrap API calls. The frontend `lib/` directory contains the API client, query client and utilities. Auth configures Passport in `services/auth-service/src/config/passport.ts`.

## Verification

- In each service directory, run `pnpm exec prisma generate`, `pnpm exec tsc --noEmit`, `pnpm build` and `node --test tests/*.test.cjs` in order. Some tests read from `dist/`. The pnpm workspace can share the default generated Prisma Client, so generate and check one service at a time. Blockchain uses a separate output directory.
- For Main API and Blockchain, set `TEST_DATABASE_URL` to a disposable local PostgreSQL database before running `node --test tests/*.integration.cjs`. Never run test cleanup against a project database.
- Run `pnpm test:admin` from the repository root for unit, integration and browser system tests. Browser tests require Chromium available to Playwright or a configured `ADMIN_TEST_BROWSER_CHANNEL`.
- For payments, media, authentication or messaging changes, verify both success and failure paths and report which external integrations used mocks.
