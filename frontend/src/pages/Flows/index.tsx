import { useState, useMemo } from "react"
import { useApiResource } from "../../hooks/useApiResource"
import { Search, RefreshCw } from "lucide-react"
import { PageHeader } from "../../components/common/PageHeader"
import { DataTable, type Column } from "../../components/tables/DataTable"
import { StatusBadge } from "../../components/common/StatusBadge"
import { LoadingState } from "../../components/common/LoadingState"
import { flowsApi } from "../../services/api"
import type { FlowItem } from "../../services/api/types"
import { formatBytes, formatNumber } from "../../utils/cn"

const PROTOCOLS = ["ALL", "TCP", "UDP", "ICMP"]

export const FlowsPage: React.FC = () => {
  const [search, setSearch] = useState("")
  const [selectedProtocol, setSelectedProtocol] = useState("ALL")
  const [onlyActive, setOnlyActive] = useState(false)

  const {
    data,
    loading,
    error,
    reload: fetchFlows,
  } = useApiResource(
    () =>
      flowsApi.getFlows({
        limit: 100,
        protocol: selectedProtocol !== "ALL" ? selectedProtocol : undefined,
        is_active: onlyActive ? true : undefined,
      }),
    "Failed to load flow records from backend API",
    `${selectedProtocol}|${onlyActive}`,
  )
  const flows = useMemo(() => data?.flows ?? [], [data])


  const filteredFlows = useMemo(() => {
    return flows.filter((flow) => {
      const matchSearch =
        !search ||
        flow.source_ip.includes(search.trim()) ||
        flow.destination_ip.includes(search.trim()) ||
        flow.application_protocol.toLowerCase().includes(search.toLowerCase())
      return matchSearch
    })
  }, [flows, search])

  const columns: Column<FlowItem>[] = [
    {
      header: "Flow ID",
      accessorKey: "flow_id",
      className: "w-20 font-mono text-ink-muted",
    },
    {
      header: "Protocol",
      cell: (f) => (
        <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface border border-rule text-link font-semibold">
          {f.protocol}
        </span>
      ),
    },
    {
      header: "Source (L3/L4)",
      cell: (f) => (
        <span className="font-mono text-ink">
          {f.source_ip}:{f.source_port}
        </span>
      ),
    },
    {
      header: "Destination (L3/L4)",
      cell: (f) => (
        <span className="font-mono text-ink">
          {f.destination_ip}:{f.destination_port}
        </span>
      ),
    },
    {
      header: "L7 Service",
      accessorKey: "application_protocol",
      className: "font-semibold text-ink",
    },
    {
      header: "TCP State",
      accessorKey: "tcp_state",
      className: "font-mono text-xs text-ink-muted",
    },
    {
      header: "Packets",
      cell: (f) => <span className="font-mono">{formatNumber(f.total_packets)}</span>,
    },
    {
      header: "Volume",
      cell: (f) => <span className="font-mono text-ink-muted">{formatBytes(f.total_bytes)}</span>,
    },
    {
      header: "Duration",
      cell: (f) => <span className="font-mono text-ink-muted">{f.duration_seconds.toFixed(1)}s</span>,
    },
    {
      header: "Status",
      cell: (f) => (
        <StatusBadge
          status={f.is_active ? "Active" : "Closed"}
          type={f.is_active ? "active" : "neutral"}
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Flows"
        description="One row per connection: who talked to whom, on which port, and how much."
        badge={
          <StatusBadge
            status={`${filteredFlows.length} Flows`}
            type="operational"
          />
        }
        actions={
          <button
            onClick={fetchFlows}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rule-soft hover:bg-rule-soft text-ink text-xs font-medium transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-link" />
            <span>Refresh</span>
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="p-4 rounded-lg bg-surface border border-rule flex flex-wrap gap-4 items-center justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by IP or protocol..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-1.5 rounded-lg bg-surface border border-rule text-xs text-ink placeholder-ink-faint focus:outline-none focus:border-link font-mono"
            />
          </div>

          <select
            value={selectedProtocol}
            onChange={(e) => {
              setSelectedProtocol(e.target.value)
            }}
            className="px-3 py-1.5 rounded-lg bg-surface border border-rule text-xs text-ink focus:outline-none focus:border-link"
          >
            {PROTOCOLS.map((p) => (
              <option key={p} value={p}>
                Protocol: {p}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => {
                setOnlyActive(e.target.checked)
              }}
              className="rounded bg-surface border-rule text-link focus:ring-0"
            />
            <span>Active flows only</span>
          </label>
        </div>

        <div className="text-xs font-mono text-ink-muted">
          Showing {filteredFlows.length} flows
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-block-soft border border-block/40 text-block text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Fetching flows from FastAPI backend..." />
      ) : (
        <DataTable
          columns={columns}
          data={filteredFlows}
          emptyMessage="No connection flows matching filter criteria."
        />
      )}
    </div>
  )
}
