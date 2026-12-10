import { cn } from "../../utils/cn"
import { formatNumber } from "../../utils/cn"

type Verdict = "ALLOW" | "ALERT" | "BLOCK"

interface VerdictBarProps {
  decisions?: Partial<Record<Verdict, number>>
  /** When false, blocks are decisions only: shown hatched, never as solid "dropped". */
  enforcing: boolean
  className?: string
}

/**
 * Every inspected packet as one bar, split by the IPS's final verdict.
 * Widths are proportional to counts; a zero-count verdict takes no space.
 */
export const VerdictBar: React.FC<VerdictBarProps> = ({ decisions, enforcing, className }) => {
  const allow = decisions?.ALLOW ?? 0
  const alert = decisions?.ALERT ?? 0
  const block = decisions?.BLOCK ?? 0
  const total = allow + alert + block

  const rows = [
    {
      key: "ALLOW",
      count: allow,
      fill: "bg-allow",
      text: "text-allow",
      label: "Allowed",
      note: "No rule or model objected.",
    },
    {
      key: "ALERT",
      count: alert,
      fill: "bg-alert",
      text: "text-alert",
      label: "Allowed with an alert",
      note: "Flagged for review, not blocked.",
    },
    {
      key: "BLOCK",
      count: block,
      fill: enforcing ? "bg-block" : "hatch-block",
      text: "text-block",
      label: enforcing ? "Blocked" : "Would be blocked",
      note: enforcing ? "Dropped at the host firewall." : "Blocking is off, so these went through.",
    },
  ]

  if (!decisions) {
    return <p className={cn("text-[13px] text-ink-muted", className)}>Waiting for the first verdicts from the engine.</p>
  }

  if (total === 0) {
    return (
      <div className={className}>
        <div className="h-9 w-full rounded-sm border border-dashed border-rule" />
        <p className="mt-2 text-[13px] text-ink-muted">No packets inspected yet. Start the pipeline with a capture source.</p>
      </div>
    )
  }

  return (
    <div className={className}>
      <div
        role="img"
        aria-label={rows.map((r) => `${r.label}: ${r.count}`).join(", ")}
        className="flex h-9 w-full gap-[3px] overflow-hidden rounded-sm"
      >
        {rows
          .filter((r) => r.count > 0)
          .map((r) => (
            <div key={r.key} className={r.fill} style={{ flexGrow: r.count, flexBasis: 0 }} title={`${r.label}: ${r.count}`} />
          ))}
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-3">
        {rows.map((r) => (
          <div key={r.key} className="flex gap-3">
            <span aria-hidden className={cn("mt-1.5 inline-block h-3 w-3 shrink-0 rounded-[2px]", r.fill)} />
            <div>
              <dt className="text-[14px] font-medium text-ink">
                <span className={cn("figure mr-1.5 text-[22px] align-[-2px]", r.count ? r.text : "text-ink-faint")}>
                  {formatNumber(r.count)}
                </span>
                {r.label}
                <span className="ml-1.5 text-[13px] font-normal text-ink-muted">{Math.round((r.count / total) * 100)}%</span>
              </dt>
              <dd className="text-[13px] text-ink-muted">{r.note}</dd>
            </div>
          </div>
        ))}
      </dl>
    </div>
  )
}
