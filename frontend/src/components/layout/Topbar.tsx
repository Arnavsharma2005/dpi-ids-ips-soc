import { Link } from "react-router-dom"
import { useSecurityContext } from "../../context/useSecurityContext"
import { StatusBadge } from "../common/StatusBadge"

const SOCKET_LABEL = {
  connected: "Live",
  connecting: "Connecting",
  disconnected: "Offline",
  error: "Offline",
} as const

/** Real subsystem health from the backend's system_status event. Nothing here is static. */
export const Topbar: React.FC = () => {
  const { wsStatus, latestSystemStatus, liveAlerts } = useSecurityContext()
  const socketLabel = SOCKET_LABEL[wsStatus as keyof typeof SOCKET_LABEL] ?? wsStatus

  return (
    <header className="flex h-12 shrink-0 select-none items-center justify-between border-b border-rule bg-surface px-6">
      <dl className="flex items-center gap-6 text-[13px]">
        <div className="flex items-center gap-2">
          <dt className="text-ink-muted">Feed</dt>
          <dd>
            <StatusBadge
              status={socketLabel}
              type={wsStatus === "connected" ? "active" : wsStatus === "connecting" ? "warning" : "error"}
            />
          </dd>
        </div>
        {latestSystemStatus && (
          <>
            <div className="flex items-center gap-2">
              <dt className="text-ink-muted">Pipeline</dt>
              <dd><StatusBadge status={latestSystemStatus.pipeline_status} /></dd>
            </div>
            <div className="hidden items-center gap-2 md:flex">
              <dt className="text-ink-muted">ML</dt>
              <dd><StatusBadge status={latestSystemStatus.ml_status} /></dd>
            </div>
            <div className="hidden items-center gap-2 lg:flex">
              <dt className="text-ink-muted">Email</dt>
              <dd><StatusBadge status={latestSystemStatus.notification_status} /></dd>
            </div>
          </>
        )}
      </dl>

      {liveAlerts.length > 0 && (
        <Link to="/alerts" className="text-[13px] font-medium text-block underline-offset-2 hover:underline">
          {liveAlerts.length} new {liveAlerts.length === 1 ? "alert" : "alerts"} since you opened this page
        </Link>
      )}
    </header>
  )
}
