# EC2 deployment

Push to `main` builds five Linux AMD64 images in GitHub Actions, tags them with
the commit SHA and pushes them to GHCR. The deploy job assumes an AWS role using
OIDC and runs the deployment through SSM. No inbound SSH from GitHub runners is
needed. The existing SSH rule can remain restricted to your IP.

On accounts without IAM OIDC, use the pull deployment described below. GitHub
Actions still builds and publishes the same images.

## 1. Publish the deployment files

Review and commit these changes, then push to `main`. Images can build before AWS
setup is finished; the deploy job will fail until its repository variables are set.
The workflow also supports **Actions → Deploy EC2 → Run workflow** on `main`.

After the first build, open each package under your GitHub profile → Packages:
`pasarpixel-auth-service`, `pasarpixel-main-api`,
`pasarpixel-notification-service`, `pasarpixel-blockchain-service`, `pasarpixel-client`.
In each package's settings, change **visibility to public**, so EC2 can pull
without registry credentials. Public repository code does not automatically
make its GHCR packages public. Do not put secrets into Docker images.

## 2. Enable SSM and GitHub OIDC

On your Mac, with AWS CLI authenticated, set the Region and instance ID from
the EC2 console, then run:

```bash
AWS_REGION=ap-southeast-2
EC2_INSTANCE_ID=i-REPLACE_WITH_YOUR_INSTANCE_ID
python3 infra/ec2/setup-aws.py --region "$AWS_REGION" --instance-id "$EC2_INSTANCE_ID"
```

This creates an SSM instance role/profile, associates it with the existing EC2,
and creates a GitHub deployment role trusted only by this repository's `main`.
The deployment role can send shell commands only to the specified instance.
That is root command access on this instance: protect `main` and only merge
trusted code. Do not run production deployments for pull requests.

Add the printed values under repository **Settings → Secrets and variables
→ Actions → Variables**: `AWS_REGION`, `EC2_INSTANCE_ID`, and `AWS_DEPLOY_ROLE_ARN`.
Existing repositories without `AWS_REGION` default to `ap-southeast-1`.

On EC2, check the SSM agent:

```bash
sudo snap list amazon-ssm-agent
sudo snap start amazon-ssm-agent
```

If it is not installed, install the AWS-supported snap and start it:

```bash
sudo snap install amazon-ssm-agent --classic
sudo snap start amazon-ssm-agent
```

Verify from your Mac (allow a few minutes for registration):

```bash
aws ssm describe-instance-information \
  --region "$AWS_REGION" \
  --filters "Key=InstanceIds,Values=$EC2_INSTANCE_ID" \
  --query 'InstanceInformationList[].{ID:InstanceId,Status:PingStatus}' \
  --output table --no-cli-pager
```

It must show `Online`. SSM requires outbound HTTPS connectivity. The instance
does not need a new inbound rule.

### Pull deployments from EC2

Set `EC2_DEPLOY_MODE=pull` in GitHub Actions Variables to skip the OIDC deploy
job. Once the server is configured, install the pull service from the EC2 checkout:

```bash
sudo install -m 0755 infra/ec2/clean-images.py /usr/local/sbin/pasarpixel-clean-images
sudo install -m 0755 infra/ec2/pull-deploy.sh /usr/local/sbin/pasarpixel-pull-deploy
sudo install -m 0644 infra/ec2/pasarpixel-deploy.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now pasarpixel-deploy.timer
sudo systemctl start pasarpixel-deploy.service
```

Every five minutes EC2 checks GitHub for a successful build of the current
`main` commit, then pulls and verifies that release. Check deployments with
`sudo journalctl -u pasarpixel-deploy.service`.

### Automatic cleanup for pull deployments

The pull timer checks once per UTC day and after each successful release.
It keeps the current successful release recorded in
`/var/lib/pasarpixel-deploy/deployed-sha`. Rolling back to an older release
may require pulling its images from GHCR again.
It skips images used by any container, including stopped containers, and
checks that the exact PasarPixel release tag is available from GHCR before
removing it locally. Volumes, containers and other repositories are untouched.

