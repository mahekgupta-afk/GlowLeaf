import { adminFromRequest } from "@/lib/auth/admin";
import { encrypt, safeEqual, verify } from "@/lib/crypto";
import { emailFromIdToken, exchangeCode, SCOPES } from "@/lib/gmail/oauth";
import { saveConnection } from "@/lib/repo/gmailConnection";

export const dynamic = "force-dynamic";

const back = (req: Request, q: string, clear = true) => {
  const h = new Headers({ location: new URL(`/admin?${q}`, req.url).toString() });
  if (clear) h.append("set-cookie", "gl-oauth=; HttpOnly; Path=/api/oauth/google; Max-Age=0; SameSite=Lax; Secure");
  return new Response(null, { status: 302, headers: h });
};

export async function GET(req: Request) {
  if (!(await adminFromRequest(req))) return new Response("Admin sign-in required", { status: 401 });
  const url = new URL(req.url);
  if (url.searchParams.get("error")) return back(req, "oauth_error=denied");
  const cookie = req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith("gl-oauth="))?.slice(9);
  const saved = verify<{ state: string; verifier: string; exp: number }>(cookie);
  const state = url.searchParams.get("state") ?? "", code = url.searchParams.get("code");
  if (!saved || saved.exp < Date.now() || !code || !safeEqual(saved.state, state)) return back(req, "oauth_error=bad_state");
  try {
    const t = await exchangeCode(code, saved.verifier);
    if (!t.refresh_token) return back(req, "oauth_error=no_refresh_token");
    const granted = t.scope.split(" ");
    const missing = SCOPES.filter((s) => s.startsWith("https://") && !granted.includes(s));
    if (missing.length) return back(req, "oauth_error=missing_scopes");
    if (!t.id_token) return back(req, "oauth_error=no_identity");
    await saveConnection(emailFromIdToken(t.id_token), encrypt(t.refresh_token), granted);
    return back(req, "connected=1");
  } catch {
    return back(req, "oauth_error=exchange_failed"); // details deliberately not echoed to the URL or logs
  }
}
