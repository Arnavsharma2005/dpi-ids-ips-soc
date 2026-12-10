import { useState, useEffect, useMemo } from "react"
import { Link } from "react-router-dom"

import { PageHeader } from "../../components/common/PageHeader"
import { MetricCard } from "../../components/dashboard/MetricCard"
import { ChartCard } from "../../components/dashboard/ChartCard"
import { DataTable, type Column } from "../../components/tables/DataTable"
import { SeverityBadge } from "../../components/common/SeverityBadge"
import { StatusBadge } from "../../components/common/StatusBadge"
import { AlertDetailsModal } from "../../components/dashboard/AlertDetailsModal"
import { VerdictBar } from "../../components/dashboard/VerdictBar"
import { DistributionList } from "../../components/dashboard/DistributionList"
import { statsApi, alertsApi } from "../../services/api"
import type { StatisticsResponse, AlertItem } from "../../services/api/types"
import { useSecurityContext } from "../../context/useSecurityContext"
import { formatNumber } from "../../utils/cn"
import { formatBytes, humanizeCategory } from "../../utils/format"

export const OverviewPage: React.FC = () => {
  const [stats, setStats] = useState<StatisticsResponse | null>(null)
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedAlert, setSelectedAlert] = useState<AlertItem | null>(null)
  const { latestTraffic, liveAlerts } = useSecurityContext()

  useEffect(() => {
    let isMounted = true

    const loadData = async () => {
      const [statsData, alertsData] = await Promise.allSettled([
        statsApi.getStatistics(),
        alertsApi.getAlerts({ limit: 10 }),
      ])
      if (!isMounted) return
      if (statsData.status === "fulfilled") {
        setStats(statsData.value)
        setLoadError(null)
      } else {
        setLoadError("The API did not answer. Check that the backend is running on port 8000.")
      }
      if (alertsData.status === "fulfilled") setAlerts(alertsData.value.alerts)
    }

    loadData()
    // Poll as a fallback for fields the live feed does not carry.
    const interval = setInterval(loadData, 5000)
    return () => {
      isMounted = false
      clearInterval(interval)
    }
  }, [])

  const displayAlerts = useMemo(() => {
    const seen = new Set<number>()
    const deduped: AlertItem[] = []
    for (const a of [...liveAlerts, ...alerts]) {
      if (a && a.alert_id && !seen.has(a.alert_id)) {
        seen.add(a.alert_id)
        deduped.push(a)
      }
    }
    return deduped.slice(0, 10)
  }, [liveAlerts, alerts])

  // Live feed first, REST as fallback; never placeholder numbers.
  const packets = latestTraffic?.total_packets ?? stats?.total_packets_processed ?? 0
  const bytes = latestTraffic?.total_bytes ?? stats?.total_bytes_processed ?? 0
  const pps = latestTraffic?.packets_per_sec ?? stats?.packets_per_sec ?? 0
  const activeFlows = latestTraffic?.active_flows ?? stats?.active_flows ?? 0
  const totalFlows = latestTraffic?.total_flows ?? stats?.total_flows ?? 0
  const totalAlerts = latestTraffic?.total_alerts ?? stats?.total_alerts ?? 0
  const enforcing = latestTraffic?.active_prevention ?? stats?.active_prevention ?? false
  const decisions = stats?.decisions_by_action

  const categoryKey = JSON.stringify(stats?.alerts_by_category ?? {})
  const categories = useMemo(
    () =>
      Object.entries(JSON.parse(categoryKey) as Record<string, number>).map(([name, value]) => ({
        label: humanizeCategory(name),
        value,
      })),
    [categoryKey],
  )
  const protocolKey = JSON.stringify(stats?.protocol_distribution ?? {})
  const protocols = useMemo(
    () =>
      Object.entries(JSON.parse(protocolKey) as Record<string, number>).map(([label, value]) => ({ label, value })),
    [protocolKey],
  )

  const alertColumns: Column<AlertItem>[] = [
    { header: "Time", cell: (a) => <span className="font-mono text-[12px] text-ink-muted">{a.datetime_str}</span> },
    { header: "Source", cell: (a) => <span className="font-mono text-[12px]">{a.source_ip}</span> },
    {
      header: "Target",
      cell: (a) => (
        <span className="font-mono text-[12px]">
          {a.destination_ip}
          {a.destination_port ? <span className="text-ink-muted">:{a.destination_port}</span> : null}
        </span>
      ),
    },
    { header: "What matched", cell: (a) => <span className="text-ink">{a.matched_rule}</span> },
    { header: "Severity", cell: (a) => <SeverityBadge severity={a.severity as "CRITICAL" | "HIGH" | "MEDIUM" | "LOW"} /> },
    {
      header: "Verdict",
      cell: (a) =>
        a.action === "BLOCK" && !enforcing ? (
          <StatusBadge status="Block (simulated)" type="simulated" />
        ) : (
          <StatusBadge status={a.action} />
        ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Overview"
        description={
          enforcing
            ? "Blocking is on: blocked packets are dropped at the host firewall."
            : "Blocking is off. The engine records what it would block, and every packet still goes through."
        }
      />

      {loadError && <p className="mb-6 border-l-2 border-block pl-3 text-[13px] text-block">{loadError}</p>}

      {/* The one loud element: every inspected packet, by final verdict. */}
      <section aria-labelledby="verdicts" className="mb-10">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <span className="figure text-[64px] text-ink">{formatNumber(packets)}</span>
          <h2 id="verdicts" className="text-[18px] font-medium text-ink">
            {packets === 1 ? "packet inspected" : "packets inspected"}
          </h2>
          <span className="text-[14px] text-ink-muted">{formatBytes(bytes)} of traffic</span>
        </div>
        <VerdictBar decisions={decisions} enforcing={enforcing} className="mt-4" />
      </section>

      <div className="mb-10 grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-4">
        <MetricCard title="Active flows" value={formatNumber(activeFlows)} subtitle={`${formatNumber(totalFlows)} seen in total`} />
        <MetricCard
          title="Alerts raised"
          value={formatNumber(totalAlerts)}
          variant={totalAlerts > 0 ? "warning" : "default"}
          subtitle={liveAlerts.length ? `${liveAlerts.length} since this page opened` : "None since this page opened"}
        />
        <MetricCard title="Packets per second" value={pps.toFixed(1)} subtitle={latestTraffic ? "Live feed, 1 s cadence" : "Polled every 5 s"} />
        <MetricCard
          title="Inspection workers"
          value={formatNumber(latestTraffic?.active_workers ?? stats?.active_workers ?? 0)}
          subtitle="Threads parsing and inspecting"
        />
      </div>

      <div className="mb-10 grid grid-cols-1 gap-10 lg:grid-cols-2">
        <ChartCard title="What the alerts were about" subtitle="Alerts by detection category">
          <DistributionList items={categories} unit="alert" emptyText="No alerts yet." />
        </ChartCard>
        <ChartCard title="Protocols seen" subtitle="Application protocol identified by deep inspection">
          <DistributionList items={protocols} unit="packet" emptyText="No protocols identified yet." />
        </ChartCard>
      </div>

      <ChartCard
        title="Latest alerts"
        subtitle="Newest first. Select a row to see the evidence."
        action={
          <Link to="/alerts" className="text-[13px] font-medium text-link underline-offset-2 hover:underline">
            All alerts
          </Link>
        }
      >
        <DataTable
          columns={alertColumns}
          data={displayAlerts}
          onRowClick={setSelectedAlert}
          emptyMessage="No alerts in the current window. Alerts appear here as soon as a signature or model fires."
        />
      </ChartCard>

      <AlertDetailsModal alert={selectedAlert as any} onClose={() => setSelectedAlert(null)} />
    </div>
  )
}
