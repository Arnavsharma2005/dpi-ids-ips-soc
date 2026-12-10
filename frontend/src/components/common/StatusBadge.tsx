import React from "react"
import { cn } from "../../utils/cn"

export type StatusType = "active" | "operational" | "simulated" | "blocked" | "warning" | "error" | "disabled" | "neutral" | "alert"

interface StatusBadgeProps {
  status: string
  type?: StatusType
  className?: string
}

type Tone = "allow" | "alert" | "block" | "simulated" | "muted"

function toneFor(key: string): Tone {
  const s = key.toLowerCase()
  if (s.includes("simulat")) return "simulated"
  if (s.includes("block") || s.includes("fail") || s.includes("error") || s.includes("critical")) return "block"
  if (s.includes("alert") || s.includes("warn") || s.includes("degraded")) return "alert"
  if (s.includes("disable") || s.includes("closed") || s.includes("not_configured") || s.includes("unavailable")) return "muted"
  if (s.includes("active") || s.includes("operational") || s.includes("configured") || s === "allow" || s.includes("established")) return "allow"
  return "muted"
}

const MARK: Record<Tone, string> = {
  allow: "bg-allow",
  alert: "bg-alert",
  block: "bg-block",
  simulated: "hatch-block",
  muted: "bg-ink-faint",
}

const TEXT: Record<Tone, string> = {
  allow: "text-allow",
  alert: "text-alert",
  block: "text-block",
  simulated: "text-block",
  muted: "text-ink-muted",
}

function humanize(status: string): string {
  const raw = status.replace(/_/g, " ").trim()
  // All-caps API values ("BLOCK") become sentence case; mixed-case copy is kept as written.
  const s = raw === raw.toUpperCase() ? raw.toLowerCase() : raw
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** A square mark plus plain text. The mark is hatched for simulated blocks. */
export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, type, className }) => {
  const tone = toneFor(type || status)
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium", TEXT[tone], className)}>
      <span aria-hidden className={cn("inline-block h-2.5 w-2.5 rounded-[2px]", MARK[tone])} />
      {humanize(status)}
    </span>
  )
}
