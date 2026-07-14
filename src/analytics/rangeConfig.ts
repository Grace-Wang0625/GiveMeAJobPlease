import type { AnalyticsMetrics, AnalyticsRangePreset } from './types';

export const ANALYTICS_RANGE_CONFIG: Record<
  AnalyticsRangePreset,
  {
    description: string;
    metricPrefix: string;
    sectionTitle: string;
    tabLabel: string;
  }
> = {
  all: {
    description: '按全部招聘流程中的业务时间统计。',
    metricPrefix: '累计',
    sectionTitle: '整体概览',
    tabLabel: '全部记录',
  },
  week: {
    description: '按本周招聘流程中的业务时间统计。',
    metricPrefix: '本周',
    sectionTitle: '本周概览',
    tabLabel: '本周',
  },
  month: {
    description: '按本月招聘流程中的业务时间统计。',
    metricPrefix: '本月',
    sectionTitle: '本月概览',
    tabLabel: '本月',
  },
};

export function getAnalyticsOverviewDescription(rangePreset: AnalyticsRangePreset): string {
  return ANALYTICS_RANGE_CONFIG[rangePreset].description;
}

export function buildOverviewMetricItems(metrics: AnalyticsMetrics, rangePreset: AnalyticsRangePreset) {
  const { metricPrefix } = ANALYTICS_RANGE_CONFIG[rangePreset];
  const applicationLabel = rangePreset === 'all' ? `${metricPrefix}投递` : `${metricPrefix}新增投递`;

  return [
    { colorKey: 'application', label: applicationLabel, value: metrics.applicationCount },
    { colorKey: 'assessment', label: `${metricPrefix}笔试 / OA`, value: metrics.assessmentCount },
    { colorKey: 'interview', label: `${metricPrefix}面试岗位`, value: metrics.interviewJobCount },
    { colorKey: 'interview', label: `${metricPrefix}面试场次`, value: metrics.interviewSessionCount },
    { colorKey: 'offer', label: `${metricPrefix} Offer`, value: metrics.offerCount },
  ] as const;
}
