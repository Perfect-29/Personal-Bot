# PERSONAL BOT

PERSONAL BOT is a Google-only authenticated personal assistant, backed by the existing chat UI and response engine.

## Requirements

- Node.js 20.17 or newer
- npm
- A Google Cloud OAuth Web application client for real sign-in

## Local setup

```powershell
npm install
Copy-Item .env.example .env
```

Set `SESSION_SECRET` in `.env` to a persistent random value of at least 32 characters. Generate one with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Then configure Google OAuth as described below, and run both the frontend and API:

```powershell
npm run dev:full
```

Open **http://localhost:5173**. Use `localhost` consistently; Google treats it as a different origin from `127.0.0.1`.

The Express API listens on `127.0.0.1:5174` by default, with Vite proxying `/api` requests. The SQLite session database is created at `data/sessions.sqlite`; keep this file on persistent storage.

## Google OAuth configuration

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project.
2. Configure the OAuth consent screen (Google Auth Platform) with the app name, support email, audience, and authorized domains required for your deployment. Add the `openid`, `email`, and `profile` scopes. While the app is in testing mode, add each test account.
3. Create an OAuth client ID with application type **Web application**.
4. Configure the exact origins and callback URLs:

   **Local development**

   - Authorized JavaScript origin: `http://localhost:5173`
   - Authorized redirect URI: `http://localhost:5173/api/auth/google/callback`
   - `APP_ORIGIN=http://localhost:5173`
   - `GOOGLE_REDIRECT_URI=http://localhost:5173/api/auth/google/callback`

   **Production**

   - Authorized JavaScript origin: `https://YOUR_REAL_DOMAIN`
   - Authorized redirect URI: `https://YOUR_REAL_DOMAIN/api/auth/google/callback`
   - `APP_ORIGIN=https://YOUR_REAL_DOMAIN`
   - `GOOGLE_REDIRECT_URI=https://YOUR_REAL_DOMAIN/api/auth/google/callback`

   Replace `YOUR_REAL_DOMAIN` with the actual public hostname, without a path or trailing slash for `APP_ORIGIN`. Production must use HTTPS and route the `/api` paths to this Express server.

5. Copy the OAuth client ID and client secret into the server-side `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Never put the secret in a `VITE_` variable or commit `.env`.
6. Set `NODE_ENV=production` in production and ensure `SESSION_DB_PATH` points to writable, persistent storage. Set a unique, persistent `SESSION_SECRET` there too.

Google login is intentionally unavailable until all required OAuth values are configured. This repository does not include credentials.

## Sessions and account data

- Only Google sign-in is offered. The server verifies Google's signed ID token, issuer, audience, expiry, email verification, and the OAuth nonce.
- Sessions use an HttpOnly, SameSite=Lax cookie and a server-side SQLite store. Production cookies are Secure.
- A successful login sets an absolute 60-day expiry. Page loads do not extend it. The server validates expiry on protected requests and the client returns to login when the session expires.
- Login regenerates the session ID. Logout destroys the server session and clears its cookie. CSRF token and same-origin checks protect state-changing endpoints.
- Chat history, settings, and IndexedDB memories are stored locally and separated by Google account subject. For a provider-backed response, the latest conversation context and up to five relevant memories are sent to the configured AI provider; they are not stored by this app on the server.
- AI credentials stay server-side (`AI_API_KEY`, `AI_API_URL`, `AI_MODEL`, and `AI_PROVIDER`). The endpoint must use HTTPS, except for a loopback development endpoint, and implement the OpenAI-compatible Chat Completions request/response format. Without provider configuration, only the ten predefined dialogue responses work locally; other questions receive an explicit unavailable notice instead of an unrelated canned answer.

## Study, coding, and file assistance

The configured provider receives instructions to explain concepts step-by-step, check mathematical work, help debug and write code, and respond in English, Tamil, or Tanglish. Accuracy, language coverage, image understanding, and current knowledge depend on the configured model; answers are not guaranteed and should be checked for high-stakes work.

The attachment control reads supported text/source files and PDFs with selectable text in the browser, and can send common image formats to a vision-capable model. Files are sent only when the user submits a message. Text extraction is limited to 32,000 characters and 25 PDF pages; image files are limited to 2 MB. Scanned/image-only PDFs and Office formats such as DOCX and XLSX are not currently supported. The app does not persist attachment contents, but file text or images submitted for analysis are sent to the configured provider. Common credential-like text, environment files, and private-key files are blocked locally; credential-like current prompts are also rejected by the server, and matching past turns are omitted from provider context. Do not attach secrets or private information.

## Build and tests

```powershell
npm test
npm run build
```

The authentication tests use a mock OAuth client and verify claim checks, fixed session expiry, server-side session persistence, protected request checks, cancellation, and logout. A successful real Google login still requires valid credentials and a configured consent screen.
