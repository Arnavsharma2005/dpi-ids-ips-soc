import { useApiResource } from "../../hooks/useApiResource"
import { Mail, CheckCircle2, AlertOctagon, Clock, UserCheck, RefreshCw, ShieldAlert } from "lucide-react"
import { PageHeader } from "../../components/common/PageHeader"
import { MetricCard } from "../../components/dashboard/MetricCard"
import { StatusBadge } from "../../components/common/StatusBadge"
import { LoadingState } from "../../components/common/LoadingState"
import { notificationsApi } from "../../services/api"
import type { NotificationStatusResponse } from "../../services/api/types"

export const NotificationsPage: React.FC = () => {
  const {
    data: status,
    loading,
    error,
    reload: fetchStatus,
  } = useApiResource<NotificationStatusResponse>(
    () => notificationsApi.getStatus(),
    "Failed to load notification system status from backend API",
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email alerts"
        description="Which alerts were emailed, which were held back as duplicates, and whether the mail worker is healthy."
        badge={
          <StatusBadge
            status={
              status?.enabled
                ? status.smtp_status === "configured"
                  ? "Worker Active (SMTP Ready)"
                  : "Worker Active (SMTP Unset)"
                : "Notifications Disabled"
            }
            type={status?.enabled ? "active" : "disabled"}
          />
        }
        actions={
          <button
            onClick={fetchStatus}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rule-soft hover:bg-rule-soft text-ink text-xs font-medium transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-link" />
            <span>Refresh</span>
          </button>
        }
      />

      {error && (
        <div className="p-3 rounded-lg bg-block-soft border border-block/40 text-block text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Fetching notification status from backend..." />
      ) : status ? (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Emails Delivered"
              value={status.emails_delivered}
              subtitle={`Submitted: ${status.emails_submitted}`}
              icon={CheckCircle2}
              variant="success"
            />
            <MetricCard
              title="Suppressed (Cooldown)"
              value={status.emails_suppressed}
              subtitle={`${status.cooldown_seconds}s window duplicate prevention`}
              icon={Clock}
              variant="blue"
            />
            <MetricCard
              title="Delivery Failures"
              value={status.emails_failed}
              subtitle={`Queue Drops: ${status.queue_full_drops}`}
              icon={AlertOctagon}
              variant={status.emails_failed > 0 ? "rose" : "neutral"}
            />
            <MetricCard
              title="Configured Recipients"
              value={status.recipients_count}
              subtitle="Designated security contacts"
              icon={UserCheck}
              variant="cyan"
            />
          </div>

          {/* Configuration & Safety Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-lg bg-surface border border-rule space-y-4">
              <h3 className="text-sm font-bold text-ink flex items-center gap-2 border-b border-rule pb-3">
                <Mail className="w-4 h-4 text-link" />
                Asynchronous Dispatch Queue Status
              </h3>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between items-center py-1.5 border-b border-rule">
                  <span className="text-ink-muted">Queue Depth / Capacity:</span>
                  <span className="font-mono text-ink">
                    {status.queue_depth} / {status.queue_capacity}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-rule">
                  <span className="text-ink-muted">Worker Thread Execution:</span>
                  <span className="font-mono text-allow">Non-blocking background thread</span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-rule">
                  <span className="text-ink-muted">Duplicate Alert Cooldown:</span>
                  <span className="font-mono text-ink">{status.cooldown_seconds} seconds</span>
                </div>
                <div className="flex justify-between items-center py-1.5">
                  <span className="text-ink-muted">Queue Full Policy:</span>
                  <span className="font-mono text-alert">Drop & Log (Preserves DPI loop)</span>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-lg bg-surface border border-rule space-y-4">
              <h3 className="text-sm font-bold text-ink flex items-center gap-2 border-b border-rule pb-3">
                <ShieldAlert className="w-4 h-4 text-allow" />
                SMTP Credential Privacy
              </h3>

              <div className="p-4 rounded-lg bg-surface border border-rule text-xs text-ink-muted leading-relaxed space-y-2">
                <p>
                  <strong className="text-ink">Zero-Secret Exposure Contract:</strong> The backend strictly excludes SMTP host addresses, port credentials, usernames, and passwords from all REST responses.
                </p>
                <div className="pt-2 flex items-center gap-2">
                  <span className="text-ink-muted">SMTP Server Status:</span>
                  <StatusBadge
                    status={status.smtp_status === "configured" ? "Configured" : "Not Configured"}
                    type={status.smtp_status === "configured" ? "operational" : "warning"}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
