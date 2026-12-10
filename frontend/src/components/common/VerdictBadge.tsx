import { useBlockingEnforced } from "../../context/useSecurityContext"
import { StatusBadge } from "./StatusBadge"

interface VerdictBadgeProps {
  /** The engine's verdict: "ALLOW", "ALERT" or "BLOCK" (any case). */
  verdict: string
  /** Override for pages that already know (e.g. from REST stats before the feed starts). */
  enforcing?: boolean
}

/**
 * The one way the console shows an IPS verdict. A BLOCK while blocking is off
 * is drawn hatched as "Block (simulated)", because the packet still went through.
 */
export const VerdictBadge: React.FC<VerdictBadgeProps> = ({ verdict, enforcing }) => {
  const live = useBlockingEnforced()
  const isEnforcing = enforcing ?? live
  const v = verdict.toUpperCase()

  if (v === "BLOCK") {
    return isEnforcing === false ? (
      <StatusBadge status="Block (simulated)" type="simulated" />
    ) : (
      <StatusBadge status="Block" type="blocked" />
    )
  }
  if (v === "ALERT") return <StatusBadge status="Alert" type="alert" />
  if (v === "ALLOW") return <StatusBadge status="Allow" type="operational" />
  return <StatusBadge status={verdict} type="neutral" />
}
