import "server-only";
import { safeEqual } from "../crypto";
import { adminFromRequest } from "./admin";

/** The tick may be called by the scheduler (Bearer CRON_SECRET) or by a signed-in admin. */
export async function adminOrCron(req: Request): Promise<boolean> {
  const secret = process.env.CRON_SECRET;
  const bearer = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (secret && bearer && safeEqual(bearer, secret)) return true;
  return (await adminFromRequest(req)) !== null;
}
