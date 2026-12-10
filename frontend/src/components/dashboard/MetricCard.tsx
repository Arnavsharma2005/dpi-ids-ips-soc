import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { cn } from "../../utils/cn"

export type MetricVariant =
  | "default"
  | "critical"
  | "warning"
  | "success"
  | "cyan"
  | "blue"
  | "rose"
  | "amber"
  | "emerald"
  | "neutral"

interface MetricCardProps {
  title: string
  value: string | number
  subtitle?: string
  /** Accepted for compatibility; stats are not decorated with icons. */
  icon?: LucideIcon
  trend?: {
    value: string
    isPositive?: boolean
  }
  variant?: MetricVariant
  className?: string
  children?: ReactNode
}

// Colour only when the number itself is a verdict signal.
const VALUE_COLOR: Partial<Record<MetricVariant, string>> = {
  critical: "text-block",
  rose: "text-block",
  warning: "text-alert",
  amber: "text-alert",
  success: "text-allow",
  emerald: "text-allow",
}

/** A ledger-style figure: label, number, one line of context. No box. */
export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  trend,
  variant = "default",
  className,
  children,
}) => {
  return (
    <div className={cn("border-t border-rule pt-3", className)}>
      <div className="text-[13px] text-ink-muted">{title}</div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className={cn("figure text-[34px]", VALUE_COLOR[variant] ?? "text-ink")}>{value}</span>
        {trend && (
          <span className={cn("text-xs font-medium", trend.isPositive ? "text-allow" : "text-block")}>
            {trend.value}
          </span>
        )}
      </div>
      {subtitle && <p className="mt-1 text-xs text-ink-muted">{subtitle}</p>}
      {children}
    </div>
  )
}
