import { formatNumber } from "../../utils/cn"

interface DistributionListProps {
  items: { label: string; value: number }[]
  /** Singular noun for the counted thing, e.g. "alert". */
  unit: string
  emptyText: string
}

/**
 * A ranked list with proportional rules: easier to read exact counts from
 * than a pie, and it degrades to plain text without any chart library.
 */
export const DistributionList: React.FC<DistributionListProps> = ({ items, unit, emptyText }) => {
  const sorted = [...items].sort((a, b) => b.value - a.value)
  const max = sorted[0]?.value ?? 0

  if (sorted.length === 0 || max === 0) {
    return <p className="text-[13px] text-ink-muted">{emptyText}</p>
  }

  return (
    <ul className="space-y-2.5">
      {sorted.map((item) => (
        <li key={item.label}>
          <div className="flex items-baseline justify-between gap-4 text-[14px]">
            <span className="text-ink">{item.label}</span>
            <span className="tabular-nums text-ink-muted">
              {formatNumber(item.value)} {item.value === 1 ? unit : `${unit}s`}
            </span>
          </div>
          <div className="mt-1 h-[3px] w-full bg-rule-soft">
            <div className="h-full bg-ink-muted" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
