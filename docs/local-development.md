# Local development

Follow the [README quick start](../README.md#run-locally) to create your `.env` files and start Docker. Run the commands in this guide from the project root.

## Credentials

Each `.env.example` lists the settings for its service. Copy the examples once, then fill in your own development credentials. Docker Compose supplies `DATABASE_URL`, `RABBITMQ_URL`, and the internal URLs configured in the Compose file.

| Service | Settings to configure |
|---|---|
| `auth-service` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and a random `JWT_SECRET` |
| `main-api` | `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET_NAME`, `S3_PRESIGNED_URL_EXPIRES_IN`, `DOWNLOAD_TOKEN_SECRET`, `DOWNLOAD_TOKEN_EXPIRES_IN`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `CLIENT_URL=http://localhost:5173` |
| `notification-service` | `RESEND_API_KEY` and `AUTH_SERVICE_URL=http://auth-service:3001` |
| `blockchain-service` | Leave `MINT_ENABLED=false` and `PURCHASE_ENABLED=false` until you follow the [blockchain setup guide](blockchain-setup.md) |
| `client` | `VITE_API_URL=http://localhost:8000` |

Get Google OAuth credentials from [Google Cloud Console](https://console.cloud.google.com/), S3 credentials from AWS, Stripe **test-mode** keys from the [Stripe dashboard](https://dashboard.stripe.com/test/apikeys), and an email API key from [Resend](https://resend.com/).

For local Google sign-in, use this callback URL:

```text
http://localhost:8000/auth/google/callback
```

Generate each application secret separately, for example:

```bash
openssl rand -hex 32
```

Use the generated value for `JWT_SECRET`, and generate a different value for `DOWNLOAD_TOKEN_SECRET`. Set expiry values such as `S3_PRESIGNED_URL_EXPIRES_IN` and `DOWNLOAD_TOKEN_EXPIRES_IN` to `900` seconds to start.

`INTERNAL_SERVICE_TOKEN` is needed for SOL checkout. The value must match in your local auth-service, main-api, and blockchain-service. It can differ from another developer's token or the EC2 token.

## Test direct seller payments with Stripe Connect

Buyer payments go directly to the seller's Stripe Connected Account. Each Stripe Checkout session covers one seller. Sellers manage bank payouts in Stripe, and PasarPixel admins can view purchase records.

1. In the [Stripe Dashboard](https://dashboard.stripe.com/sandboxes), select the Sandbox used by `STRIPE_SECRET_KEY`. Open **Connect**, choose the **Platform** model, and complete the platform setup. [Stripe Direct Charges](https://docs.stripe.com/connect/charges#direct)
2. Sign in to the [Stripe CLI](https://docs.stripe.com/cli) using the same Sandbox. Forward platform and Connected Account events to the Checkout webhook. Keep the listener running and copy its `whsec_...` into `STRIPE_WEBHOOK_SECRET` in `services/main-api/.env` before rebuilding.

   ```bash
   stripe listen --forward-to http://localhost:8000/checkout/webhook --forward-connect-to http://localhost:8000/checkout/webhook
   docker compose -f infra/docker/docker-compose.yml up -d --build main-api
   ```

3. As an approved Seller, open **Settings → Stripe payments → Connect Stripe**. The Seller Dashboard reminder also links to this section. Complete the Stripe-hosted form using Sandbox test information. PasarPixel saves the connected account for that seller and checks whether card payments are enabled when the seller returns to Settings. Use **Continue Stripe setup** if Stripe needs more information. [Stripe onboarding](https://docs.stripe.com/api/v2/core/account-links/create)
4. As a Buyer, add a paid listing from that seller to your cart and click **Pay**. If you selected items from multiple sellers, use the **Pay** button below the relevant items and amount. Pay using test card `4242 4242 4242 4242`, a future expiry, and any three-digit CVC. Confirm the order is **Completed** and any items from other sellers remain in your cart. [Stripe test cards](https://docs.stripe.com/testing#cards)
5. In the same Stripe Sandbox, open the seller's Connected Account and confirm the test payment appears under that account. PasarPixel also records it under **Admin → Transactions**.

For hosted deployments, subscribe to Connected Account Checkout events and set `STRIPE_CONNECT_WEBHOOK_SECRET` to that endpoint's signing secret when it differs from the platform endpoint's secret.

## Common setup issues

| Problem | First thing to check |
|---|---|
| The app does not open | Docker Desktop is running and `docker compose -f infra/docker/docker-compose.yml ps` shows running services |
| A backend keeps restarting | Check its logs and confirm its required `.env` values are filled in |
| Settings changes do not take effect | Recreate the affected service with `docker compose -f infra/docker/docker-compose.yml up -d SERVICE_NAME` |
| Stripe payment stays pending | Keep `stripe listen` running and check that its current signing secret matches `STRIPE_WEBHOOK_SECRET` |
| Minting or SOL checkout is unavailable | These features are disabled by default; complete the [blockchain setup](blockchain-setup.md) first |

For example, view auth-service logs with:

```bash
docker compose -f infra/docker/docker-compose.yml logs -f auth-service
```

Database migrations run when services start. The local development setup also seeds auth-service and main-api; it does not import data from EC2 or another developer's machine.

### Marketplace returns 502 after removing withdrawals

If main-api logs report `P3009` for `20261113000400_remove_withdrawals`, check whether the old withdrawal tables contain records. That migration intentionally refuses to delete existing withdrawal data, which prevents the API from starting.

For this specific failed migration, preserve both retired tables and their enum in the `withdrawal_archive` schema using the recovery script below. It keeps their records, indexes, and relationships. The transaction rolls back if any step fails. Run these commands in order, and stop if any command fails:

```bash
docker compose -f infra/docker/docker-compose.yml stop main-api
docker compose -f infra/docker/docker-compose.yml exec -T postgres psql -U pasarpixel -d pasarpixel -v ON_ERROR_STOP=1 < services/main-api/prisma/recovery/archive-withdrawals.sql
```

After the archive transaction succeeds, the retired objects are absent from `public`, as the migration intended. Mark that migration applied, then start the API to apply any remaining migrations:

```bash
docker compose -f infra/docker/docker-compose.yml run --rm --no-deps --entrypoint pnpm main-api exec prisma migrate resolve --applied 20261113000400_remove_withdrawals
docker compose -f infra/docker/docker-compose.yml up -d main-api
docker compose -f infra/docker/docker-compose.yml logs --tail=50 main-api
```

Run this recovery once for an affected database. Archived records remain available in `withdrawal_archive.withdrawal_requests` and `withdrawal_archive.withdrawal_transfer_attempts`.

## Run checks outside Docker

Install Node.js 24 and pnpm 10.33.3 if you want to run scripts directly on your computer:

```bash
pnpm install
pnpm --filter client build
pnpm --filter blockchain-service test
```

See the [blockchain guide](blockchain-setup.md) for database integration tests and Devnet checks.

## Run Admin automated tests

Install workspace dependencies with `pnpm install`. The Admin integration and system tests use Node.js 22.15 or later and create separate, temporary Auth and Main API schemas in a disposable local PostgreSQL database. Set `TEST_DATABASE_URL` to its connection URL before running either suite. Use a database user that can create schemas.

```bash
pnpm test:admin:unit
pnpm test:admin:integration
pnpm exec playwright-core install chromium
pnpm test:admin:system
```

The system suite starts Vite, Auth, and Main API on local ports and runs the UI flows with Playwright. Vite proxies API calls in place of Kong. The test fixture replaces RabbitMQ publishing for report takedowns and seller approvals. To run with installed Google Chrome, set `ADMIN_TEST_BROWSER_CHANNEL=chrome` for the system command.

Once PostgreSQL and the browser are ready, run all three suites with `pnpm test:admin`.
