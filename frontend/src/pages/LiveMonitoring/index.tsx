import { useState, useEffect, useEffectEvent } from "react"
import { Activity, Radio, Cpu, Network, Play, Pause, RefreshCw } from "lucide-react"
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from "recharts"
import { PageHeader } from "../../components/common/PageHeader"
import { MetricCard } from "../../components/dashboard/MetricCard"
import { ChartCard } from "../../components/dashboard/ChartCard"
import { statsApi } from "../../services/api"
import type { StatisticsResponse, TrafficUpdateEventData, WebSocketMessage } from "../../services/api/types"
import { wsManager } from "../../services/websocket"
import { useApiResource } from "../../hooks/useApiResource"
import { useSecurityContext } from "../../context/useSecurityContext"
import { formatBytes, formatNumber } from "../../utils/cn"

/** "2026-12-10T05:49:32.459Z" -> "05:49:32" in the viewer's zone, 24-hour, any locale. */
function formatClock(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "–"
  return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })
}

interface TimelinePoint {
  time: string
  pps: number
  kbps: number
  flows: number
}

export const LiveMonitoringPage: React.FC = () => {
  const [isPaused, setIsPaused] = useState(false)
  const [timeline, setTimeline] = useState<TimelinePoint[]>([])
  const { latestTraffic } = useSecurityContext()
  const { data: stats, reload: fetchStats } = useApiResource<StatisticsResponse>(
    () => statsApi.getStatistics(),
    "Failed to load statistics from backend API",
  )

  // One chart point per traffic_update, labelled with the server's own event
  // time. Reads isPaused at the moment each event arrives.
  const onTrafficUpdate = useEffectEvent((msg: WebSocketMessage) => {
    if (isPaused) return
    const data = msg.data as unknown as TrafficUpdateEventData
    const point: TimelinePoint = {
      time: formatClock(msg.timestamp),
      pps: Math.round(data.packets_per_sec),
      kbps: Math.round((data.bytes_per_sec * 8) / 1024),
      flows: data.active_flows,
    }
    setTimeline((prev) => [...prev, point].slice(-20))
  })

  useEffect(() => wsManager.subscribe("traffic_update", onTrafficUpdate), [])

  const pps = latestTraffic?.packets_per_sec ?? stats?.packets_per_sec ?? 0
  const bps = latestTraffic?.bytes_per_sec ?? stats?.bytes_per_sec ?? 0
  const activeFlows = latestTraffic?.active_flows ?? stats?.active_flows ?? 0
  const activeWorkers = latestTraffic?.active_workers ?? stats?.active_workers ?? 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live traffic"
        description="Throughput as the engine sees it, updated every second over the live feed."
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPaused(!isPaused)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rule-soft hover:bg-rule-soft text-ink text-xs font-medium transition-colors"
            >
              {isPaused ? (
                <>
                  <Play className="w-3.5 h-3.5 text-allow" />
                  <span>Resume Stream</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-alert" />
                  <span>Pause Stream</span>
                </>
              )}
            </button>
            <button
              onClick={fetchStats}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rule-soft hover:bg-rule-soft text-ink text-xs font-medium transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-link" />
              <span>Refresh Stats</span>
            </button>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Instantaneous Packet Rate"
          value={`${formatNumber(pps)} pkts/s`}
          subtitle="Real-time DPI ingestion buffer"
          icon={Radio}
          variant="cyan"
        />
        <MetricCard
          title="Network Bandwidth"
          value={`${formatBytes(bps)}/s`}
          subtitle={`Total: ${formatBytes(latestTraffic?.total_bytes ?? stats?.total_bytes_processed ?? 0)}`}
          icon={Activity}
          variant="blue"
        />
        <MetricCard
          title="Concurrent Active Flows"
          value={formatNumber(activeFlows)}
          subtitle="Bidirectional IP 5-tuple table"
          icon={Network}
          variant="emerald"
        />
        <MetricCard
          title="Worker Pipelines"
          value={activeWorkers}
          subtitle="Multithreaded packet workers"
          icon={Cpu}
          variant="amber"
        />
      </div>

      {/* Live Chart: Throughput */}
      <ChartCard
        title="Live Traffic Velocity (Packets & Bandwidth)"
        subtitle="Dynamic time-series updated over WebSocket"
      >
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={timeline.length > 0 ? timeline : [{ time: "0s", pps: 0, kbps: 0, flows: 0 }]}>
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#020617",
                  borderColor: "#1e293b",
                  borderRadius: "0.5rem",
                  fontSize: "12px",
                  color: "#f8fafc",
                }}
              />
              <Line
                type="monotone"
                dataKey="pps"
                name="Packets / Sec"
                stroke="#06b6d4"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="kbps"
                name="Bandwidth (Kbps)"
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  )
}
