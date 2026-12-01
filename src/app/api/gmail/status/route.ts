import { adminFromRequest } from "@/lib/auth/admin";
import { getConnection } from "@/lib/repo/gmailConnection";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await adminFromRequest(req))) return Response.json({ error: "unauthorized" }, { status: 401 });
  const c = await getConnection();
  return Response.json(c ? { connected: c.status === "active", status: c.status, account: c.account_email, scopes: c.scopes, lastOkAt: c.last_ok_at } : { connected: false, status: "none" });
}
