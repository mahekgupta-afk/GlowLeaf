import type { RawRoster } from "../excel/parseRoster";

export interface ValidationError { sheet: string; row: number | null; field: string | null; code: string; message: string }
export interface ValidInvitation {
  inviteId: string; creatorId: string; creatorName: string; creatorEmail: string; campaign: string; product: string;
  deliverables: string; postingDeadline: string; managerEmail: string; standardFee: number; maxFee: number;
}
export type ValidationResult =
  | { ok: true; invitations: ValidInvitation[]; warnings: string[] }
  | { ok: false; errors: ValidationError[]; managerEmails: string[] };

export const MAX_ROWS = 500;
const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;
const toFee = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(/,/g, "")) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Collects every problem at once. Any error blocks the whole run. */
export function validateRoster(raw: RawRoster, today = new Date()): ValidationResult {
  const errors: ValidationError[] = [];
  const err = (sheet: string, row: number | null, field: string | null, code: string, message: string) =>
    errors.push({ sheet, row, field, code, message });

  if (!raw.creators) err("Creators", null, null, "MISSING_SHEET", "The workbook has no 'Creators' sheet.");
  if (!raw.invitations) err("Invitations", null, null, "MISSING_SHEET", "The workbook has no 'Invitations' sheet.");
  for (const m of raw.missingColumns) err(m.sheet, 1, m.column, "MISSING_COLUMN", `${m.sheet} sheet is missing the '${m.column}' column.`);
  if (raw.creators?.length === 0) err("Creators", null, null, "EMPTY_SHEET", "The Creators sheet has no rows.");
  if (raw.invitations?.length === 0) err("Invitations", null, null, "EMPTY_SHEET", "The Invitations sheet has no rows.");
  if ((raw.creators?.length ?? 0) > MAX_ROWS || (raw.invitations?.length ?? 0) > MAX_ROWS)
    err("Workbook", null, null, "TOO_MANY_ROWS", `A sheet has more than ${MAX_ROWS} rows.`);

  const managerEmails = [...new Set((raw.invitations ?? []).map((i) => i.managerEmail).filter((e) => EMAIL.test(e)))];
  const structural = errors.length > 0;

  const byId = new Map<string, { email: string; name: string; std: number; max: number }>();
  const seenCreators = new Set<string>();
  for (const c of raw.creators ?? []) {
    if (!c.id) { err("Creators", c.row, "id", "MISSING_ID", "Creator has no ID."); continue; }
    if (seenCreators.has(c.id)) err("Creators", c.row, "id", "DUPLICATE_CREATOR_ID", `Creator ID ${c.id} appears more than once.`);
    seenCreators.add(c.id);
    if (!c.email || !EMAIL.test(c.email)) err("Creators", c.row, "email", "CREATOR_NO_EMAIL", `Creator ${c.id} has ${c.email ? "an invalid" : "no"} email address.`);
    const std = toFee(c.standardFee), max = toFee(c.maxFee);
    if (std === null) err("Creators", c.row, "standardFee", "INVALID_FEE", `Creator ${c.id} has a missing or non-numeric standard fee.`);
    if (max === null) err("Creators", c.row, "maxFee", "INVALID_FEE", `Creator ${c.id} has a missing or non-numeric maximum fee.`);
    if (std !== null && max !== null && std > max) err("Creators", c.row, "standardFee", "STANDARD_ABOVE_MAX", `Creator ${c.id}: standard fee ${std} is above the maximum ${max}.`);
    if (std !== null && max !== null) byId.set(c.id, { email: c.email, name: c.name, std, max });
  }

  const findCreator = (ref: string) =>
    byId.has(ref) ? ([ref, byId.get(ref)!] as const)
      : [...byId.entries()].find(([, v]) => v.name.toLowerCase() === ref.toLowerCase());
  const valid: ValidInvitation[] = [];
  const warnings: string[] = [];
  const seenInv = new Set<string>();
  for (const i of raw.invitations ?? []) {
    if (!i.inviteId) { err("Invitations", i.row, "inviteId", "MISSING_ID", "Invitation has no invite ID."); continue; }
    if (seenInv.has(i.inviteId)) err("Invitations", i.row, "inviteId", "DUPLICATE_INVITE_ID", `Invite ID ${i.inviteId} appears more than once.`);
    seenInv.add(i.inviteId);
    const hit = findCreator(i.creator);
    if (!hit && !seenCreators.has(i.creator)) err("Invitations", i.row, "creator", "UNKNOWN_CREATOR", `${i.inviteId} refers to creator '${i.creator}', who is not on the Creators sheet.`);
    if (!i.managerEmail) err("Invitations", i.row, "managerEmail", "NO_MANAGER_EMAIL", `${i.inviteId} has no manager email.`);
    else if (!EMAIL.test(i.managerEmail)) err("Invitations", i.row, "managerEmail", "NO_MANAGER_EMAIL", `${i.inviteId} has an invalid manager email '${i.managerEmail}'.`);
    if (!i.deliverables) err("Invitations", i.row, "deliverables", "MISSING_FIELD", `${i.inviteId} has no deliverables.`);
    if (!i.postingDeadline || String(i.postingDeadline).trim() === "") err("Invitations", i.row, "postingDeadline", "MISSING_FIELD", `${i.inviteId} has no posting deadline.`);
    else {
      const d = i.postingDeadline instanceof Date ? i.postingDeadline : new Date(String(i.postingDeadline));
      if (Number.isNaN(d.getTime())) err("Invitations", i.row, "postingDeadline", "INVALID_DATE", `${i.inviteId} has an unreadable posting deadline.`);
      else if (d < today) warnings.push(`${i.inviteId}: posting deadline ${d.toISOString().slice(0, 10)} is in the past.`);
    }
    if (hit) {
      const [crId, crec] = hit;
      const d = i.postingDeadline instanceof Date ? i.postingDeadline.toISOString().slice(0, 10) : String(i.postingDeadline);
      valid.push({ inviteId: i.inviteId, creatorId: crId, creatorName: crec.name, creatorEmail: crec.email, campaign: i.campaign,
        product: i.product, deliverables: i.deliverables, postingDeadline: d, managerEmail: i.managerEmail, standardFee: crec.std, maxFee: crec.max });
    }
  }
  if (errors.length || structural) return { ok: false, errors, managerEmails };
  return { ok: true, invitations: valid, warnings };
}
