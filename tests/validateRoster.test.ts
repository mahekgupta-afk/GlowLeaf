import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { parseRoster } from "@/lib/excel/parseRoster";
import { validateRoster } from "@/lib/validation/validateRoster";

type Rows = (string | number)[][];
const CH = ["creator_id", "name", "email", "niche", "standard_fee", "max_fee"];
const IH = ["invite_id", "creator_id", "campaign", "deliverables", "post_deadline", "manager_email"];
const goodC: Rows = [["C1", "Asha", "asha@example.com", "skin", 12000, 15000]];
const goodI: Rows = [["INV-001", "C1", "Spring", "1 reel", "2099-01-01", "mgr@glowleaf.test"]];

async function book(c: Rows | null, i: Rows | null, ch = CH, ih = IH) {
  const wb = new ExcelJS.Workbook();
  if (c) wb.addWorksheet("Creators").addRows([ch, ...c]);
  if (i) wb.addWorksheet("Invitations").addRows([ih, ...i]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const run = async (...a: Parameters<typeof book>) => validateRoster(await parseRoster(await book(...a)));
const codes = (r: Awaited<ReturnType<typeof run>>) => (r.ok ? [] : r.errors.map((e) => e.code));

describe("owner's real template", () => {
  it("parses and validates the unmodified Glowleaf_Input_Template.xlsx", async () => {
    const buf = (await import("node:fs")).readFileSync(new URL("./fixtures/Glowleaf_Input_Template.xlsx", import.meta.url));
    const r = validateRoster(await parseRoster(buf), new Date("2026-01-01"));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.invitations[0]).toMatchObject({ inviteId: "INV-001", creatorId: "C001", standardFee: 10000, maxFee: 14000, product: "" });
  });
  it("a file that does have a Product column keeps it", async () => {
    const ih = [...IH.slice(0, 3), "product", ...IH.slice(3)];
    const r = await run(goodC, [["INV-001", "C1", "Spring", "Serum", "1 reel", "2099-01-01", "mgr@glowleaf.test"]], CH, ih);
    expect(r.ok && r.invitations[0].product).toBe("Serum");
  });
});

describe("validateRoster", () => {
  it("accepts a good file", async () => {
    const r = await run(goodC, goodI);
    expect(r.ok && r.invitations[0]).toMatchObject({ inviteId: "INV-001", creatorEmail: "asha@example.com", standardFee: 12000, maxFee: 15000 });
  });
  it("missing Invitations sheet", async () => expect(codes(await run(goodC, null))).toContain("MISSING_SHEET"));
  it("missing Creators sheet", async () => expect(codes(await run(null, goodI))).toContain("MISSING_SHEET"));
  it("unknown creator", async () =>
    expect(codes(await run(goodC, [["INV-001", "C9", "S", "d", "2099-01-01", "m@x.com"]]))).toContain("UNKNOWN_CREATOR"));
  it("creator with no email", async () =>
    expect(codes(await run([["C1", "Asha", "", "skin", 1, 2]], goodI))).toContain("CREATOR_NO_EMAIL"));
  it("invitation with no manager email", async () =>
    expect(codes(await run(goodC, [["INV-001", "C1", "S", "d", "2099-01-01", ""]]))).toContain("NO_MANAGER_EMAIL"));
  it("duplicate invite IDs", async () =>
    expect(codes(await run(goodC, [...goodI, ...goodI]))).toContain("DUPLICATE_INVITE_ID"));
  it("standard above max and non-numeric fee", async () => {
    const c = codes(await run([["C1", "A", "a@x.com", "n", 20, 10], ["C2", "B", "b@x.com", "n", "abc", 10]], goodI));
    expect(c).toEqual(expect.arrayContaining(["STANDARD_ABOVE_MAX", "INVALID_FEE"]));
  });
  it("reports every error together", async () => {
    const r = await run([["C1", "A", "", "n", 20, 10]], [["INV-001", "C9", "S", "d", "2099-01-01", ""]]);
    expect(codes(r).length).toBeGreaterThanOrEqual(4);
  });
  it("missing column", async () =>
    expect(codes(await run(goodC, goodI, CH.filter((h) => h !== "email")))).toContain("MISSING_COLUMN"));
  it("not an xlsx throws (route turns it into a 422)", async () =>
    await expect(parseRoster(Buffer.from("hello"))).rejects.toThrow());
  it("past deadline is only a warning", async () => {
    const r = await run(goodC, [["INV-001", "C1", "S", "d", "2001-01-01", "m@x.com"]]);
    expect(r.ok && r.warnings.length).toBe(1);
  });
});