Preview candidates with `sudo /usr/local/sbin/pasarpixel-clean-images`.
Review results with `sudo journalctl -u pasarpixel-deploy.service`.
If the root disk has less than 5 GiB available, the timer defers new pulls
and checks again on its next run. Check `df -h /` and `docker system df` if
space stays low. This guard assumes Docker uses the root disk.

## 3. Configure the server

On EC2, after the files have been pushed:

```bash
cd ~/PasarPixel
git pull --ff-only origin main
umask 077
cp infra/docker/.env.ec2.example infra/docker/.env.ec2
cp services/auth-service/.env.example services/auth-service/.env
cp services/main-api/.env.example services/main-api/.env
cp services/notification-service/.env.example services/notification-service/.env
cp services/blockchain-service/.env.example services/blockchain-service/.env
```

Only copy examples on the FIRST setup; preserve filled `.env` files later.

Edit `infra/docker/.env.ec2`: set `ACME_EMAIL` and generate different database
and broker passwords with `openssl rand -hex 32`. Use hex passwords to avoid
URL escaping problems. `IMAGE_TAG` is overridden by the deployment script with
the exact commit SHA. Keep `SITE_ADDRESS=pasarpixel-demo.duckdns.org`.

Fill service `.env` files with your external credentials. Required application
settings include:

