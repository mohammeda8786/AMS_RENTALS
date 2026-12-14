# VandiRent

VandiRent is split into independent applications:

- `frontend/`: React 19, Vite, Tailwind CSS, React Three Fiber and TanStack Query.
- `backend/`: Express 5, MongoDB/Mongoose, JWT authentication and role-based APIs.

Rental accounts and payment history are stored in MongoDB. Cart catalogue entries remain in the current browser.

## Local setup

Requirements: Node.js 22.12 or newer and a reachable MongoDB instance.

1. Install dependencies:

   ```powershell
   npm --prefix frontend install
   npm --prefix backend install
   ```

2. For local development, create `backend\.env` without overwriting existing secrets. Set `NODE_ENV=development`, `AUTH_ENABLED=true`, `DEMO_MODE=false`, `MONGO_URI=mongodb://127.0.0.1:27017/vandiren_demo`, and `CLIENT_URL=http://localhost:5173`. The committed `backend\.env.example` is a production deployment template; do not copy its Atlas placeholders unchanged. Authenticated mode requires a random `JWT_SECRET` of at least 32 characters; keep it private and do not commit it.
   Generate one with:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
   ```
   Set `AADHAAR_ENCRYPTION_KEY` to a base64-encoded 32-byte random key. Generate one in PowerShell:

   ```powershell
   $bytes = New-Object byte[] 32
   $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
   $rng.GetBytes($bytes)
   [Convert]::ToBase64String($bytes)
   ```

   Keep this key outside the database and back it up securely; without it, stored Aadhaar numbers cannot be decrypted.
3. Before using authentication against an existing database, run the preflighted email-index migration:

   ```powershell
   npm --prefix backend run auth:migrate-email
   ```

   Back up the database first. This command preserves user IDs, roles, business links, and application records.
4. Start the API and frontend in separate terminals:

   ```powershell
   npm --prefix backend run dev
   npm --prefix frontend run dev
   ```

   For local frontend development, leave `VITE_API_URL` unset so Vite proxies `/api` to `http://127.0.0.1:5000`. The Vercel frontend routes production `/api/v1` requests through a same-origin rewrite to the backend; set `CLIENT_URL` on the API to the exact public frontend origin.

## Local authenticated owner workspace

The local development configuration uses authenticated access:

- `NODE_ENV=development`, `AUTH_ENABLED=true`, and `DEMO_MODE=false`.
- The existing local workspace database is `mongodb://127.0.0.1:27017/vandiren_demo`; its business and rental records are preserved.
- Open `http://localhost:5173/`. Unauthenticated users are sent to the login page; the owner can access all owner pages and the User & Accounts menu.
- The frontend must use `VITE_DEMO_MODE=false`. Production rejects demo mode or disabled authentication.
- Cart models are limited to **Normal** and **Normal with glass**. Legacy cart categories display as **Normal with glass** and normalize to the new value when edited.

For a fresh local database, seed its first owner with `auth:seed-owner` using `AUTH_SEED_EMAIL`, `AUTH_SEED_PASSWORD`, and optionally `AUTH_SEED_NAME` in the current shell. For the existing local demo database, the one-time `auth:claim-demo-owner` command upgrades only the reserved demo owner, retains its MongoDB user/business IDs and existing records, and stores the password as an Argon2id hash. It is allowed only in local demo mode and refuses to modify a non-demo owner.

## Production deployment with MongoDB Atlas

The root `backend/.env.example` and `frontend/.env.example` are templates for a split frontend/API deployment. Configure these values in the hosting providers' environment-variable settings; do not commit real `.env` files.

1. Create a MongoDB Atlas database user with only the permissions needed for the VandiRent database. Add the backend host's outbound IP to the Atlas Network Access list. Avoid `0.0.0.0/0` unless the host requires it and you understand that it permits connections from any IP.
2. Set `MONGO_URI` on the backend to the Atlas `mongodb+srv://` connection string. Replace the sample cluster, database, and user values; URL-encode special characters in the database password. Keep this URI only on the backend.
3. Configure the backend environment:

   ```text
   NODE_ENV=production
   AUTH_ENABLED=true
   DEMO_MODE=false
   CLIENT_URL=https://app.example.com
   MONGO_URI=mongodb+srv://...
   JWT_SECRET=<random secret of at least 32 characters>
   AADHAAR_ENCRYPTION_KEY=<base64-encoded random 32-byte key>
   ```

   Use the actual frontend origin for `CLIENT_URL`, without a path or trailing slash. Generate new production-only JWT and Aadhaar encryption keys; keep the Aadhaar key backed up securely because it is required to decrypt stored Aadhaar values. The API requires HTTPS in production.
4. Configure the frontend build environment:

   ```text
   VITE_DEMO_MODE=false
   ```

   Production API requests use the frontend's same-origin `/api/v1` URL. The Vercel rewrite in `frontend/vercel.json` proxies them to the backend; do not set a cross-site production `VITE_API_URL`.
