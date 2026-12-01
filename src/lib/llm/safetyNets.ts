import type { BriefTerms, Classification, ExtraTerm } from "../domain/types";
import { feeIsGrounded } from "./numbers";

/** Deterministic detectors. They are unioned with the LLM so a model miss cannot skip an opt-out or an escalation. */
const OPT_OUT = [
  /\bunsubscribe\b/i,
  /\b(remove|take)\s+me\s+(from|off)\b/i,
  /\b(do\s*n['’]?t|do\s+not|never|stop|quit)\b[^.!?\n]{0,25}\b(email|e-mail|mail|contact|message|write\s+to|reach\s+out)\w*\b[^.!?\n]{0,15}\b(me|us)?\b/i,
  /\bleave\s+me\s+alone\b/i,
  /\bno\s+more\s+(emails?|mails?|messages?)\b/i,
];
const EXCLUSIVITY = [/\bexclusiv\w*/i, /\bnon[- ]?compete\b/i, /\b(only|solely)\s+(work|promote|collaborate)\w*\s+with\s+(you|your|glowleaf)/i,
  /\bnot\s+(work|collaborate)\w*\s+with\s+(any\s+)?(other|competing|rival)\s+brands?/i];
const AD_USAGE = [/\busage\s+rights?\b/i, /\bpaid\s+usage\b/i, /\bwhite[- ]?list\w*/i, /\bspark\s+ads?\b/i, /\bpartnership\s+ads?\b/i,
  /\bcontent\s+licen[cs]\w*/i, /\b(use|reuse|re-use|run|boost|repurpose|promote)\b[^.!?\n]{0,50}\b(in|for|as|on)\b[^.!?\n]{0,20}\b(ads?|advertis\w*|paid\s+(media|campaigns?|promotion))\b/i,
  /\b(ads?|advertising)\s+(usage|rights?|use)\b/i];

export const detectOptOut = (t: string) => OPT_OUT.some((r) => r.test(t));
export function detectExtraTerms(t: string): ExtraTerm[] {
  const out: ExtraTerm[] = [];
  if (EXCLUSIVITY.some((r) => r.test(t))) out.push("exclusivity");
  if (AD_USAGE.some((r) => r.test(t))) out.push("ad_usage");
  return out;
}

/** Which of those terms the invitation's own brief already mentions (then they are not "outside the brief"). */
export const briefTerms = (deliverables: string): BriefTerms => ({
  exclusivity: EXCLUSIVITY.some((r) => r.test(deliverables)),
  adUsage: AD_USAGE.some((r) => r.test(deliverables)),
});

/** Union LLM output with the nets, and drop any fee the creator's text does not actually contain. */
export function applySafetyNets(cls: Classification, text: string): Classification {
  const extra = new Set<ExtraTerm>([...cls.extraTerms, ...detectExtraTerms(text)]);
  let { intent, proposedFee } = cls;
  if (proposedFee !== null && !feeIsGrounded(proposedFee, text)) proposedFee = null;
  if (intent === "ask_fee" && proposedFee === null) intent = "unclear"; // asked for money but no usable number
  return { ...cls, intent, proposedFee, extraTerms: [...extra], optOut: cls.optOut || detectOptOut(text) };
}
