// Fills the cron SQL template from .env.local and writes samples/cron.sql (gitignored). Never prints the secret.
// Usage: node scripts/make-cron-sql.mjs https://your-app.vercel.app
import fs from "node:fs";
const app = process.argv[2]?.replace(/\/$/, "");
if (!app?.startsWith("https://")) { console.error("usage: node scripts/make-cron-sql.mjs https://your-app.vercel.app"); process.exit(1); }
const env = Object.fromEntries(fs.readFileSync(".env.local", "utf8").split("\n").filter((l) => /^[A-Z_]+=/.test(l)).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/\s+#.*$/, "").trim()]; }));
if (!env.CRON_SECRET || /['$]/.test(env.CRON_SECRET)) { console.error("CRON_SECRET missing or contains a quote/dollar sign"); process.exit(1); }
fs.mkdirSync("samples", { recursive: true });
fs.writeFileSync("samples/cron.sql", fs.readFileSync("supabase/migrations/0003_cron.sql.template", "utf8").replace("__CRON_SECRET__", env.CRON_SECRET).replace("__APP_URL__", app), { mode: 0o600 });
console.log("wrote samples/cron.sql for", app);
