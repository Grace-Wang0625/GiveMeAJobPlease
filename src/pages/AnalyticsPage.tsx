import { useMemo, useState } from 'react';
import { getAnalyticsRangeForPreset } from '../analytics/dateRange';
import { getAnalyticsMetrics } from '../analytics/metrics';
import { ANALYTICS_RANGE_CONFIG } from '../analytics/rangeConfig';
import { getWeeklyActivityBoardMetrics } from '../analytics/weeklyBoard';
import type { AnalyticsRangePreset } from '../analytics/types';
import type { Job } from '../types/job';
import { AnalyticsEmptyState } from '../components/analytics/AnalyticsEmptyState';
import { AnalyticsOverview } from '../components/analytics/AnalyticsOverview';
import { WeeklyActivityBoard } from '../components/analytics/WeeklyActivityBoard';

type AnalyticsPageProps = {
  jobs: Job[];
  now: Date;
};

const rangeOptions: AnalyticsRangePreset[] = ['all', 'week', 'month'];

export function AnalyticsPage({ jobs, now }: AnalyticsPageProps) {
  const [rangePreset, setRangePreset] = useState<AnalyticsRangePreset>('all');
  const range = useMemo(() => getAnalyticsRangeForPreset(rangePreset, now), [now, rangePreset]);
  const overviewMetrics = useMemo(() => getAnalyticsMetrics(jobs, range), [jobs, range]);
  const weeklyBoardMetrics = useMemo(() => getWeeklyActivityBoardMetrics(jobs, now), [jobs, now]);

  return (
    <main className="mx-auto max-w-7xl px-8 py-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">只读分析</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">求职分析</h1>
        </div>
        <div className="flex rounded-md border border-slate-200 bg-white p-1 shadow-sm">
          {rangeOptions.map((option) => (
            <button
              key={option}
              className={`rounded px-3 py-1.5 text-sm font-semibold ${
                rangePreset === option
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
              type="button"
              onClick={() => setRangePreset(option)}
            >
              {ANALYTICS_RANGE_CONFIG[option].tabLabel}
            </button>
          ))}
        </div>
      </div>

      {jobs.length === 0 ? (
        <AnalyticsEmptyState />
      ) : (
        <div className="space-y-5">
          <AnalyticsOverview metrics={overviewMetrics} rangePreset={rangePreset} />
          <WeeklyActivityBoard metrics={weeklyBoardMetrics} />
        </div>
      )}
    </main>
  );
}
