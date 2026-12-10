import type { ReactNode } from "react"
import { cn } from "../../utils/cn"

interface ChartCardProps {
  title: string
  subtitle?: string
  action?: ReactNode
  className?: string
  children: ReactNode
}

/** A titled section separated by a rule, not a box. */
export const ChartCard: React.FC<ChartCardProps> = ({ title, subtitle, action, className, children }) => {
  return (
    <section className={cn("flex flex-col border-t border-ink pt-3", className)}>
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[13px] text-ink-muted">{subtitle}</p>}
        </div>
        {action && <div>{action}</div>}
      </div>
      <div className="w-full flex-1">{children}</div>
    </section>
  )
}
