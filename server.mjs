import "dotenv/config";
import connectSqlite3 from "connect-sqlite3";
import express from "express";
import session from "express-session";
import { OAuth2Client } from "google-auth-library";
import { randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildProviderMessages } from "./src/aiPrompt.js";
import { containsCredentialLikeText } from "./src/attachmentSafety.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SESSION_DURATION_MS = 60 * 24 * 60 * 60 * 1000;
const OAUTH_STATE_DURATION_MS = 10 * 60 * 1000;

export function isSessionValid(sessionData, now = Date.now()) {
  return Boolean(
    sessionData?.user?.sub &&
    Number.isFinite(sessionData.expiresAt) &&
    sessionData.expiresAt > now,
  );
}

export function validateGooglePayload(payload, clientId, now = Date.now()) {
  const validIssuer = payload?.iss === "accounts.google.com" ||
    payload?.iss === "https://accounts.google.com";
  const audience = Array.isArray(payload?.aud) ? payload.aud : [payload?.aud];
  return Boolean(
    validIssuer &&
    audience.includes(clientId) &&
    Number.isFinite(Number(payload.exp)) &&
    Number(payload.exp) * 1000 > now &&
    payload.email_verified === true &&
    typeof payload.sub === "string" &&
    payload.sub.length > 0 &&
    typeof payload.email === "string",
  );
}

