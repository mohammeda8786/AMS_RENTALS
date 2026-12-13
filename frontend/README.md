# VandiRent Frontend

Run this React/Vite application from this directory:

```powershell
npm install
npm run dev
```

The development server forwards `/api` to `http://localhost:5000` by default.

For a deployed frontend, set `VITE_API_URL` to the full backend API base:

```text
VITE_API_URL=https://api.example.com/api/v1
```

For a local backend on another port, set `VITE_BACKEND_URL` in `frontend/.env`.

Authentication uses WhatsApp OTP through the backend. No WhatsApp token or OTP secret belongs in this frontend environment.
