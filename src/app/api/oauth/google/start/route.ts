import { adminFromRequest } from "@/lib/auth/admin";
import { randomToken, sign } from "@/lib/crypto";
import { buildAuthUrl } from "@/lib/gmail/oauth";

export const dynamic = "force-dynamic";
const OAUTH_COOKIE = "gl-oauth";

export async function GET(req: Request) {
  if (!(await adminFromRequest(req))) return new Response("Admin sign-in required", { status: 401 });
  const state = randomToken(), verifier = randomToken(48);
  const res = Response.redirect(buildAuthUrl(state, verifier), 302);
  const headers = new Headers(res.headers);
  headers.append("set-cookie", `${OAUTH_COOKIE}=${sign({ state, verifier, exp: Date.now() + 10 * 60_000 })}; HttpOnly; Path=/api/oauth/google; Max-Age=600; SameSite=Lax; Secure`);
  return new Response(null, { status: 302, headers });
}
