/** Deterministic fee extraction. Used to check that a number the LLM reports is actually in the creator's text. */

const UNITS: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/** "fifteen thousand five hundred" -> 15500. Handles hundred / thousand / lakh. Returns null if not a number phrase. */
export function wordsToNumber(words: string[]): number | null {
  let total = 0, current = 0, seen = false;
  for (const w of words) {
    if (w in UNITS) { current += UNITS[w]; seen = true; }
    else if (w in TENS) { current += TENS[w]; seen = true; }
    else if (w === "hundred") { current = (current || 1) * 100; seen = true; }
    else if (w === "thousand") { total += (current || 1) * 1000; current = 0; seen = true; }
    else if (w === "lakh" || w === "lac" || w === "lakhs") { total += (current || 1) * 100000; current = 0; seen = true; }
    else if (w !== "and") return null;
  }
  return seen ? total + current : null;
}

export function extractFees(text: string): Set<number> {
  const out = new Set<number>();
  const t = text.toLowerCase();

  // digits: 12000, 12,000, 1,20,000, 12k, 12.5k, 1.5 lakh, ₹12,000, 12000/-
  const re = /(\d{1,3}(?:,\d{2,3})+|\d+(?:\.\d+)?)\s*(k\b|thousand|lakhs?|lacs?|l\b)?/g;
  for (const m of t.matchAll(re)) {
    const n = Number(m[1].replace(/,/g, ""));
    if (!Number.isFinite(n)) continue;
    const s = m[2];
    out.add(!s ? n : s === "k" || s === "thousand" ? n * 1000 : n * 100000);
  }

  // words: runs of number words
  const tokens = t.replace(/[^a-z\s-]/g, " ").replace(/-/g, " ").split(/\s+/).filter(Boolean);
  for (let i = 0; i < tokens.length; i++) {
    for (let j = tokens.length; j > i; j--) {
      const n = wordsToNumber(tokens.slice(i, j));
      if (n !== null && n > 0) { out.add(n); i = j - 1; break; }
    }
  }
  return out;
}

/** A reported fee is only trusted if the creator's text really contains that amount. */
export const feeIsGrounded = (fee: number, text: string) => extractFees(text).has(fee);
