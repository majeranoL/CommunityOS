# CommunityOS

CommunityOS is a self-hosted management system for one homeowners association per installation. The HOA president and officers manage residents, dues, facilities, announcements and optional modules. Residents can join their HOA, review assessments and payments, and submit requests.

There are no platform subscriptions, trials, plan limits or platform administrators. HOA dues, utility billing, receipts, household credit and payment processing remain separate. Hosting, email and payment providers may charge their own fees.

## Run locally

Use Node.js 22, npm and PostgreSQL 16. Install dependencies separately in the backend and frontend directories. The backend uses NestJS and Prisma. The frontend uses React and Vite.

1. Create a dedicated empty PostgreSQL database for this HOA. Copy `Community-os-backend/.env.example` to `Community-os-backend/.env`. Set `DATABASE_URL` and generate separate random values for `JWT_SECRET`, `REFRESH_SECRET` and `HOA_SETUP_KEY`. Run the command below once per value. Leave `SEED_DB=false`. Configure SMTP for resident verification and password resets.
2. Start the API using the backend commands below.
3. In another terminal, start the frontend using the frontend commands below.
4. Open [first-time setup](http://localhost:5173/get-started). Enter the server's setup key, HOA details and owner credentials. The first account receives the President role. Its login is the community email entered during setup.
5. Remove `HOA_SETUP_KEY` from the backend environment and restart the API. Residents use [registration](http://localhost:5173/register). They do not need the setup key.

Generate a secret

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Backend

```sh
cd Community-os-backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

Frontend

```sh
cd Community-os-frontend
npm ci
npm run dev
```

The development server proxies `/api` to port 3000. In production serve the frontend and API over HTTPS, route `/api` to the backend, set `COOKIE_SECURE=true` and configure `APP_URL` and `CORS_ORIGINS` for your own host. Keep credentials on the server.

**Never use the demo seed on a real HOA database.** It clears existing data and uploads and creates predictable demo credentials. Docker's seed option runs on every start while enabled.

## Manage access

Use **Settings → Community → Optional HOA modules** to manage available modules. Only accounts with `settings.manage` can change them. Disabling a module keeps its records. Existing officer and resident permissions still apply.

## Upgrade an existing installation

Back up the database and uploads. Check the number of HOA records before upgrading, including archived communities.

```sql
SELECT count(*) FROM "Community";
```

- **Zero** — use the setup procedure above.
- **One** — keep the existing accounts and roles. Confirm an active President account has access before deploying. An old platform-admin flag grants no privileges. Review any earlier suspension with the HOA before restoring access.
- **More than one** — the API refuses to start. Keep the previous release running until each HOA has an isolated database and uploads. There is no automatic split or deletion.

Stop old billing workers and review any outstanding platform invoices or recurring charges configured with external providers. The application no longer issues, renews or processes subscription invoices. Historical tables and migration files remain for compatibility. The upgrade does not cancel external agreements, change resident balances or reactivate suspended communities.

## Checks

From the backend directory run `npm run build` and `npm test -- --runInBand`. From the frontend directory run `npm run build` and `npm test`. Use a disposable database for end-to-end tests.

## License

CommunityOS is distributed under the [MIT License](LICENSE). Third-party packages retain their own licenses.
