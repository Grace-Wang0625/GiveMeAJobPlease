import type { AnalyticsDateRange, AnalyticsRangePreset } from './types';

export function getCurrentWeekRange(now: Date, timezone?: string): AnalyticsDateRange {
  void timezone;

  const start = new Date(now);
  const day = start.getDay();
  const daysSinceMonday = day === 0 ? 6 : day - 1;

  start.setDate(start.getDate() - daysSinceMonday);
  start.setHours(0, 0, 0, 0);

  return { start, end: now };
}

export function getCurrentMonthRange(now: Date): AnalyticsDateRange {
  const start = new Date(now);
  start.setDate(1);
  start.setHours(0, 0, 0, 0);

  return { start, end: now };
}

export function getAnalyticsRangeForPreset(preset: AnalyticsRangePreset, now: Date): AnalyticsDateRange | undefined {
  if (preset === 'week') {
    return getCurrentWeekRange(now);
  }

  if (preset === 'month') {
    return getCurrentMonthRange(now);
  }

  return undefined;
}
