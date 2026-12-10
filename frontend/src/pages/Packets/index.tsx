import { useApiResource } from "../../hooks/useApiResource"
import { useState } from "react"
import { ShieldCheck, AlertCircle, RefreshCw } from "lucide-react"
import { PageHeader } from "../../components/common/PageHeader"
import { DataTable, type Column } from "../../components/tables/DataTable"
import { StatusBadge } from "../../components/common/StatusBadge"
import { LoadingState } from "../../components/common/LoadingState"
import { packetsApi } from "../../services/api"
import type { PacketItem } from "../../services/api/types"

export const PacketsPage: React.FC = () => {
  const [selectedPacket, setSelectedPacket] = useState<PacketItem | null>(null)
  const {
    data,
    loading,
    error,
    reload: fetchPackets,
  } = useApiResource(() => packetsApi.getPackets({ limit: 50 }), "Failed to load recent packet metadata from backend API")
  const packets = data?.packets ?? []

  const columns: Column<PacketItem>[] = [
    {
      header: "Packet ID",
      accessorKey: "packet_id",
      className: "w-24 font-mono text-ink-muted",
    },
    {
      header: "Timestamp",
      accessorKey: "datetime_str",
      className: "w-24 font-mono text-ink-muted",
    },
    {
      header: "Network",
      accessorKey: "network_type",
      className: "font-semibold text-ink",
    },
    {
      header: "Source",
      cell: (p) => (
        <span className="font-mono text-ink">
          {p.source_ip}{p.source_port ? `:${p.source_port}` : ""}
        </span>
      ),
    },
    {
      header: "Destination",
      cell: (p) => (
        <span className="font-mono text-ink">
          {p.destination_ip}{p.destination_port ? `:${p.destination_port}` : ""}
        </span>
      ),
    },
    {
      header: "Transport / L7",
      cell: (p) => (
        <span className="text-xs font-mono text-link">
          {p.transport_type} {p.application_protocol ? `(${p.application_protocol})` : ""}
        </span>
      ),
    },
    {
      header: "Bytes",
      cell: (p) => <span className="font-mono text-ink-muted">{p.packet_length_bytes} B</span>,
    },
    {
      header: "Decision",
      cell: (p) => (
        <StatusBadge
          status={p.decision}
          type={p.decision === "ALLOW" ? "operational" : "blocked"}
        />
      ),
    },
    {
      header: "Inspect",
      cell: (p) => (
        <button
          onClick={() => setSelectedPacket(p)}
          className="px-2 py-0.5 rounded bg-rule-soft hover:bg-rule-soft text-link text-xs font-medium"
        >
          View
        </button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Packets"
        description="Header summaries of recent packets. Payloads are never stored or shown."
        actions={
          <button
            onClick={fetchPackets}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rule-soft hover:bg-rule-soft text-ink text-xs font-medium transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-link" />
            <span>Refresh</span>
          </button>
        }
      />

      {/* Security Privacy Notice */}
      <div className="p-3.5 rounded-lg bg-surface border border-rule flex items-start gap-3">
        <ShieldCheck className="w-4 h-4 text-allow shrink-0 mt-0.5" />
        <div className="text-xs text-ink-muted">
          <span className="font-semibold text-ink block mb-0.5">Payloads are not kept</span>
          In strict compliance with DPI data governance standards, raw payload payloads and cryptographic secrets are not transmitted across the REST API. Only bounded L3/L4/L7 metadata headers are visualized.
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-block-soft border border-block/40 text-block text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Fetching packet metadata from FastAPI backend..." />
      ) : (
        <DataTable
          columns={columns}
          data={packets}
          emptyMessage="No recent packet metadata captured in the ingestion queue."
        />
      )}

      {/* Selected Packet Header Inspector Modal */}
      {selectedPacket && (
        <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4">
          <div className="bg-surface border border-rule rounded-md max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-rule pb-3">
              <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-link" />
                Packet Metadata #{selectedPacket.packet_id}
              </h3>
              <button
                onClick={() => setSelectedPacket(null)}
                className="text-ink-muted hover:text-ink text-xs font-semibold px-2 py-1"
              >
                ✕ Close
              </button>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <div className="grid grid-cols-2 gap-2 bg-surface p-3 rounded-lg border border-rule">
                <div>
                  <span className="text-ink-muted block">Ingress Timestamp</span>
                  <span className="text-ink">{selectedPacket.datetime_str}</span>
                </div>
                <div>
                  <span className="text-ink-muted block">Network Protocol</span>
                  <span className="text-ink">{selectedPacket.network_type}</span>
                </div>
                <div>
                  <span className="text-ink-muted block">Source Address</span>
                  <span className="text-ink">{selectedPacket.source_ip}:{selectedPacket.source_port}</span>
                </div>
                <div>
                  <span className="text-ink-muted block">Destination Address</span>
                  <span className="text-ink">{selectedPacket.destination_ip}:{selectedPacket.destination_port}</span>
                </div>
                <div>
                  <span className="text-ink-muted block">Payload Length</span>
                  <span className="text-ink">{selectedPacket.packet_length_bytes} bytes</span>
                </div>
                <div>
                  <span className="text-ink-muted block">TCP Flags</span>
                  <span className="text-ink">{selectedPacket.flags || "None"}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedPacket(null)}
                className="px-4 py-1.5 rounded-lg bg-rule-soft text-ink text-xs font-medium"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
