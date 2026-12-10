import { useApiResource } from "../../hooks/useApiResource"
import { RefreshCw } from "lucide-react"
import { PageHeader } from "../../components/common/PageHeader"
import { MetricCard } from "../../components/dashboard/MetricCard"
import { ChartCard } from "../../components/dashboard/ChartCard"
import { StatusBadge } from "../../components/common/StatusBadge"
import { LoadingState } from "../../components/common/LoadingState"
import { mlApi } from "../../services/api"
import type { MLModelDetails, MLStatusResponse } from "../../services/api/types"
import { formatNumber } from "../../utils/cn"

/** "100 trees, 40 features": only the facts the backend read from the model. */
function describeModel(m: MLModelDetails | null | undefined): string {
  if (!m) return "Not loaded"
  const parts = [
    m.n_estimators != null ? `${m.n_estimators} trees` : null,
    m.n_features != null ? `${m.n_features} flow features` : null,
    m.contamination != null ? `expects ${Math.round(m.contamination * 100)}% of traffic to be outliers` : null,
  ].filter(Boolean)
  return parts.length ? parts.join(", ") : m.algorithm
}

interface ModelSectionProps {
  title: string
  loaded: boolean
  details: MLModelDetails | null | undefined
  count: number
  countLabel: string
  children?: React.ReactNode
}

const ModelSection: React.FC<ModelSectionProps> = ({ title, loaded, details, count, countLabel, children }) => (
  <ChartCard
    title={title}
    subtitle={describeModel(details)}
    action={<StatusBadge status={loaded ? "Loaded" : "Not loaded"} type={loaded ? "operational" : "warning"} />}
  >
    <dl className="space-y-3 text-[13px]">
      <div>
        <dt className="text-ink-muted">{countLabel}</dt>
        <dd className="figure text-2xl text-ink">{formatNumber(count)}</dd>
      </div>
      {children}
    </dl>
  </ChartCard>
)

export const MLAnalyticsPage: React.FC = () => {
  const {
    data: mlStatus,
    loading,
    error,
    reload: fetchMlStatus,
  } = useApiResource<MLStatusResponse>(() => mlApi.getStatus(), "Failed to load ML runtime status from backend API")

  const metrics = mlStatus?.metrics
  const submitted = metrics?.jobs_submitted ?? 0
  const classes = mlStatus?.random_forest?.class_names ?? []
  const attackClasses = classes.filter((c) => c.toUpperCase() !== "BENIGN")

  const badge = !mlStatus?.enabled
    ? "ML disabled"
    : mlStatus.random_forest_loaded && mlStatus.isolation_forest_loaded
      ? "Both models loaded"
      : "One model loaded"

  return (
    <div className="space-y-6">
      <PageHeader
        title="ML detection"
        description="A random-forest classifier labels known attack shapes; an isolation forest flags traffic that looks unusual."
        badge={<StatusBadge status={badge} type={mlStatus?.enabled ? "operational" : "warning"} />}
        actions={
          <button onClick={fetchMlStatus} className="btn-secondary">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        }
      />

      {error && (
        <div className="p-3 rounded-lg bg-block-soft border border-block/40 text-block text-xs">{error}</div>
      )}

      {loading ? (
        <LoadingState message="Loading model results…" />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Flow checks run"
              value={formatNumber(metrics?.jobs_processed ?? 0)}
              subtitle={`${formatNumber(submitted)} queued. Long flows are checked again as they grow.`}
            />
            <MetricCard
              title="Average scoring time"
              value={`${(metrics?.avg_inference_latency_ms ?? 0).toFixed(2)} ms`}
              subtitle="Runs off the packet path, so capture never waits"
            />
            <MetricCard
              title="Dropped from queue"
              value={formatNumber(metrics?.queue_drops ?? 0)}
              subtitle={`${mlStatus?.queue_depth ?? 0} of ${formatNumber(mlStatus?.queue_capacity ?? 0)} queue slots in use`}
              variant={metrics?.queue_drops ? "critical" : "default"}
            />
            <MetricCard
              title="Scoring errors"
              value={formatNumber(metrics?.inference_failures ?? 0)}
              subtitle="Checks that raised an error"
              variant={metrics?.inference_failures ? "critical" : "default"}
            />
          </div>

          {submitted === 0 && (
            <p className="text-[13px] text-ink-muted">
              No flow has been checked yet. A flow goes to the models once it has enough packets and duration, or when
              its TCP connection closes, so very short captures may never reach them.
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ModelSection
              title="Attack classifier (random forest)"
              loaded={!!mlStatus?.random_forest_loaded}
              details={mlStatus?.random_forest}
              count={metrics?.rf_classifications ?? 0}
              countLabel="Checks that labelled a flow as an attack"
            >
              {attackClasses.length > 0 && (
                <div>
                  <dt className="text-ink-muted">Attack types it was trained on</dt>
                  <dd className="text-ink">{attackClasses.join(", ")}</dd>
                </div>
              )}
            </ModelSection>
            <ModelSection
              title="Anomaly detector (isolation forest)"
              loaded={!!mlStatus?.isolation_forest_loaded}
              details={mlStatus?.isolation_forest}
              count={metrics?.if_anomalies ?? 0}
              countLabel="Checks that flagged a flow as unusual"
            >
              <div>
                <dt className="text-ink-muted">What it looks for</dt>
                <dd className="text-ink">Flows whose features sit far from the traffic it was trained on. It has no attack labels.</dd>
              </div>
            </ModelSection>
          </div>
        </>
      )}
    </div>
  )
}
