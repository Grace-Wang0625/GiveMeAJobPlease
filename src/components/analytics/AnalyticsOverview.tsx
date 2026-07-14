import { ANALYTICS_METRIC_COLORS } from '../../analytics/colors';
import {
  ANALYTICS_RANGE_CONFIG,
  buildOverviewMetricItems,
  getAnalyticsOverviewDescription,
} from '../../analytics/rangeConfig';
import type { AnalyticsMetrics, AnalyticsRangePreset } from '../../analytics/types';

type AnalyticsOverviewProps = {
  metrics: AnalyticsMetrics;
  rangePreset: AnalyticsRangePreset;
};

export function AnalyticsOverview({ metrics, rangePreset }: AnalyticsOverviewProps) {
  const items = buildOverviewMetricItems(metrics, rangePreset);

  return (
    <section className="rounded-md border border-slate-200 bg-white p-5 shadow-panel">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-950">
            {ANALYTICS_RANGE_CONFIG[rangePreset].sectionTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{getAnalyticsOverviewDescription(rangePreset)}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {items.map((item) => (
          <div key={item.label} className="rounded-md border border-slate-200 bg-slate-50 p-4">
            <div
              className="mb-3 h-1.5 w-10 rounded-full"
              style={{ backgroundColor: ANALYTICS_METRIC_COLORS[item.colorKey].border }}
            />
            <p className="text-xs font-semibold text-slate-500">{item.label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{item.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
