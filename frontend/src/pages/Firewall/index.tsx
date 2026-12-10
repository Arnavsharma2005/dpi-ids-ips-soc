import { useState } from "react"
import { useApiResource } from "../../hooks/useApiResource"
import { Plus, Trash2, RefreshCw, Key } from "lucide-react"
import { PageHeader } from "../../components/common/PageHeader"
import { DataTable, type Column } from "../../components/tables/DataTable"
import { StatusBadge } from "../../components/common/StatusBadge"
import { ConfirmationDialog } from "../../components/common/ConfirmationDialog"
import { LoadingState } from "../../components/common/LoadingState"
import { firewallApi } from "../../services/api"
import type { FirewallRuleItem, FirewallRulesListResponse } from "../../services/api/types"
import { useSecurityContext } from "../../context/useSecurityContext"

/** Unix seconds -> "06:31:12" in the viewer's zone, 24-hour. */
function formatClock(epochSeconds: number): string {
  return new Date(epochSeconds * 1000).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
}

/** 60 -> "60 s", 300 -> "5 min", 7200 -> "2 h". */
function formatDuration(seconds: number): string {
  if (seconds < 120) return `${Math.round(seconds)} s`
  if (seconds < 7200) return `${Math.round(seconds / 60)} min`
  return `${Math.round(seconds / 3600)} h`
}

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
    setActionMessage("Key set for this session. It is kept in memory only and never saved in the browser.")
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
      setActionError(err?.message || "Could not lift the ban. Check that the admin key is correct.")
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
          reason: newReason.trim() || "Banned by an administrator",
        },
        adminApiKey || undefined
      )
      setActionMessage(res.message)
      setIsAddModalOpen(false)
      setNewIp("")
      reload()
    } catch (err: any) {
      setActionError(err?.message || "Could not add the ban. Check that the admin key is correct.")
    }
  }

  const rules = data?.rules || []

  // A ban's state says what happens to packets, so a simulated ban never reads as "blocking".
  const banState = (r: FirewallRuleItem) => {
    if (!r.is_active) return <StatusBadge status="Expired" type="neutral" />
    return r.is_simulated ? (
      <StatusBadge status="Active (simulated)" type="simulated" />
    ) : (
      <StatusBadge status="Blocking" type="blocked" />
    )
  }

  const columns: Column<FirewallRuleItem>[] = [
    {
      header: "Address",
      accessorKey: "ip_address",
      className: "font-mono text-ink",
    },
    {
      header: "Reason",
      accessorKey: "reason",
      className: "text-ink",
    },
    {
      header: "Where it applies",
      cell: (r) => (
        <span className="text-ink-muted">{r.is_simulated ? "Engine only (no host rule)" : "Host firewall"}</span>
      ),
    },
    {
      header: "State",
      cell: banState,
    },
    {
      header: "Length",
      cell: (r) => <span className="font-mono text-ink-muted">{formatDuration(r.duration_seconds)}</span>,
    },
    {
      header: "Ends",
      cell: (r) => <span className="font-mono text-ink-muted">{r.expires_at ? formatClock(r.expires_at) : "–"}</span>,
    },
    {
      header: "",
      cell: (r) => (
        <button onClick={() => setTargetUnblock(r)} className="btn-secondary">
          <Trash2 className="w-3.5 h-3.5" />
          <span>Lift ban</span>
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
        description="Addresses that are banned right now, and whether the ban reaches the host firewall."
        badge={
          <StatusBadge
            status={isKernelEnforcing ? "Blocking is on" : "Simulated: nothing is dropped"}
            type={isKernelEnforcing ? "active" : "simulated"}
          />
        }
        actions={
          <div className="flex items-center gap-2">
            <button onClick={fetchRules} className="btn-secondary">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
            <button onClick={() => setIsAddModalOpen(true)} className="btn-primary">
              <Plus className="w-3.5 h-3.5" />
              <span>Ban an address</span>
            </button>
          </div>
        }
      />

      <p className="max-w-3xl text-[13px] leading-relaxed text-ink-muted">
        {isKernelEnforcing
          ? `Blocking is on. Each ban is also written to the host firewall (${data?.enforcement_mechanism ?? "host firewall"}), so the address's packets are dropped.`
          : "Blocking is off. The engine still records each ban and treats the address as banned, but it writes no host firewall rule and every packet still goes through. Bans the engine issues end on their own, so this list is often empty."}
      </p>

      <form
        onSubmit={handleSaveApiKey}
        className="flex flex-wrap items-center gap-3 border-y border-rule py-3 text-[13px]"
      >
        <label htmlFor="admin-key" className="flex items-center gap-2 text-ink">
          <Key className="w-4 h-4 text-ink-muted" />
          Admin key
        </label>
        <input
          id="admin-key"
          type="password"
          placeholder="Needed to add or lift bans"
          value={keyInput}
          onChange={(e) => setKeyInput(e.target.value)}
          className="field w-72 font-mono"
        />
        <button type="submit" className="btn-secondary">
          Use key
        </button>
        <span className="text-ink-muted">
          {adminApiKey ? "Key set for this session only." : "No key set. You can view bans but not change them."}
        </span>
      </form>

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
        <LoadingState message="Loading bans…" />
      ) : (
        <DataTable
          columns={columns}
          data={rules}
          emptyMessage="No address is banned right now."
        />
      )}

      {/* Add Block Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4">
          <div className="bg-surface border border-rule rounded-md max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-ink">Ban an address</h3>
            <p className="text-xs text-ink-muted">
              The engine treats the address as banned until the ban ends. Needs the admin key.
            </p>

            <form onSubmit={handleAddBlock} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-ink block mb-1">
                  Address (IPv4 or IPv6)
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
                  Length in seconds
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
                  Reason (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Repeated SYN flood from this address"
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface border border-rule text-xs text-ink focus:outline-none focus:border-link"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-rule">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn-danger">
                  Ban address
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Unblock Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={!!targetUnblock}
        title={`Lift the ban on ${targetUnblock?.ip_address ?? "this address"}?`}
        message={
          targetUnblock?.is_simulated === false
            ? "Its host firewall rule is removed and its packets are allowed again."
            : "This ban was simulated, so no packets were being dropped. Lifting it only clears the record."
        }
        confirmText="Lift ban"
        isDestructive={true}
        onConfirm={handleConfirmUnblock}
        onCancel={() => setTargetUnblock(null)}
      />
    </div>
  )
}
