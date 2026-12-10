import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

interface EmptyStateProps {
  title?: string
  description?: string
  /** Accepted for compatibility; empty states are plain text. */
  icon?: LucideIcon
  action?: ReactNode
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = "Nothing here yet",
  description = "No entries match the current filters.",
  action,
}) => {
  return (
    <div className="border-y border-rule-soft py-6">
      <p className="text-[14px] font-medium text-ink">{title}</p>
      <p className="mt-0.5 max-w-[60ch] text-[13px] text-ink-muted">{description}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