function equalSecret(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function getPublicOrigin(request, configuredOrigin) {
  if (configuredOrigin) return new URL(configuredOrigin).origin;
  return `${request.protocol}://${request.get("host")}`;
}

function sendLoginError(response, message) {
  response.redirect(`/?authError=${encodeURIComponent(message)}`);
}

function isAllowedAiEndpoint(value) {
  try {
    const url = new URL(value);
    if (url.username || url.password) return false;
    return url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
  } catch {
    return false;
  }
}

function isValidAttachment(attachment) {
  if (!attachment || typeof attachment !== "object") return attachment == null;
  if (typeof attachment.name !== "string" || attachment.name.length > 200) return false;
  if (attachment.kind === "text") {
    return typeof attachment.text === "string" && attachment.text.length <= 32_000;
  }
  if (attachment.kind === "image") {
    return typeof attachment.dataUrl === "string" &&
      attachment.dataUrl.length <= 2_900_000 &&
      /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(attachment.dataUrl);
  }
  return false;
}

function destroySession(request) {
  return new Promise((resolve, reject) => {
    if (!request.session) return resolve();
    request.session.destroy((error) => error ? reject(error) : resolve());
  });
}

function saveSession(request) {
  return new Promise((resolve, reject) => {
    request.session.save((error) => error ? reject(error) : resolve());
  });
}

export function createApp(options = {}) {
  const app = express();
  const production = options.production ?? process.env.NODE_ENV === "production";
  const sessionSecret = options.sessionSecret || process.env.SESSION_SECRET;
  const appOrigin = options.appOrigin || process.env.APP_ORIGIN;
  const googleClientId = options.googleClientId || process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = options.googleClientSecret || process.env.GOOGLE_CLIENT_SECRET;
  const googleRedirectUri = options.googleRedirectUri || process.env.GOOGLE_REDIRECT_URI;
  const aiApiKey = options.aiApiKey ?? process.env.AI_API_KEY;
  const aiApiUrl = options.aiApiUrl ?? process.env.AI_API_URL;
  const aiModel = options.aiModel ?? process.env.AI_MODEL ?? "gpt-4o-mini";
  const aiProvider = options.aiProvider ?? process.env.AI_PROVIDER ?? "openai";
  const providerFetch = options.providerFetch || fetch;
  const sessionDbPath = options.sessionDbPath ||
    process.env.SESSION_DB_PATH ||
    path.join(__dirname, "data", "sessions.sqlite");

  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET must be set to a random value of at least 32 characters.");
  }
  if (!appOrigin) {
    throw new Error("APP_ORIGIN must be set to the canonical website origin.");
  }
  if (production && new URL(appOrigin).protocol !== "https:") {
    throw new Error("APP_ORIGIN must use HTTPS in production.");
  }

  fs.mkdirSync(path.dirname(sessionDbPath), { recursive: true });
  if (production) app.set("trust proxy", 1);
  app.disable("x-powered-by");
  const parseStandardJson = express.json({ limit: "256kb" });
  app.use((_request, response, next) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    response.setHeader("Permissions-Policy", "camera=(), microphone=(self)");
    if (production) response.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    next();
  });
  app.use((request, response, next) => {
    if (request.method === "POST" && request.path === "/api/chat") return next();
    return parseStandardJson(request, response, next);
  });

  const SQLiteStore = connectSqlite3(session);
  const sessionStore = new SQLiteStore({
    db: path.basename(sessionDbPath),
    dir: path.dirname(sessionDbPath),
    createDirIfNotExists: true,
    ttl: Math.ceil(SESSION_DURATION_MS / 1000),
    cleanupInterval: 15 * 60,
  });
  let sessionStoreClosed = false;
  app.locals.closeSessionStore = () => new Promise((resolve, reject) => {
    if (sessionStoreClosed) return resolve();
    sessionStoreClosed = true;
    sessionStore.db.close((error) => error ? reject(error) : resolve());
  });
  const cookieName = production ? "__Host-personal-bot.sid" : "personal-bot.sid";
  const cookieOptions = {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    path: "/",
  };
  app.use(session({
    name: cookieName,
    secret: sessionSecret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: false,
    cookie: cookieOptions,
  }));

  const oauthClient = options.oauthClient || (
    googleClientId && googleClientSecret && googleRedirectUri
      ? new OAuth2Client(googleClientId, googleClientSecret, googleRedirectUri)
      : null
  );
  const googleConfigured = Boolean(googleClientId && googleClientSecret && googleRedirectUri && oauthClient);

  function requireTrustedOrigin(request, response, next) {
    const origin = request.get("origin");
    let expectedOrigin;
    try {
      expectedOrigin = getPublicOrigin(request, appOrigin);
    } catch {
      return response.status(500).json({ error: "Application origin is misconfigured." });
    }
    if (!origin || origin !== expectedOrigin) {
      return response.status(403).json({ error: "Request origin was rejected." });
    }
    if (!equalSecret(request.get("x-csrf-token"), request.session?.csrfToken)) {
      return response.status(403).json({ error: "CSRF token is missing or invalid." });
    }
    return next();
  }

  function requireAuth(request, response, next) {
    if (!isSessionValid(request.session)) {
      const hadUser = Boolean(request.session?.user);
      const respondUnauthenticated = () => {
        response.clearCookie(cookieName, cookieOptions);
        return response.status(401).json({ error: "Authentication required." });
      };
      if (hadUser) return request.session.destroy((error) => error ? next(error) : respondUnauthenticated());
      return respondUnauthenticated();
    }
    request.user = request.session.user;
    return next();
  }

  app.get("/api/auth/session", async (request, response, next) => {
    response.setHeader("Cache-Control", "private, no-store");
    try {
      if (request.session.user && !isSessionValid(request.session)) {
        await destroySession(request);
        response.clearCookie(cookieName, cookieOptions);
        return response.json({ authenticated: false, googleConfigured });
      }
      request.session.csrfToken ||= randomBytes(32).toString("base64url");
      if (request.session.user) {
        return response.json({
          authenticated: true,
          csrfToken: request.session.csrfToken,
          user: request.session.user,
          expiresAt: request.session.expiresAt,
          googleConfigured,
        });
      }
      return response.json({
        authenticated: false,
        csrfToken: request.session.csrfToken,
        googleConfigured,
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get("/api/auth/google", async (request, response, next) => {
    if (!googleConfigured) {
      return sendLoginError(response, "Google Sign-In is not configured on the server.");
    }
    try {
      const verifier = await oauthClient.generateCodeVerifierAsync();
      request.session.oauthState = randomBytes(32).toString("base64url");
      request.session.oauthNonce = randomBytes(32).toString("base64url");
      request.session.oauthStartedAt = Date.now();
      request.session.codeVerifier = verifier.codeVerifier;
      await saveSession(request);
      const authorizationUrl = oauthClient.generateAuthUrl({
        access_type: "online",
        prompt: "select_account",
        response_type: "code",
        scope: ["openid", "email", "profile"],
        state: request.session.oauthState,
        nonce: request.session.oauthNonce,
        code_challenge: verifier.codeChallenge,
        code_challenge_method: "S256",
      });
      return response.redirect(authorizationUrl);
    } catch (error) {
      return next(error);
    }
  });

  app.get("/api/auth/google/callback", async (request, response, next) => {
    if (request.query.error) {
      return sendLoginError(
        response,
        request.query.error === "access_denied" ? "Google sign-in was cancelled." : "Google sign-in failed.",
      );
    }
    const { state, code } = request.query;
    const validState = equalSecret(state, request.session?.oauthState) &&
      Number.isFinite(request.session?.oauthStartedAt) &&
      Date.now() - request.session.oauthStartedAt <= OAUTH_STATE_DURATION_MS;
    const codeVerifier = request.session?.codeVerifier;
    const expectedNonce = request.session?.oauthNonce;
    delete request.session.oauthState;
    delete request.session.oauthNonce;
    delete request.session.oauthStartedAt;
    delete request.session.codeVerifier;
    if (!googleConfigured || !validState || typeof code !== "string" || !codeVerifier || !expectedNonce) {
      return sendLoginError(response, "Google sign-in could not be verified. Please try again.");
    }

    try {
      const { tokens } = await oauthClient.getToken({ code, codeVerifier });
      if (!tokens.id_token) {
        return sendLoginError(response, "Google did not return a verified identity.");
      }
      const ticket = await oauthClient.verifyIdToken({
        idToken: tokens.id_token,
        audience: googleClientId,
      });
      const payload = ticket.getPayload();
      if (!validateGooglePayload(payload, googleClientId) || payload.nonce !== expectedNonce) {
        return sendLoginError(response, "Google account verification failed.");
      }

      await new Promise((resolve, reject) => {
        request.session.regenerate((error) => error ? reject(error) : resolve());
      });
      const expiresAt = Date.now() + SESSION_DURATION_MS;
      request.session.user = {
        sub: payload.sub,
        email: payload.email,
        name: payload.name || payload.email,
        picture: payload.picture || "",
      };
      request.session.createdAt = Date.now();
      request.session.expiresAt = expiresAt;
      request.session.csrfToken = randomBytes(32).toString("base64url");
      request.session.cookie.maxAge = SESSION_DURATION_MS;
      await saveSession(request);
      return response.redirect("/");
    } catch {
      console.error("Google OAuth callback failed.");
      return sendLoginError(response, "Google sign-in could not be completed. Please try again.");
    }
  });

  app.post("/api/auth/logout", requireTrustedOrigin, requireAuth, async (request, response, next) => {
    try {
      await destroySession(request);
      response.clearCookie(cookieName, cookieOptions);
      return response.status(200).json({ loggedOut: true });
    } catch (error) {
      return next(error);
    }
  });

  app.get("/api/health", requireAuth, (_request, response) => {
    response.json({
      configured: Boolean(aiApiKey && aiApiUrl && isAllowedAiEndpoint(aiApiUrl)),
      provider: aiProvider,
      model: aiModel,
    });
  });

  app.post("/api/chat", requireTrustedOrigin, requireAuth, express.json({ limit: "4mb" }), async (request, response) => {
    if (!aiApiKey || !aiApiUrl || !isAllowedAiEndpoint(aiApiUrl)) {
      return response.status(503).json({
        error: "The server-side AI provider is not configured with a secure endpoint.",
        fallback: true,
      });
    }

    const {
      message,
      language,
      personality,
      mood,
      history = [],
      memories = [],
      attachment,
    } = request.body || {};
    if (typeof message !== "string" || !message.trim() || message.length > 8_000) {
      return response.status(400).json({ error: "A message is required." });
    }
    if (!isValidAttachment(attachment)) {
      return response.status(400).json({ error: "The attachment is invalid or exceeds the supported size." });
    }
    if (containsCredentialLikeText(message) ||
      (attachment?.kind === "text" && containsCredentialLikeText(attachment.text))) {
      return response.status(400).json({ error: "This request appears to contain a credential. Remove or redact it before sending." });
    }

    const provider = String(aiProvider).slice(0, 40);

    try {
      const upstream = await providerFetch(aiApiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${aiApiKey}`,
        },
        body: JSON.stringify({
          model: aiModel,
          messages: buildProviderMessages({
            message,
            language,
            personality,
            mood,
            history,
            memories,
            attachment,
          }),
          temperature: 0.25,
          max_tokens: 1_400,
        }),
        signal: AbortSignal.timeout(60_000),
      });
      const body = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        return response.status(502).json({ error: `The configured ${provider} AI provider could not complete this request.` });
      }
      const text = body.choices?.[0]?.message?.content?.trim();
      if (!text) return response.status(502).json({ error: "The AI provider returned an empty response." });
      return response.json({ text, provider, model: aiModel });
    } catch (error) {
      const timedOut = error?.name === "TimeoutError";
      return response.status(timedOut ? 504 : 502).json({
        error: timedOut ? "The AI provider timed out." : "Could not reach the AI provider.",
      });
    }
  });

  app.use("/api", (_request, response) => {
    response.status(404).json({ error: "API route not found." });
  });

  app.use(express.static(path.join(__dirname, "dist")));
  app.get("/{*path}", (_request, response) => {
    response.sendFile(path.join(__dirname, "dist", "index.html"));
  });

  app.use((error, _request, response, _next) => {
    if (response.headersSent) return;
    console.error("Request failed before completing.");
    const status = error?.type === "entity.too.large" ? 413 :
      error?.type === "entity.parse.failed" ? 400 : 500;
    const message = status === 413 ? "The request exceeds the supported size." :
      status === 400 ? "The request body is not valid JSON." :
        "The server could not complete the request.";
    response.status(status).json({ error: message });
  });

  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const app = createApp();
  const port = Number(process.env.PORT || 5174);
  const host = process.env.HOST || "127.0.0.1";
  app.listen(port, host, () => {
    console.log(`PERSONAL BOT server listening on http://${host}:${port}`);
  });
}
