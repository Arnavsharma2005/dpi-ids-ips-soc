import { VerdictBadge } from "../../components/common/VerdictBadge"
import { useApiResource } from "../../hooks/useApiResource"
import { humanizeCategory } from "../../utils/format"
import { useState, useMemo } from "react"
import { Search, Download, RefreshCw } from "lucide-react"
import { PageHeader } from "../../components/common/PageHeader"
import { DataTable, type Column } from "../../components/tables/DataTable"
import { SeverityBadge } from "../../components/common/SeverityBadge"
import { AlertDetailsModal } from "../../components/dashboard/AlertDetailsModal"
import { LoadingState } from "../../components/common/LoadingState"
import { alertsApi } from "../../services/api"
import type { AlertItem } from "../../services/api/types"
import { useSecurityContext } from "../../context/useSecurityContext"

const CATEGORIES = [
  "ALL",
  "PORT_SCAN",
  "SYN_FLOOD",
  "SQL_INJECTION",
  "XSS",
  "PATH_TRAVERSAL",
  "COMMAND_INJECTION",
  "DNS_TUNNELING",
  "MALICIOUS_IP",
  "MALICIOUS_DOMAIN",
  "ML_CLASSIFICATION",
  "ML_ANOMALY",
]

const SEVERITIES = ["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"]

export const AlertsPage: React.FC = () => {
  const [searchIp, setSearchIp] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("ALL")
  const [selectedSeverity, setSelectedSeverity] = useState("ALL")
  const [selectedAlert, setSelectedAlert] = useState<AlertItem | null>(null)
  const { liveAlerts } = useSecurityContext()

  // Category and severity refetch on change; the IP box is applied on Refresh
  // (and filtered client-side as you type), as before.
  const {
    data,
    loading,
    error,
    reload: fetchAlerts,
  } = useApiResource(
    () =>
      alertsApi.getAlerts({
        limit: 100,
        category: selectedCategory !== "ALL" ? selectedCategory : undefined,
        severity: selectedSeverity !== "ALL" ? selectedSeverity : undefined,
        source_ip: searchIp.trim() || undefined,
      }),
    "Failed to load security alerts from backend API",
    `${selectedCategory}|${selectedSeverity}`,
  )
  const alerts = useMemo(() => data?.alerts ?? [], [data])

  // Merge live incoming alerts
  const combinedAlerts = useMemo(() => {
    const list = [...liveAlerts, ...alerts]
    const map = new Map<number, AlertItem>()
    list.forEach((a) => {
      if (!map.has(a.alert_id)) map.set(a.alert_id, a)
    })
    return Array.from(map.values())
  }, [liveAlerts, alerts])

  const filteredAlerts = useMemo(() => {
    return combinedAlerts.filter((item) => {
      const matchIp =
        !searchIp ||
        item.source_ip.includes(searchIp.trim()) ||
        item.destination_ip.includes(searchIp.trim())
      const matchCat = selectedCategory === "ALL" || item.category === selectedCategory
      const matchSev = selectedSeverity === "ALL" || item.severity === selectedSeverity
      return matchIp && matchCat && matchSev
    })
  }, [combinedAlerts, searchIp, selectedCategory, selectedSeverity])

  const handleExportJson = () => {
    const jsonStr = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(filteredAlerts, null, 2)
    )}`
    const downloadAnchor = document.createElement("a")
    downloadAnchor.setAttribute("href", jsonStr)
    downloadAnchor.setAttribute("download", `security_alerts_${Date.now()}.json`)
    document.body.appendChild(downloadAnchor)
    downloadAnchor.click()
    downloadAnchor.remove()
  }

  const columns: Column<AlertItem>[] = [
    {
      header: "Alert ID",
      accessorKey: "alert_id",
      className: "w-20 font-mono text-ink-muted",
    },
    {
      header: "Timestamp",
      accessorKey: "datetime_str",
      className: "w-28 font-mono text-ink-muted text-xs",
    },
    {
      header: "Severity",
      cell: (item) => <SeverityBadge severity={item.severity as "CRITICAL" | "HIGH" | "MEDIUM" | "LOW"} />,
    },
    {
      header: "Category",
      cell: (item) => humanizeCategory(item.category),
      className: "text-ink",
    },
    {
      header: "Source IP",
      accessorKey: "source_ip",
      className: "font-mono text-ink",
    },
    {
      header: "Destination",
      cell: (item) => (
        <span className="font-mono text-ink">
          {item.destination_ip}:{item.destination_port || "-"}
        </span>
      ),
    },
    {
      header: "Protocol",
      accessorKey: "protocol",
      className: "font-mono text-ink-muted",
    },
    {
      header: "Action",
      cell: (item) => <VerdictBadge verdict={item.action} />,
    },
    {
      header: "Inspect",
      cell: (item) => (
        <button
          onClick={() => setSelectedAlert(item)}
          className="px-2.5 py-1 rounded bg-rule-soft hover:bg-rule-soft text-link hover:text-link text-xs font-medium transition-colors"
        >
          Details
        </button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alerts"
        description="Every signature and model hit, newest first. Filter by address, severity or category."
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={fetchAlerts}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rule-soft hover:bg-rule-soft text-ink text-xs font-medium transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-link" />
              <span>Refresh</span>
            </button>
            <button
              onClick={handleExportJson}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rule-soft hover:bg-rule-soft text-ink text-xs font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-ink-muted" />
              <span>Export JSON</span>
            </button>
          </div>
        }
      />

      {/* Filter Controls */}
      <div className="p-4 rounded-lg bg-surface border border-rule flex flex-wrap gap-4 items-center justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search by IP */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Filter by IP address..."
              value={searchIp}
              onChange={(e) => setSearchIp(e.target.value)}
              className="pl-9 pr-3 py-1.5 rounded-lg bg-surface border border-rule text-xs text-ink placeholder-ink-faint focus:outline-none focus:border-link font-mono"
            />
          </div>

          {/* Severity Dropdown */}
          <select
            value={selectedSeverity}
            onChange={(e) => setSelectedSeverity(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-surface border border-rule text-xs text-ink focus:outline-none focus:border-link"
          >
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>
                Severity: {s}
              </option>
            ))}
          </select>

          {/* Category Dropdown */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-surface border border-rule text-xs text-ink focus:outline-none focus:border-link"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                Category: {c.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs font-mono text-ink-muted">
          Showing {filteredAlerts.length} matching alerts
        </div>
      </div>

      {/* Error Notice */}
      {error && (
        <div className="p-3 rounded-lg bg-block-soft border border-block/40 text-block text-xs">
          {error}
        </div>
      )}

      {/* Table */}
      {loading ? (
        <LoadingState message="Fetching live alerts from FastAPI backend..." />
      ) : (
        <DataTable
          columns={columns}
          data={filteredAlerts}
          emptyMessage="No security alerts matched the selected filters."
        />
      )}

      {/* Detail Modal */}
      <AlertDetailsModal
        alert={selectedAlert as any}
        onClose={() => setSelectedAlert(null)}
      />
    </div>
  )
}
