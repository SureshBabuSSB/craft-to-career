// Direct Google OAuth2 & Service Account token exchange (Node + Worker compatible).
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const TOKEN_BUFFER_MS = 60_000;

type CachedToken = { accessToken: string; expiresAt: number };
const tokenCache = new Map<string, CachedToken>();

function base64Url(input: Uint8Array | string): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const body = pem.replace(/-----BEGIN [^-]+-----/g, "").replace(/-----END [^-]+-----/g, "").replace(/\s+/g, "");
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function parseServiceAccount(raw: string): { client_email: string; private_key: string } {
  const trimmed = raw.trim();
  const jsonText = trimmed.startsWith("{") ? trimmed : atob(trimmed);
  const parsed = JSON.parse(jsonText) as { client_email?: string; private_key?: string };
  if (!parsed.client_email || !parsed.private_key) {
    throw new Error("Invalid GOOGLE_SERVICE_ACCOUNT_JSON: missing client_email or private_key");
  }
  return { client_email: parsed.client_email, private_key: parsed.private_key };
}

async function exchangeToken(cacheKey: string, params: Record<string, string>): Promise<string> {
  const cached = tokenCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt - TOKEN_BUFFER_MS) return cached.accessToken;

  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params).toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Google OAuth token exchange failed [${res.status}]: ${text.slice(0, 300)}`);
  const data = JSON.parse(text) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new Error("Google OAuth returned no access_token");

  const ttlMs = Math.max((data.expires_in ?? 3600) * 1000, TOKEN_BUFFER_MS);
  tokenCache.set(cacheKey, { accessToken: data.access_token, expiresAt: Date.now() + ttlMs });
  return data.access_token;
}

async function serviceAccountToken(rawJson: string, scope: string): Promise<string> {
  const sa = parseServiceAccount(rawJson);
  const cacheKey = `sa:${sa.client_email}:${scope}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt - TOKEN_BUFFER_MS) return cached.accessToken;

  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64Url(JSON.stringify({ iss: sa.client_email, scope, aud: TOKEN_ENDPOINT, iat: now, exp: now + 3600 }));
  const unsigned = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(sa.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const assertion = `${unsigned}.${base64Url(new Uint8Array(signature))}`;

  return exchangeToken(cacheKey, {
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion,
  });
}

async function refreshAccessToken(refreshToken: string, scopeKey: string): Promise<string> {
  const clientId = process.env["GOOGLE_CLIENT_ID"];
  const clientSecret = process.env["GOOGLE_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    throw new Error("Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET");
  }
  return exchangeToken(`oauth:${scopeKey}:${clientId}:${refreshToken.slice(-8)}`, {
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
}

/** Returns a Google OAuth2 bearer token for Gmail API calls. */
export async function getGmailAccessToken(): Promise<string> {
  const refreshToken = process.env["GOOGLE_GMAIL_REFRESH_TOKEN"] || process.env["GOOGLE_REFRESH_TOKEN"];
  if (!refreshToken) throw new Error("Email connection is not configured");
  return refreshAccessToken(refreshToken, "gmail");
}

/** Returns a Google OAuth2 bearer token for Google Sheets API calls. */
export async function getSheetsAccessToken(): Promise<string> {
  const saJson = process.env["GOOGLE_SERVICE_ACCOUNT_JSON"];
  if (saJson) {
    return serviceAccountToken(saJson, "https://www.googleapis.com/auth/spreadsheets");
  }
  const refreshToken = process.env["GOOGLE_SHEETS_REFRESH_TOKEN"] || process.env["GOOGLE_REFRESH_TOKEN"];
  if (!refreshToken) throw new Error("Google Sheets connection is not configured");
  return refreshAccessToken(refreshToken, "sheets");
}

/** Clears cached OAuth tokens (for unit tests). */
export function clearGoogleTokenCache() {
  tokenCache.clear();
}
