import type { SeverityLevel } from "../../types/security"
import { cn } from "../../utils/cn"

interface SeverityBadgeProps {
  severity: SeverityLevel
  className?: string
}

const STYLE: Record<SeverityLevel, string> = {
  CRITICAL: "bg-block text-white",
  HIGH: "bg-block-soft text-block",
  MEDIUM: "bg-alert-soft text-alert",
  LOW: "bg-rule-soft text-ink-muted",
}

const LABEL: Record<SeverityLevel, string> = {
  CRITICAL: "Critical",
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
}

export const SeverityBadge: React.FC<SeverityBadgeProps> = ({ severity, className }) => {
  return (
    <span
      className={cn(
        "inline-block rounded-sm px-1.5 py-px text-[12px] font-semibold",
        STYLE[severity] || STYLE.LOW,
        className,
      )}
    >
      {LABEL[severity] || severity}
    </span>
  )
}
