import { after } from "next/server";
import { allow } from "@/lib/rateLimit";
import { parseRoster } from "@/lib/excel/parseRoster";
import { validateRoster } from "@/lib/validation/validateRoster";
import { engine, store } from "@/lib/engine/runtime";
import { gmailMailer } from "@/lib/engine/gmailMailer";
import { REJECTION_SUBJECT, rejectionBody } from "@/lib/mail/templates";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BYTES = 2 * 1024 * 1024;
const fail = (status: number, code: string, message: string, extra: object = {}) => Response.json({ ok: false, errors: [{ sheet: "Workbook", row: null, field: null, code, message }], ...extra }, { status });

/** POST multipart `file` (.xlsx). Validates everything first; on any error nothing is sent to creators. Add ?dry_run=1 to validate only. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (!allow(`upload:${ip}`, 10, 10 * 60_000)) return fail(429, "RATE_LIMITED", "Too many uploads. Please wait a few minutes and try again.");

  let file: File | null = null;
  try { const f = (await req.formData()).get("file"); file = f instanceof File ? f : null; } catch { /* not multipart */ }
  if (!file) return fail(400, "NO_FILE", "Send the roster as multipart form data in a field named 'file'.");
  if (file.size === 0) return fail(422, "EMPTY_FILE", "The uploaded file is empty.");
  if (file.size > MAX_BYTES) return fail(413, "FILE_TOO_LARGE", "The file is larger than 2 MB.");

  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.subarray(0, 2).toString("latin1") !== "PK") return fail(422, "NOT_XLSX", "That is not an Excel (.xlsx) file.");

  let raw;
  try { raw = await parseRoster(buf); } catch { return fail(422, "NOT_XLSX", "The file could not be read as an Excel workbook. It may be corrupt."); }

  const result = validateRoster(raw);
  if (!result.ok) {
    // D8: tell the manager if a valid manager email is in the file. Capped, and deduped per recipient so the endpoint cannot be used to spam.
    after(async () => {
      try {
        if (!(await gmailMailer.connected())) return;
        const s = store(), bucket = Math.floor(Date.now() / (10 * 60_000));
        for (const to of result.managerEmails.slice(0, 3)) {
          if (!(await s.claim(`reject:${to}:${bucket}`))) continue;
          try { await gmailMailer.send({ to, subject: REJECTION_SUBJECT, text: rejectionBody(result.errors) }); } catch { await s.release(`reject:${to}:${bucket}`); }
        }
      } catch { /* best effort */ }
    });
    return Response.json({ ok: false, errors: result.errors }, { status: 422 });
  }

  // ?dry_run=1 validates the file and reports what would happen, without creating a run or sending anything.
  if (new URL(req.url).searchParams.get("dry_run") === "1")
    return Response.json({ ok: true, dry_run: true, invitations: result.invitations.length, warnings: result.warnings,
      managers: [...new Set(result.invitations.map((i) => i.managerEmail))].length });

  if (!(await gmailMailer.connected())) return fail(503, "GMAIL_NOT_CONNECTED", "The sending mailbox is not connected, so nothing was started. An admin needs to connect Gmail.");

  const run = await store().insertRun(file.name.slice(0, 200), result.invitations.map((i) => ({
    invite_id: i.inviteId, creator_id: i.creatorId, creator_name: i.creatorName, creator_email: i.creatorEmail, campaign: i.campaign,
    product: i.product, deliverables: i.deliverables, posting_deadline: i.postingDeadline || null, manager_email: i.managerEmail,
    standard_fee: i.standardFee, max_fee: i.maxFee })));
  after(async () => { try { await engine().tick(); } catch { /* the next scheduled tick picks it up */ } });
  return Response.json({ ok: true, run_id: run.id, invitations: result.invitations.length, warnings: result.warnings }, { status: 201 });
}

