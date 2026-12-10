import { useState, useEffect, useEffectEvent } from "react"
import { Play, Pause, RefreshCw } from "lucide-react"
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts"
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

const POINTS_KEPT = 20

// Hex copies of the index.css tokens: recharts writes stroke/fill as SVG attributes.
const INK_MUTED = "#5a6572"
const RULE = "#c6cdd4"
const LINK = "#1f4e8c"

interface TimelinePoint {
  time: string
  /** Packets per second. */
  pps: number
  /** Kilobytes (1024 bytes) per second, the same unit as the Bandwidth figure. */
  kBps: number
}

const oneDecimal = (n: number) => Math.round(n * 10) / 10

interface SeriesChartProps {
  data: TimelinePoint[]
  dataKey: keyof Omit<TimelinePoint, "time">
  unit: string
}

/** One measure per chart, so each gets its own scale and the title names its unit. */
const SeriesChart: React.FC<SeriesChartProps> = ({ data, dataKey, unit }) => (
  <div className="h-44 w-full">
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={RULE} strokeDasharray="2 4" vertical={false} />
        <XAxis dataKey="time" stroke={INK_MUTED} fontSize={11} tickLine={false} minTickGap={24} />
        <YAxis stroke={INK_MUTED} fontSize={11} tickLine={false} width={44} allowDecimals={false} />
        <Tooltip
          formatter={(value) => [`${value} ${unit}`, null]}
          separator=""
          contentStyle={{ borderColor: RULE, borderRadius: 6, fontSize: 12 }}
          labelStyle={{ color: INK_MUTED }}
        />
        <Line type="monotone" dataKey={dataKey} stroke={LINK} strokeWidth={1.75} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </div>
)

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
      pps: oneDecimal(data.packets_per_sec),
      kBps: oneDecimal(data.bytes_per_sec / 1024),
    }
    setTimeline((prev) => [...prev, point].slice(-POINTS_KEPT))
  })

  useEffect(() => wsManager.subscribe("traffic_update", onTrafficUpdate), [])

  const pps = latestTraffic?.packets_per_sec ?? stats?.packets_per_sec ?? 0
  const bps = latestTraffic?.bytes_per_sec ?? stats?.bytes_per_sec ?? 0
  const activeFlows = latestTraffic?.active_flows ?? stats?.active_flows ?? 0
  const activeWorkers = latestTraffic?.active_workers ?? stats?.active_workers ?? 0
  const totalBytes = latestTraffic?.total_bytes ?? stats?.total_bytes_processed ?? 0

  const chartNote = isPaused
    ? "Paused. New updates are not added until you resume."
    : `One point per live update, about once a second. Shows the last ${POINTS_KEPT}.`

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live traffic"
        description="Throughput as the engine sees it, updated every second over the live feed."
        actions={
          <div className="flex items-center gap-2">
            <button onClick={() => setIsPaused(!isPaused)} className="btn-secondary">
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{isPaused ? "Resume chart" : "Pause chart"}</span>
            </button>
            <button onClick={fetchStats} className="btn-secondary">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard title="Packets per second" value={formatNumber(oneDecimal(pps))} subtitle="Arriving at the engine now" />
        <MetricCard title="Bandwidth" value={`${formatBytes(bps)}/s`} subtitle={`${formatBytes(totalBytes)} inspected since start`} />
        <MetricCard title="Active flows" value={formatNumber(activeFlows)} subtitle="Connections being tracked" />
        <MetricCard title="Inspection workers" value={formatNumber(activeWorkers)} subtitle="Threads parsing and inspecting" />
      </div>

      {timeline.length === 0 ? (
        <ChartCard title="Throughput over time" subtitle={chartNote}>
          <p className="py-10 text-center text-[13px] text-ink-muted">
            {isPaused ? "Paused before any update arrived." : "Waiting for the first update from the live feed."}
          </p>
        </ChartCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartCard title="Packets per second" subtitle={chartNote}>
            <SeriesChart data={timeline} dataKey="pps" unit="pkts/s" />
          </ChartCard>
          <ChartCard title="Bandwidth, KB per second" subtitle="Same updates, measured in kilobytes (1 KB = 1024 bytes).">
            <SeriesChart data={timeline} dataKey="kBps" unit="KB/s" />
          </ChartCard>
        </div>
      )}
    </div>
  )
}
