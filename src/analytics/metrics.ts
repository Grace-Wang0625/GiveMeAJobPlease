import type { Job } from '../types/job';
import { mapProcessEventToAnalyticsStage } from './stageMapping';
import {
  interviewAnalyticsStages,
  type AnalyticsMetrics,
  type AnalyticsDateRange,
  type WeeklyMetrics,
} from './types';

export function getAnalyticsMetrics(jobs: Job[], range?: AnalyticsDateRange): AnalyticsMetrics {
  const applicationJobs = new Set<string>();
  const assessmentJobs = new Set<string>();
  const interviewJobs = new Set<string>();
  const offerJobs = new Set<string>();
  let interviewSessionCount = 0;

  jobs.forEach((job) => {
    job.timeline
      .filter((event) => event.status !== 'cancelled')
      .forEach((event) => {
        const stage = mapProcessEventToAnalyticsStage(event);
        const eventTime = event.completedAt ?? event.occurredAt;

        if (!stage || !eventTime || !isTimeInRange(eventTime, range)) {
          return;
        }

        if (stage === 'application') {
          applicationJobs.add(job.id);
        }

        if (stage === 'assessment') {
          assessmentJobs.add(job.id);
        }

        if (interviewAnalyticsStages.includes(stage)) {
          interviewJobs.add(job.id);
          interviewSessionCount += 1;
        }

        if (stage === 'offer') {
          offerJobs.add(job.id);
        }
      });
  });

  return {
    applicationCount: applicationJobs.size,
    assessmentCount: assessmentJobs.size,
    interviewJobCount: interviewJobs.size,
    interviewSessionCount,
    offerCount: offerJobs.size,
  };
}

export function getWeeklyMetrics(jobs: Job[], weekRange: AnalyticsDateRange): WeeklyMetrics {
  return getAnalyticsMetrics(jobs, weekRange);
}

function isTimeInRange(value: string, range?: AnalyticsDateRange): boolean {
  if (!range) {
    return true;
  }

  const time = new Date(value).getTime();
  return time >= range.start.getTime() && time <= range.end.getTime();
}
