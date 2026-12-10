import { useState } from "react"
import { useApiResource } from "../../hooks/useApiResource"
import { Plus, Trash2, AlertTriangle, RefreshCw, Key, Shield } from "lucide-react"
import { PageHeader } from "../../components/common/PageHeader"
import { DataTable, type Column } from "../../components/tables/DataTable"
import { StatusBadge } from "../../components/common/StatusBadge"
import { ConfirmationDialog } from "../../components/common/ConfirmationDialog"
import { LoadingState } from "../../components/common/LoadingState"
import { firewallApi } from "../../services/api"
import type { FirewallRuleItem, FirewallRulesListResponse } from "../../services/api/types"
import { useSecurityContext } from "../../context/useSecurityContext"

export const FirewallPage: React.FC = () => {
  const [targetUnblock, setTargetUnblock] = useState<FirewallRuleItem | null>(null)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [newIp, setNewIp] = useState("")
  const [newDuration, setNewDuration] = useState(300)
  const [newReason, setNewReason] = useState("")
  const [actionMessage, setActionMessage] = useState<string | null>(null)

  const { adminApiKey, setAdminApiKey } = useSecurityContext()
  const [keyInput, setKeyInput] = useState(adminApiKey || "")
  const {
    data,
    loading,
    error: loadError,
    reload,
  } = useApiResource<FirewallRulesListResponse>(() => firewallApi.getRules(), "Failed to load firewall rules from backend API")
  // Block/unblock failures are kept apart from load failures so a refetch cannot hide them.
  const [actionError, setActionError] = useState<string | null>(null)
  const error = actionError ?? loadError
  const fetchRules = () => {
    setActionError(null)
    reload()
  }

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault()
    setAdminApiKey(keyInput.trim() || null)
    setActionMessage("API key stored in session memory (never persisted to localStorage).")
    setTimeout(() => setActionMessage(null), 3000)
  }

  const handleConfirmUnblock = async () => {
    if (!targetUnblock) return
    setActionError(null)
    try {
      const res = await firewallApi.unblockRule(targetUnblock.rule_id, adminApiKey || undefined)
      setActionMessage(res.message)
      setTargetUnblock(null)
      reload()
    } catch (err: any) {
      setActionError(err?.message || "Unblock operation failed. Check administrative authorization.")
      setTargetUnblock(null)
    }
  }

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newIp.trim()) return
    setActionError(null)

    try {
      const res = await firewallApi.blockIp(
        {
          ip_address: newIp.trim(),
          duration_seconds: newDuration,
          reason: newReason.trim() || "Manual Administrator Block",
        },
        adminApiKey || undefined
      )
      setActionMessage(res.message)
      setIsAddModalOpen(false)
      setNewIp("")
      reload()
    } catch (err: any) {
      setActionError(err?.message || "Failed to add block rule. Ensure administrative key is authorized.")
    }
  }

  const rules = data?.rules || []

  const columns: Column<FirewallRuleItem>[] = [
    {
      header: "Rule ID",
      accessorKey: "rule_id",
      className: "w-28 font-mono text-ink-muted",
    },
    {
      header: "Target IP",
      accessorKey: "ip_address",
      className: "font-mono font-bold text-block",
    },
    {
      header: "Enforcement Type",
      cell: (r) => (
        <StatusBadge
          status={r.is_simulated ? "SIMULATED (Internal)" : "ACTIVE (OS Netsh/IPTables)"}
          type={r.is_simulated ? "simulated" : "blocked"}
        />
      ),
    },
    {
      header: "Reason / Threat Context",
      accessorKey: "reason",
      className: "text-ink font-medium",
    },
    {
      header: "Duration",
      cell: (r) => <span className="font-mono text-ink-muted">{r.duration_seconds}s</span>,
    },
    {
      header: "State",
      cell: (r) => (
        <StatusBadge
          status={r.is_active ? "Enforcing" : "Expired"}
          type={r.is_active ? "blocked" : "neutral"}
        />
      ),
    },
    {
      header: "Action",
      cell: (r) => (
        <button
          onClick={() => setTargetUnblock(r)}
          className="flex items-center gap-1 px-2.5 py-1 rounded bg-block-soft hover:bg-block-soft text-block border border-block/40 text-xs font-semibold transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Unblock</span>
        </button>
      ),
    },
  ]

  // The backend's boolean is the source of truth; enforcement_mechanism is only
  // a descriptive label and can name a mechanism even while it is not enforcing.
  const isKernelEnforcing = data?.active_prevention_enabled === true

  return (
    <div className="space-y-6">
      <PageHeader
        title="Firewall"
        description="Addresses the engine decided to block, and whether that block reached the host firewall."
        badge={
          <StatusBadge
            status={
              isKernelEnforcing
                ? `Active (${data?.enforcement_mechanism || "None"})`
                : "Simulated: nothing is dropped"
            }
            type={isKernelEnforcing ? "active" : "simulated"}
          />
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={fetchRules}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rule-soft hover:bg-rule-soft text-ink text-xs font-medium transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-link" />
              <span>Refresh</span>
            </button>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-ink hover:bg-ink/85 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Block IP Address</span>
            </button>
          </div>
        }
      />

      {/* Enforcement Mechanism Guarantee Banner */}
      <div className="p-4 rounded-lg bg-surface border border-rule flex items-start gap-3">
        <Shield className="w-5 h-5 text-alert shrink-0 mt-0.5" />
        <div className="text-xs text-ink space-y-1">
          <div className="font-semibold text-ink flex items-center gap-2">
            <span>Is blocking real?</span>
            <span className="px-2 py-0.5 rounded bg-alert-soft text-alert text-[10px] font-mono">
              {isKernelEnforcing ? data?.enforcement_mechanism : "SIMULATION"}
            </span>
          </div>
          <p className="text-ink-muted leading-relaxed">
            {isKernelEnforcing
              ? "Active kernel mitigation is enabled. Dropped packets are rejected at the host network layer."
              : "All firewall drops recorded here are simulated within the DPI stream. They do NOT modify host Windows netsh or Linux iptables kernel tables. The system strictly separates simulated defensive actions from true OS-level packet drops."}
          </p>
        </div>
      </div>

      {/* Admin Authorization Key Bar */}
      <div className="p-4 rounded-lg bg-surface border border-rule flex flex-wrap items-center justify-between gap-4">
        <form onSubmit={handleSaveApiKey} className="flex items-center gap-3 flex-1 max-w-lg">
          <Key className="w-4 h-4 text-link shrink-0" />
          <input
            type="password"
            placeholder="Enter Admin API Key for block/unblock mutations..."
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            className="flex-1 px-3 py-1.5 rounded-lg bg-surface border border-rule text-xs text-ink placeholder-ink-faint focus:outline-none focus:border-link font-mono"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-rule-soft hover:bg-rule-soft text-ink text-xs font-medium"
          >
            Apply Key
          </button>
        </form>
        <span className="text-xs text-ink-muted font-mono">
          {adminApiKey ? "✓ Key Set (In Memory)" : "⚠ Authorization Required for Changes"}
        </span>
      </div>

      {/* Status Banners */}
      {actionMessage && (
        <div className="p-3 rounded-lg bg-allow-soft border border-allow/40 text-allow text-xs font-medium">
          {actionMessage}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-block-soft border border-block/40 text-block text-xs font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Fetching active firewall rules from backend..." />
      ) : (
        <DataTable
          columns={columns}
          data={rules}
          emptyMessage="No active firewall block rules are currently configured."
        />
      )}

      {/* Add Block Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4">
          <div className="bg-surface border border-rule rounded-md max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-alert" />
              Configure Firewall Drop Rule
            </h3>
            <p className="text-xs text-ink-muted">
              Drop inbound/outbound packets for the designated IP address. Requires administrative authorization.
            </p>

            <form onSubmit={handleAddBlock} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-ink block mb-1">
                  Target IP Address (IPv4 or IPv6)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 198.51.100.44"
                  value={newIp}
                  onChange={(e) => setNewIp(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface border border-rule text-xs text-ink focus:outline-none focus:border-link font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-ink block mb-1">
                  Block Duration (Seconds)
                </label>
                <input
                  type="number"
                  min="10"
                  max="86400"
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-surface border border-rule text-xs text-ink focus:outline-none focus:border-link font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-ink block mb-1">
                  Justification / Incident Note
                </label>
                <input
                  type="text"
                  placeholder="e.g. Hostile SYN Flood source"
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface border border-rule text-xs text-ink focus:outline-none focus:border-link"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-rule">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-rule-soft text-ink text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-block hover:bg-block/90 text-white text-xs font-semibold"
                >
                  Apply Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Unblock Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={!!targetUnblock}
        title="Confirm Firewall Rule Removal"
        message={`Are you sure you want to remove the block rule for ${targetUnblock?.ip_address}? Inbound and outbound packets from this IP will be re-allowed.`}
        confirmText="Remove Rule"
        isDestructive={true}
        onConfirm={handleConfirmUnblock}
        onCancel={() => setTargetUnblock(null)}
      />
    </div>
  )
}
