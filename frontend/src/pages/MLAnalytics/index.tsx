import { useApiResource } from "../../hooks/useApiResource"
import { Cpu, Brain, Zap, Clock, AlertTriangle, RefreshCw } from "lucide-react"
import { PageHeader } from "../../components/common/PageHeader"
import { MetricCard } from "../../components/dashboard/MetricCard"
import { StatusBadge } from "../../components/common/StatusBadge"
import { LoadingState } from "../../components/common/LoadingState"
import { mlApi } from "../../services/api"
import type { MLStatusResponse } from "../../services/api/types"
import { formatNumber } from "../../utils/cn"

export const MLAnalyticsPage: React.FC = () => {
  const {
    data: mlStatus,
    loading,
    error,
    reload: fetchMlStatus,
  } = useApiResource<MLStatusResponse>(() => mlApi.getStatus(), "Failed to load ML runtime status from backend API")

  const metrics = mlStatus?.metrics

  return (
    <div className="space-y-6">
      <PageHeader
        title="ML detection"
        description="A random-forest classifier labels known attack shapes; an isolation forest flags traffic that looks unusual."
        badge={
          <StatusBadge
            status={
              mlStatus?.enabled
                ? mlStatus.random_forest_loaded && mlStatus.isolation_forest_loaded
                  ? "Both models loaded"
                  : "Partial Models Loaded"
                : "ML Disabled"
            }
            type={mlStatus?.enabled ? "operational" : "warning"}
          />
        }
        actions={
          <button
            onClick={fetchMlStatus}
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
        <LoadingState message="Loading model results…" />
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Inference Latency"
              value={
                metrics?.avg_inference_latency_ms !== undefined
                  ? `${metrics.avg_inference_latency_ms.toFixed(2)} ms`
                  : "N/A"
              }
              subtitle="Non-blocking asynchronous worker"
              icon={Zap}
              variant="cyan"
            />
            <MetricCard
              title="Jobs Processed"
              value={metrics ? formatNumber(metrics.jobs_processed) : "0"}
              subtitle={`Submitted: ${metrics ? formatNumber(metrics.jobs_submitted) : 0}`}
              icon={Cpu}
              variant="blue"
            />
            <MetricCard
              title="Queue Drops"
              value={metrics ? formatNumber(metrics.queue_drops) : "0"}
              subtitle={`Current depth: ${mlStatus?.queue_depth ?? 0} / ${mlStatus?.queue_capacity ?? 1000}`}
              icon={Clock}
              variant={metrics?.queue_drops ? "rose" : "emerald"}
            />
            <MetricCard
              title="Inference Failures"
              value={metrics ? formatNumber(metrics.inference_failures) : "0"}
              subtitle="Worker process exceptions"
              icon={AlertTriangle}
              variant={metrics?.inference_failures ? "rose" : "neutral"}
            />
          </div>

          {/* Model Status Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Random Forest Classifier */}
            <div className="p-5 rounded-lg bg-surface border border-rule space-y-4">
              <div className="flex items-center justify-between border-b border-rule pb-3">
                <div className="flex items-center gap-2.5">
                  <Brain className="w-5 h-5 text-link" />
                  <div>
                    <h3 className="text-sm font-bold text-ink">Supervised Attack Classifier</h3>
                    <span className="text-xs text-ink-muted">Random Forest (100 estimators, 42 features)</span>
                  </div>
                </div>
                <StatusBadge
                  status={mlStatus?.random_forest_loaded ? "Loaded" : "Not loaded"}
                  type={mlStatus?.random_forest_loaded ? "operational" : "warning"}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded bg-surface border border-rule">
                  <span className="text-ink-muted block">Classifications</span>
                  <span className="text-base font-bold font-mono text-link">
                    {formatNumber(metrics?.rf_classifications ?? 0)}
                  </span>
                </div>
                <div className="p-3 rounded bg-surface border border-rule">
                  <span className="text-ink-muted block">Target Attacks</span>
                  <span className="text-ink font-mono">DDoS, Scan, Injections</span>
                </div>
              </div>
            </div>

            {/* Isolation Forest Anomaly Detector */}
            <div className="p-5 rounded-lg bg-surface border border-rule space-y-4">
              <div className="flex items-center justify-between border-b border-rule pb-3">
                <div className="flex items-center gap-2.5">
                  <Zap className="w-5 h-5 text-alert" />
                  <div>
                    <h3 className="text-sm font-bold text-ink">Unsupervised Anomaly Detector</h3>
                    <span className="text-xs text-ink-muted">Isolation Forest (Contamination: 0.01)</span>
                  </div>
                </div>
                <StatusBadge
                  status={mlStatus?.isolation_forest_loaded ? "Loaded" : "Not loaded"}
                  type={mlStatus?.isolation_forest_loaded ? "operational" : "warning"}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded bg-surface border border-rule">
                  <span className="text-ink-muted block">Anomalies Detected</span>
                  <span className="text-base font-bold font-mono text-alert">
                    {formatNumber(metrics?.if_anomalies ?? 0)}
                  </span>
                </div>
                <div className="p-3 rounded bg-surface border border-rule">
                  <span className="text-ink-muted block">Detection Profile</span>
                  <span className="text-ink font-mono">Statistical Outliers</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
