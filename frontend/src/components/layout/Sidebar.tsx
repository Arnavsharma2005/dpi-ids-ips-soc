import React from "react"
import { NavLink } from "react-router-dom"
import {
  LayoutDashboard,
  Activity,
  ShieldAlert,
  GitFork,
  Search,
  Cpu,
  Flame,
  Mail,
  Settings,
} from "lucide-react"
import { useSecurityContext } from "../../context/useSecurityContext"
import { cn } from "../../utils/cn"

type BadgeKey = "alerts" | "firewall"

interface NavItem {
  name: string
  path: string
  icon: React.ComponentType<{ className?: string }>
  badge?: BadgeKey
}

interface NavGroup {
  label: string
  items: NavItem[]
}

// Grouped by the question an analyst is asking, not by subsystem.
const NAV: NavGroup[] = [
  {
    label: "Watch",
    items: [
      { name: "Overview", path: "/", icon: LayoutDashboard },
      { name: "Live traffic", path: "/live", icon: Activity },
      { name: "Alerts", path: "/alerts", icon: ShieldAlert, badge: "alerts" },
    ],
  },
  {
    label: "Investigate",
    items: [
      { name: "Flows", path: "/flows", icon: GitFork },
      { name: "Packets", path: "/packets", icon: Search },
      { name: "ML detection", path: "/ml", icon: Cpu },
    ],
  },
  {
    label: "Respond",
    items: [
      { name: "Firewall", path: "/firewall", icon: Flame, badge: "firewall" },
      { name: "Email alerts", path: "/notifications", icon: Mail },
      { name: "Settings", path: "/settings", icon: Settings },
    ],
  },
]

export const Sidebar: React.FC = () => {
  const { latestTraffic } = useSecurityContext()

  // Badges come from the live traffic_update stream; until the first update
  // arrives there is no badge rather than a placeholder number.
  const badge = (key: BadgeKey | undefined): React.ReactNode => {
    if (!key || !latestTraffic) return null
    if (key === "alerts") {
      return <span className="text-[12px] tabular-nums text-ink-muted">{latestTraffic.total_alerts}</span>
    }
    return latestTraffic.active_prevention ? (
      <span className="text-[12px] font-medium text-block">Enforcing</span>
    ) : (
      <span className="flex items-center gap-1 text-[12px] text-ink-muted">
        <span aria-hidden className="hatch-block inline-block h-2 w-2 rounded-[1px]" />
        Simulated
      </span>
    )
  }

  return (
    <aside className="flex h-screen w-56 shrink-0 select-none flex-col border-r border-rule bg-surface">
      <div className="px-5 pb-5 pt-5">
        <div className="text-[17px] font-semibold leading-none tracking-[-0.01em] text-ink">DPI / IPS</div>
        <div className="mt-1 text-[12px] text-ink-muted">Inspection console</div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Main">
        {NAV.map((group) => (
          <div key={group.label} className="mb-4">
            <div className="px-2 pb-1 text-[12px] text-ink-faint">{group.label}</div>
            {group.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) =>
                  cn(
                    "flex items-center justify-between rounded-md px-2 py-1.5 text-[14px]",
                    isActive ? "bg-raised font-medium text-ink shadow-[0_0_0_1px_var(--color-rule)]" : "text-ink-muted hover:text-ink",
                  )
                }
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.name}
                </span>
                {badge(item.badge)}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
    </aside>
  )
}
