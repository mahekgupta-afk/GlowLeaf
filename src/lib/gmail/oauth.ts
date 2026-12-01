import { pkceChallenge } from "../crypto";

export const SCOPES = [
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.modify",
  "openid", "email",
];

const env = (n: string) => {
  const v = process.env[n];
  if (!v) throw new Error(`Missing env var ${n}`);
  return v;
};

export function buildAuthUrl(state: string, verifier: string): string {
  const q = new URLSearchParams({
    client_id: env("GOOGLE_CLIENT_ID"), redirect_uri: env("GOOGLE_REDIRECT_URI"), response_type: "code",
    scope: SCOPES.join(" "), access_type: "offline", prompt: "consent", include_granted_scopes: "true",
    state, code_challenge: pkceChallenge(verifier), code_challenge_method: "S256",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export interface TokenResponse { access_token: string; refresh_token?: string; expires_in: number; scope: string; id_token?: string }

async function tokenCall(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), ...body }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new OAuthError(json.error ?? `http_${res.status}`, json.error_description);
  return json as TokenResponse;
}

export class OAuthError extends Error {
  constructor(public code: string, desc?: string) { super(`${code}${desc ? `: ${desc}` : ""}`); }
}

export const exchangeCode = (code: string, verifier: string) =>
  tokenCall({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: env("GOOGLE_REDIRECT_URI") });

export const refreshAccessToken = (refreshToken: string) =>
  tokenCall({ grant_type: "refresh_token", refresh_token: refreshToken });

/** The id_token comes straight from Google over TLS in the code exchange, so reading its claims is safe here. */
export function emailFromIdToken(idToken: string): string {
  const claims = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString());
  if (!claims.email || claims.email_verified === false) throw new Error("Google did not return a verified email");
  return String(claims.email).toLowerCase();
}
