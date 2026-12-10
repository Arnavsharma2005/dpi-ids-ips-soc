import type { AlertData } from "../../types/security"
import { SeverityBadge } from "../common/SeverityBadge"
import { VerdictBadge } from "../common/VerdictBadge"
import { useBlockingEnforced } from "../../context/useSecurityContext"
import { X, ShieldAlert, Terminal, Network } from "lucide-react"

interface AlertDetailsModalProps {
  alert: AlertData | null
  onClose: () => void
}

// The API reports the verdict, not whether it was enforced; that comes from
// the live feed, or REST stats before it starts (undefined until either answers).
function enforcementText(action: string, enforcing: boolean | undefined): string {
  if (action.toUpperCase() !== "BLOCK") return "Alert only: the packet was allowed through."
  if (enforcing === true) return "Blocked: dropped at the host firewall."
  if (enforcing === false) return "Would be blocked. Blocking is off, so the packet went through."
  return "Blocked by the engine. Waiting for the live feed to say whether blocking is on."
}

export const AlertDetailsModal: React.FC<AlertDetailsModalProps> = ({ alert, onClose }) => {
  const enforcing = useBlockingEnforced()
  if (!alert) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40">
      <div className="w-full max-w-2xl bg-surface border border-rule rounded-md overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 px-6 border-b border-rule bg-surface">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-block-soft text-block">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-ink-muted">ALERT #{alert.alert_id}</span>
                <SeverityBadge severity={alert.severity} />
                <VerdictBadge verdict={alert.action} />
              </div>
              <h3 className="text-base font-bold text-ink mt-0.5">{alert.matched_rule}</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-rule-soft transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs text-ink">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3.5 bg-surface rounded-lg border border-rule">
            <div>
              <span className="text-[11px] text-ink-muted block">Category</span>
              <span className="font-semibold text-ink">{alert.category}</span>
            </div>
            <div>
              <span className="text-[11px] text-ink-muted block">Protocol</span>
              <span className="font-semibold text-ink">{alert.protocol}</span>
            </div>
            <div>
              <span className="text-[11px] text-ink-muted block">Time</span>
              <span className="font-mono text-ink">{alert.datetime_str}</span>
            </div>
            <div>
              <span className="text-[11px] text-ink-muted block">Client Tag</span>
              <span className="text-ink">{alert.client_tag || "Unknown"}</span>
            </div>
          </div>

          {/* Network Endpoints */}
          <div className="p-4 rounded-lg bg-surface border border-rule">
            <div className="flex items-center gap-2 mb-2 text-ink-muted text-[11px] font-semibold">
              <Network className="w-4 h-4 text-link" />
              Endpoint Trajectory
            </div>
            <div className="flex items-center justify-between font-mono text-sm bg-surface p-3 rounded border border-rule">
              <div>
                <span className="text-xs text-ink-muted block">SOURCE</span>
                <span className="text-block font-bold">{alert.source_ip}</span>
                {alert.source_port && <span className="text-ink-muted">:{alert.source_port}</span>}
              </div>
              <div className="text-ink-faint font-sans text-xs">➔</div>
              <div className="text-right">
                <span className="text-xs text-ink-muted block">DESTINATION</span>
                <span className="text-ink font-bold">{alert.destination_ip}</span>
                {alert.destination_port && <span className="text-ink-muted">:{alert.destination_port}</span>}
              </div>
            </div>
          </div>

          {/* Technical Evidence */}
          <div>
            <div className="flex items-center gap-2 mb-2 text-ink-muted text-[11px] font-semibold">
              <Terminal className="w-4 h-4 text-alert" />
              Inspection Evidence & Signature Match
            </div>
            <div className="p-3.5 rounded-lg bg-surface border border-rule font-mono text-xs text-alert whitespace-pre-wrap break-all">
              {alert.evidence || "No raw payload evidence logged for this signature."}
            </div>
          </div>

          {/* IPS Action status */}
          <div className="p-3 rounded-lg border border-rule bg-surface flex items-center justify-between">
            <div>
              <span className="text-[11px] text-ink-muted block">IPS Enforcement</span>
              <span className="text-ink">{enforcementText(alert.action, enforcing)}</span>
            </div>
            <VerdictBadge verdict={alert.action} />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 px-6 border-t border-rule bg-surface flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-rule-soft hover:bg-rule-soft text-ink text-xs font-medium transition-colors"
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  )
}
