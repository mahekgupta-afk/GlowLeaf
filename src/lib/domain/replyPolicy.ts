import { assertFeeWithinCap, isValidFee } from "./feePolicy";
import type { BriefTerms, Classification, Decision, InvitationState } from "./types";

const MIN_CONFIDENCE = 0.6;

/**
 * Pure decision function. The LLM only supplies `cls`; every money rule lives here.
 * The fee on the table is the pending fee if one was proposed, else the standard fee (or the max after a counter).
 */
export function decideReply(inv: InvitationState, cls: Classification, brief: BriefTerms): Decision {
  const offered = inv.pendingFee ?? (inv.counterSent ? inv.maxFee : inv.standardFee);
  const fee = isValidFee(cls.proposedFee) ? cls.proposedFee : null;

  // 1. Opt-out always wins. No email of any kind.
  if (cls.optOut) return { action: "DECLINE", email: "none" };

  // 2. Out-of-brief terms go to the manager: never agreed, never refused.
  const outside = cls.extraTerms.filter(
    (t) => (t === "exclusivity" && !brief.exclusivity) || (t === "ad_usage" && !brief.adUsage) || t === "other",
  );
  if (outside.length > 0) {
    const accepted = cls.intent === "accept" ? (fee ?? offered) : null;
    return {
      action: "ESCALATE",
      reason: `Creator raised terms outside the brief: ${outside.join(", ")}`,
      acceptedFee: accepted !== null && accepted <= inv.maxFee ? accepted : null,
    };
  }

  if (cls.intent === "decline") return { action: "DECLINE", email: "acknowledge" };

  const confident = cls.confidence >= MIN_CONFIDENCE;

  if (cls.intent === "accept" && confident) {
    const agreed = fee ?? offered;
    if (agreed > inv.maxFee) return overMax(inv);
    assertFeeWithinCap(agreed, inv.maxFee);
    return { action: "CONFIRM", fee: agreed };
  }

  if (cls.intent === "ask_fee" && confident && fee !== null) {
    if (fee > inv.maxFee) return overMax(inv);
    if (fee === offered) return { action: "CONFIRM", fee }; // asks for what is offered = yes
    // Within max, not a clear yes: agree and ask for explicit confirmation (uses the clarification).
    return inv.clarificationCount === 0 ? { action: "CONFIRM_REQUEST", fee } : { action: "DECLINE", email: "polite_no" };
  }

  // Unclear, low confidence, or missing fee
  return inv.clarificationCount === 0 ? { action: "CLARIFY" } : { action: "DECLINE", email: "polite_no" };
}

function overMax(inv: InvitationState): Decision {
  return inv.counterSent
    ? { action: "DECLINE", email: "polite_no" }
    : { action: "COUNTER_AT_MAX", fee: inv.maxFee };
}
