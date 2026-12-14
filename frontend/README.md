# VandiRent Frontend

Run this React/Vite application from this directory:

```powershell
npm install
npm run dev
```

The development server forwards `/api` to `http://localhost:5000` by default.
Production requests use the same-origin `/api/v1` path, which `vercel.json`
rewrites to the backend without exposing backend cookies cross-site.

For local development against a different API, optionally set `VITE_API_URL`:

```text
VITE_API_URL=http://127.0.0.1:5000/api/v1
```

For a local backend on another port, set `VITE_BACKEND_URL` in `frontend/.env`.

Authentication uses WhatsApp OTP through the backend. No WhatsApp token or OTP secret belongs in this frontend environment.
