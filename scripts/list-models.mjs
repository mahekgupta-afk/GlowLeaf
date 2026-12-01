// Lists Gemini models this API key can call with generateContent. Run: node --env-file=.env.local scripts/list-models.mjs
const key = process.env.GEMINI_API_KEY;
if (!key) { console.error("GEMINI_API_KEY is not set"); process.exit(1); }
const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key } });
if (!res.ok) { console.error("HTTP", res.status, (await res.text()).slice(0, 200)); process.exit(1); }
const { models = [] } = await res.json();
for (const m of models.filter((m) => m.supportedGenerationMethods?.includes("generateContent")))
  console.log(m.name.replace("models/", ""));
