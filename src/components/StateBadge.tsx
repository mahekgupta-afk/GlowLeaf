import { stateOf, type InvView } from "@/lib/runView";

export function StateBadge({ inv }: { inv: Pick<InvView, "status" | "final_status"> }) {
  const s = stateOf(inv);
  return <span className={`badge ${s.tone}`}>{s.label}</span>;
}
