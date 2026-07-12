import type { DisplayLifecycleStatus, Job, JobStatusFilter } from '../types/job';
import { differenceInDays } from './date';

export const INACTIVE_AFTER_DAYS = 90;

export function getDaysSinceLastActivity(job: Pick<Job, 'lastActivityAt'>, now: Date): number {
  return differenceInDays(job.lastActivityAt, now);
}

export function isJobInactive(job: Pick<Job, 'lifecycleStatus' | 'lastActivityAt'>, now: Date): boolean {
  return job.lifecycleStatus === 'active' && differenceInDays(job.lastActivityAt, now) > INACTIVE_AFTER_DAYS;
}

export function getDisplayLifecycleStatus(
  job: Pick<Job, 'lifecycleStatus' | 'lastActivityAt'>,
  now: Date,
): DisplayLifecycleStatus {
  if (job.lifecycleStatus === 'offer') {
    return 'Offer';
  }

  if (job.lifecycleStatus === 'rejected') {
    return 'Rejected';
  }

  if (isJobInactive(job, now)) {
    return 'Inactive';
  }

  return 'Active';
}

export function matchesJobFilter(job: Job, filter: JobStatusFilter, now: Date): boolean {
  if (job.deletedAt) {
    return false;
  }

  if (filter === 'all') {
    return true;
  }

  if (filter === 'active') {
    return job.lifecycleStatus === 'active' && !isJobInactive(job, now);
  }

  if (filter === 'inactive') {
    return isJobInactive(job, now);
  }

  return job.lifecycleStatus === filter;
}
