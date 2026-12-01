// Calls each candidate model with the same structured-output request the app uses.
// Run: node --env-file=.env.local scripts/probe-models.mjs gemini-3.8-flash gemini-3.5-flash ...
const key = process.env.GEMINI_API_KEY;
const schema = { type: "OBJECT", properties: { intent: { type: "STRING", enum: ["accept", "decline", "ask_fee", "unclear"] }, proposed_fee: { type: "NUMBER", nullable: true } }, required: ["intent", "proposed_fee"] };
for (const m of process.argv.slice(2)) {
  const t0 = Date.now();
  let r;
  try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
    method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key },
    signal: AbortSignal.timeout(25000), body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: 'Creator reply: "Can you do 14k?" Classify.' }] }],
      generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: schema } }),
  }); } catch (e) { console.log(m.padEnd(30), "timeout/error", e.name); continue; }
  const j = await r.json().catch(() => ({}));
  const out = j?.candidates?.[0]?.content?.parts?.[0]?.text;
  console.log(m.padEnd(30), r.status, `${Date.now() - t0}ms`, out ? out.replace(/\s+/g, " ") : (j?.error?.message ?? "").slice(0, 90));
}
