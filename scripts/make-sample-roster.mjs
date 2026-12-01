// Writes samples/roster.xlsx. Usage: node scripts/make-sample-roster.mjs <creator-mailbox> <manager-email>
// Every creator is a +alias of ONE mailbox you control, so you can play all of them from a single inbox.
import ExcelJS from "exceljs";
const [mailbox, manager] = process.argv.slice(2);
if (!mailbox?.includes("@") || !manager?.includes("@")) { console.error("usage: node scripts/make-sample-roster.mjs you@gmail.com manager@example.com"); process.exit(1); }
const [local, domain] = mailbox.split("@");
const alias = (n) => `${local}+c${n}@${domain}`;
const names = ["Asha Rao", "Bina Shah", "Chitra Iyer", "Divya Nair", "Esha Kapoor", "Farah Khan"];
const wb = new ExcelJS.Workbook();
wb.addWorksheet("Creators").addRows([
  ["ID", "Name", "Email", "Niche", "Standard Fee", "Max Fee"],
  ...names.map((n, i) => [`C${i + 1}`, n, alias(i + 1), "skincare", 12000, 15000]),
]);
wb.addWorksheet("Invitations").addRows([
  ["Invite ID", "Creator", "Campaign", "Product", "Deliverables", "Posting Deadline", "Manager Email"],
  ...names.map((_, i) => [`INV-00${i + 1}`, `C${i + 1}`, "Spring Glow", "Vitamin C Serum", "1 Instagram reel and 2 stories", "2027-01-15", manager]),
]);
await wb.xlsx.writeFile("samples/roster.xlsx");
console.log("wrote samples/roster.xlsx with", names.length, "creators:", names.map((_, i) => alias(i + 1)).join(", "));
