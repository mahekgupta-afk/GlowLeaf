import "server-only";
import { createClient } from "@supabase/supabase-js";

export const ADMIN_COOKIE = "gl-admin-token";

export const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

/** Verifies a Supabase Auth access token and checks the allow-list. Returns the email, or null. */
export async function adminFromRequest(req: Request): Promise<string | null> {
  const cookie = req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(`${ADMIN_COOKIE}=`))?.slice(ADMIN_COOKIE.length + 1);
  const bearer = req.headers.get("authorization")?.replace(/^Bearer /, "");
  const token = bearer || (cookie ? decodeURIComponent(cookie) : "");
  if (!token) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  const { data, error } = await createClient(url, anon).auth.getUser(token);
  const email = data.user?.email?.toLowerCase();
  return !error && email && adminEmails().includes(email) ? email : null;
}
