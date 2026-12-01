import ExcelJS from "exceljs";

// Sheet and column names follow the owner's template (Glowleaf_Input_Template.xlsx). Header matching ignores case, spaces and underscores.
export interface CreatorRow { row: number; id: string; name: string; email: string; niche: string; standardFee: unknown; maxFee: unknown }
export interface InvitationRow {
  row: number; inviteId: string; creator: string; campaign: string; product: string;
  deliverables: string; postingDeadline: unknown; managerEmail: string;
}
export interface RawRoster {
  creators: CreatorRow[] | null; invitations: InvitationRow[] | null;
  missingColumns: { sheet: string; column: string }[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const ALIASES = {
  creators: { id: ["id", "creatorid"], name: ["name", "creatorname"], email: ["email", "creatoremail"], niche: ["niche"],
    standardFee: ["standardfee", "stdfee"], maxFee: ["maxfee", "maximumfee", "maxapprovedfee"] },
  invitations: { inviteId: ["inviteid", "invitationid", "id"], creator: ["creator", "creatorid", "creatorname"],
    campaign: ["campaign"], product: ["product"], deliverables: ["deliverables", "deliverable"],
    postingDeadline: ["postingdeadline", "deadline", "postdeadline"], managerEmail: ["manageremail", "brandmanageremail", "manager"] },
} as const;

function cellValue(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") {
    if (v instanceof Date) return v;
    if ("result" in v) return (v as { result?: unknown }).result ?? ""; // read cached value, never evaluate
    if ("text" in v) return String((v as { text: unknown }).text);   // hyperlinks (mailto)
    if ("richText" in v) return (v as ExcelJS.CellRichTextValue).richText.map((r) => r.text).join("");
  }
  return v;
}
const str = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? "")).trim();

// Columns the owner's template does not have. Absent is fine; present is used.
const OPTIONAL = new Set(["product"]);

function readSheet<K extends string>(ws: ExcelJS.Worksheet, sheet: string, aliases: Record<K, readonly string[]>,
  missing: { sheet: string; column: string }[]) {
  const header = ws.getRow(1);
  const colOf = {} as Record<K, number>;
  for (const key of Object.keys(aliases) as K[]) {
    let found = 0;
    header.eachCell((cell, n) => { if (!found && aliases[key].includes(norm(str(cellValue(cell.value))))) found = n; });
    if (found) colOf[key] = found; else if (!OPTIONAL.has(key)) missing.push({ sheet, column: key });
  }
  const rows: Record<string, unknown>[] = [];
  ws.eachRow((row, r) => {
    if (r === 1) return;
    const rec: Record<string, unknown> = { row: r };
    let any = false;
    for (const key of Object.keys(aliases) as K[]) {
      const v = colOf[key] ? cellValue(row.getCell(colOf[key]).value) : "";
      if (str(v) !== "") any = true;
      rec[key] = v;
    }
    if (any) rows.push(rec);
  });
  return rows;
}

export async function parseRoster(buf: Buffer | ArrayBuffer): Promise<RawRoster> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as ArrayBuffer); // throws if not a valid xlsx
  const missingColumns: { sheet: string; column: string }[] = [];
  const find = (n: string) => wb.worksheets.find((w) => norm(w.name) === norm(n));
  const cws = find("Creators"), iws = find("Invitations");
  const creators = cws ? readSheet(cws, "Creators", ALIASES.creators, missingColumns).map((r) => ({
    row: r.row as number, id: str(r.id), name: str(r.name), email: str(r.email), niche: str(r.niche),
    standardFee: r.standardFee, maxFee: r.maxFee })) : null;
  const invitations = iws ? readSheet(iws, "Invitations", ALIASES.invitations, missingColumns).map((r) => ({
    row: r.row as number, inviteId: str(r.inviteId), creator: str(r.creator), campaign: str(r.campaign),
    product: str(r.product), deliverables: str(r.deliverables), postingDeadline: r.postingDeadline,
    managerEmail: str(r.managerEmail) })) : null;
  return { creators, invitations, missingColumns };
}