5. Deploy the backend as a Node.js service and the frontend as a static Vite build. The backend host must provide outbound access to Atlas and pass its listening `PORT` to the process. After deployment, check the frontend's `/api/v1/health`, then sign in through the frontend and verify that authenticated requests work.

### Deploying the backend on Vercel

Set the Vercel project root directory to `backend`. Vercel detects the default-exported Express app in `src/app.js` (and `src/server.js` also exports the app without starting a listener in the Vercel runtime). The function connects to MongoDB on demand and reuses the connection across warm invocations. Vercel documents that it overwrites `X-Forwarded-For` with the public client IP; the app trusts exactly one proxy hop for IP-based rate limiting and ignores the unsupported `Forwarded` header. Requests where that trusted client IP is unavailable fail closed. Local development keeps proxy trust disabled.

For separate Vercel frontend and backend projects, set `CLIENT_URL` in the backend project's Environment Variables to the frontend's exact HTTPS origin (for this deployment, `https://ams-rentals-iugl-fawn.vercel.app`, with no path or trailing slash). The frontend project's `vercel.json` proxies `/api/v1/*` to `https://ams-rentals.vercel.app/api/v1/*`, so do not set a production `VITE_API_URL`. Keep `VITE_DEMO_MODE=false` for production and redeploy the frontend after changing routing. The backend rejects missing or invalid production `CLIENT_URL` values instead of silently allowing only localhost. An initial unauthenticated `/auth/me` request can return 401 and is treated as signed out; successful login/registration must set the session cookies for subsequent requests.

If an existing production owner has no business association, run the repair command with that owner's email while connected to the verified production database:

```powershell
npm run auth:repair-owner-business -- owner@example.com
```

It links a `Business` only when its `owner` field matches that account. If no such business exists, it makes no changes. After confirming the intended business name, initialize and link it explicitly:

```powershell
npm run auth:repair-owner-business -- owner@example.com --create "AMS Rentals"
```

The command runs only with `NODE_ENV=production`, increments the owner's session version when repairing the link, and does not migrate or delete existing records.

## Rental accounts and Aadhaar

New rental accounts require the renter's 12-digit Aadhaar number. The backend encrypts it with AES-256-GCM before storing it in MongoDB. The Main Accounts table masks the number by default and lets the owner reveal it; other rental-account API responses omit it. The renter's address is stored separately as entered.

Use real Aadhaar data only with appropriate access controls, HTTPS, and a securely protected encryption key. The key is not stored in MongoDB; losing it makes the encrypted Aadhaar values unrecoverable.

## Accounts

- Public registration creates a customer login only. It does not create rental or business records; an owner can link the email account to a customer record after verifying the person.
- Owner and collector roles are never selected in the public registration form. Owners invite collectors or customer portal users with a one-time credential; users create their own email/password using `/register`.
- The owner-only **User & Accounts** page lists business accounts, creates collector activation credentials, and can disable or re-enable collector/customer accounts. Disabling an account revokes its existing sessions. Owner roles cannot be assigned or changed through the UI.
- Owners can use every management page. Collectors can access Rent Collector and submit collections for rentals in their business; they cannot manage rentals, accounts, catalogue entries, or owner settings. Aadhaar is not returned to collector sessions. Customer accounts cannot access the owner workspace.
- Role checks are enforced by the API, not just by hidden frontend links.
- Customer records do not require email addresses or login accounts.
- Initial owner setup requires a protected local command and a single-use token:

  ```powershell
  npm --prefix backend run auth:setup-owner
  ```

  Open `/register` and choose **Initial owner setup** to use the token.
- For a fresh local development database, an administrator can seed the first owner with `auth:seed-owner`. Set `AUTH_SEED_EMAIL` and `AUTH_SEED_PASSWORD` only in the current shell; the command refuses to run in production, refuses if an owner already exists, and never prints or stores the plaintext password.
- Existing accounts keep their MongoDB IDs, roles, and business/customer relationships. A trusted administrator issues migration credentials for accounts that need email/password access:

  ```powershell
  npm --prefix backend run auth:activate-user -- <mongo-user-id>
  ```

- Owners verify customer/collector identity in person before issuing a reset credential. Owners can use an administrative recovery command:

  ```powershell
  npm --prefix backend run auth:recover-owner -- owner@example.com
  ```

The API is versioned under `/api/v1`; `/api/v1/health` reports API and MongoDB connectivity.

## Authentication

Passwords are validated with Zod and hashed using Argon2id. Login uses normalized email addresses, generic errors, per-email and per-IP rate limits, and persistent account lockouts. JWT sessions are held in HttpOnly cookies; production cookies are Secure and state-changing requests use CSRF protection. Password changes and resets revoke existing sessions.

There is no email delivery or external authentication provider. Activation and recovery credentials must be handed to the verified account holder in person or through a protected local administration process. Hosting, database, domain, and other infrastructure may still have costs.

See [backend/AUTHENTICATION.md](./backend/AUTHENTICATION.md) for setup, credential flows, existing-account migration, recovery, security, and tests.