- **auth-service:** `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
- **main-api:** the same `JWT_SECRET`, `DOWNLOAD_TOKEN_SECRET`,
  `AWS_REGION`, `S3_BUCKET_NAME`, `S3_PRESIGNED_URL_EXPIRES_IN`,
  `DOWNLOAD_TOKEN_EXPIRES_IN`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.
  Grant the EC2 instance role `s3:GetObject`, `s3:PutObject`, and
  `s3:DeleteObject` on objects in the PasarPixel bucket only. Require IMDSv2
  with a response hop limit of 2 so that the API container can use the role.
  The AWS SDK also supports environment credentials for local development.
- **notification-service:** `RESEND_API_KEY`.
- **blockchain-service:** requires its server `.env` with explicit `MINT_ENABLED` and `PURCHASE_ENABLED` flags. Set both to `true` for the complete Devnet demo. Configure the same random `INTERNAL_SERVICE_TOKEN` (at least 32 characters) in auth-service, main-api and blockchain-service when purchases are enabled. Securely copy the existing dedicated Devnet sponsor key to `services/blockchain-service/.secrets/devnet-sponsor.json`; do not generate a replacement for the existing purchase program. Compose mounts only this file read-only at `/run/secrets/devnet-sponsor.json` and sets `PLATFORM_WALLET_FILE` to that container path. Deployment/program/buffer/test-owner keys do not belong on the application server. Compose also supplies the isolated schema, internal URLs and public HTTPS metadata URL. The Devnet RPC endpoint is configurable and checked against the full genesis hash.

Prepare the server key directory before copying the sponsor file, then restrict
permissions after the copy:

```bash
install -d -m 700 services/blockchain-service/.secrets
# Securely copy the existing devnet-sponsor.json from your Mac into this directory.
chmod 700 services/blockchain-service/.secrets
chmod 600 services/blockchain-service/.secrets/devnet-sponsor.json
chmod 600 services/{auth-service,main-api,notification-service,blockchain-service}/.env
```

For an existing server, prepare its secrets and service environment settings
**before pushing to main**. CI/CD does not upload local `.env` or private key
files. The deploy script checks the resolved Compose settings, key format and
permissions, and matching purchase-service tokens before pulling images or
replacing services. It prints the enabled/disabled flags without printing secrets.
Explicit `false` flags are supported for staged setup; the sponsor file is still
required by the single-file mount. A missing key fails instead of creating a
directory in its place. This preflight does not sign or send any transaction.

Compose supplies the database/broker URLs, frontend URLs and internal service
URLs. Each service uses its own PostgreSQL schema and migration history in the
same database. This is a new deployment; existing local data is not imported.

Google OAuth uses:

```text
JavaScript origin: https://pasarpixel-demo.duckdns.org
Redirect URI: https://pasarpixel-demo.duckdns.org/api/auth/google/callback
```

For an OAuth app in Testing, add your testers in Google's consent screen.
Google's separate production verification/domain ownership requirements may
require a domain you own; this setup does not bypass those requirements.

Stripe webhook endpoint:

```text
https://pasarpixel-demo.duckdns.org/api/checkout/webhook
```

Subscribe to the events handled by the checkout controller. Use the signing
secret for this endpoint, not a local Stripe CLI signing secret. Keep Stripe in
test mode for the demo. Add the HTTPS origin to S3 CORS if uploads use presigned
URLs. Resend sender-domain requirements are independent of website HTTPS.

## 4. Deploy and check

Run the workflow after SSM is online, variables are set, package visibility is
public and server configuration is filled. The script pulls images first,
waits for container health and checks the public homepage. It also runs
`bash infra/ec2/check-api.sh "https://${SITE_ADDRESS}/api"` to verify that Auth
rejects an unknown refresh token with HTTP 401 and the public asset catalog
returns HTTP 200. Both checks exercise database reads. Caddy obtains and
persists certificates automatically. Inbound TCP 80 and 443 must be open, and
DuckDNS must point to the current EC2 public IP.

For manual initial deployment, after the image build succeeds:

```bash
cd ~/PasarPixel
sudo bash infra/ec2/deploy.sh "$(git rev-parse HEAD)"
```

Check page refresh, registration/password login, Google login, upload/download,
notifications and Stripe test checkout. Health endpoints check HTTP service
readiness, not successful delivery of emails or queue consumers.

To create a new admin on first startup, set both `ADMIN_EMAIL` and
`ADMIN_PASSWORD` in the EC2 copy of `services/auth-service/.env` before deploying.
Use an address you control and a unique password (generate one with
`openssl rand -hex 24`). Never reuse demo credentials on a public site.
With either value blank, only roles are seeded. Existing users keep their
passwords and roles. After testing login at `/admin/users`, remove both values
and recreate the auth container on the next deployment. This keeps the account.

Blockchain-service is included through
Kong's `/blockchain` route (`/api/blockchain` on the public website). Its health
check verifies database connectivity. Settings supports Phantom wallet binding;
Seller Master minting can be enabled after configuring/funding the Devnet sponsor;
buyer License NFTs and SOL purchases are implemented behind `PURCHASE_ENABLED`, and the program / SDK purchase are verified on Devnet. Buyer Phantom UI payment remains a manual check. Keep it false in a fresh server configuration until completing the [blockchain setup steps](blockchain-setup.md). Configure the same private `INTERNAL_SERVICE_TOKEN` in auth-service, main-api and blockchain-service; never put it in client env. For the existing program ID, securely migrate the same sponsor authority key; a newly generated sponsor cannot use its existing Config PDA. A fresh testing database is supported. Preserving existing marketplace purchases additionally requires their database records and snapshots; this is separate from configuring the sponsor key. Keep key files outside git and container images, then enable purchases. The sponsor must be the deployment upgrade authority for first initialization, and the treasury setting becomes fixed in its Config PDA.

## Maintenance and limits

- SSH stays restricted to **My IP**. Only Caddy publishes host ports.
- Use a fixed Elastic IP or update DuckDNS and SSH targets after EC2 stop/start.
- Back up PostgreSQL and verify restore before important data is stored.
- Deployments can briefly interrupt service and run database migrations. There
  is no automatic database rollback. Take a backup before destructive changes.
- Named volumes persist through updates. Never use `down -v` to update.
- Automatic cleanup applies only to pull deployments. For direct SSM deployments,
  review `df -h /` and `docker system df` before pulling new images.
- SSM/GitHub configuration is prepared locally; it is not applied by editing
  these files. The user must run setup and provide server-only credentials.

References: [GitHub OIDC on AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws),
[SSM Run Command](https://docs.aws.amazon.com/systems-manager/latest/userguide/walkthrough-cli.html).
