import type { Job } from '../types/job';
import { getCurrentWeekRange } from './dateRange';
import { mapProcessEventToAnalyticsStage } from './stageMapping';
import { interviewAnalyticsStages, type AnalyticsDateRange } from './types';

export type WeeklyActivityBoardMetrics = {
  assessmentEventCount: number;
  interviewCompanyCount: number;
  newApplicationCompanyCount: number;
  newApplicationJobCount: number;
};

export function getWeeklyActivityBoardMetrics(jobs: Job[], now: Date): WeeklyActivityBoardMetrics {
  const range = getCurrentWeekRange(now);
  const newApplicationJobIds = new Set<string>();
  const newApplicationCompanies = new Set<string>();
  const interviewCompanies = new Set<string>();
  let assessmentEventCount = 0;

  jobs.forEach((job) => {
    job.timeline
      .filter((event) => event.status !== 'cancelled')
      .forEach((event) => {
        const stage = mapProcessEventToAnalyticsStage(event);
        const businessTime = event.completedAt ?? event.occurredAt;

        if (!stage || !businessTime || !isTimeInRange(businessTime, range)) {
          return;
        }

        if (stage === 'application') {
          newApplicationJobIds.add(job.id);
          addCompany(newApplicationCompanies, job);
        }

        if (stage === 'assessment') {
          assessmentEventCount += 1;
        }

        if (interviewAnalyticsStages.includes(stage)) {
          addCompany(interviewCompanies, job);
        }
      });
  });

  return {
    assessmentEventCount,
    interviewCompanyCount: interviewCompanies.size,
    newApplicationCompanyCount: newApplicationCompanies.size,
    newApplicationJobCount: newApplicationJobIds.size,
  };
}

function addCompany(companies: Set<string>, job: Job): void {
  const company = job.company.trim() || job.id;
  companies.add(company.toLocaleLowerCase());
}

function isTimeInRange(value: string, range: AnalyticsDateRange): boolean {
  const time = new Date(value).getTime();

  if (Number.isNaN(time)) {
    return false;
  }

  return time >= range.start.getTime() && time <= range.end.getTime();
}
