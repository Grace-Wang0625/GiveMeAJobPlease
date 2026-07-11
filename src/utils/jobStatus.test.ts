import { describe, expect, it } from 'vitest';
import type { Job } from '../types/job';
import {
  getDisplayLifecycleStatus,
  getDaysSinceLastActivity,
  isJobInactive,
  matchesJobFilter,
} from './jobStatus';

const now = new Date('2026-07-11T12:00:00Z');

function makeJob(overrides: Partial<Job>): Job {
  return {
    id: 'test-job',
    company: 'Test Company',
    jobTitle: 'Product Designer',
    location: 'Remote',
    lifecycleStatus: 'active',
    currentStage: 'Applied',
    lastActivityAt: '2026-07-01T12:00:00Z',
    nextAction: 'Follow up',
    descriptionOriginal: 'Original description',
    descriptionSummary: 'Summary',
    timeline: [],
    ...overrides,
  };
}

describe('job status calculation', () => {
  it('keeps an active job with 10 days since last activity in active', () => {
    const job = makeJob({ lastActivityAt: '2026-07-01T12:00:00Z' });

    expect(getDaysSinceLastActivity(job, now)).toBe(10);
    expect(isJobInactive(job, now)).toBe(false);
    expect(getDisplayLifecycleStatus(job, now)).toBe('Active');
  });

  it('keeps an active job with 89 days since last activity in active', () => {
    const job = makeJob({ lastActivityAt: '2026-04-13T12:00:00Z' });

    expect(getDaysSinceLastActivity(job, now)).toBe(89);
    expect(isJobInactive(job, now)).toBe(false);
    expect(matchesJobFilter(job, 'active', now)).toBe(true);
  });

  it('marks an active job with 91 days since last activity as inactive', () => {
    const job = makeJob({ lastActivityAt: '2026-04-11T12:00:00Z' });

    expect(getDaysSinceLastActivity(job, now)).toBe(91);
    expect(isJobInactive(job, now)).toBe(true);
    expect(getDisplayLifecycleStatus(job, now)).toBe('Inactive');
  });

  it('keeps an old offer as offer', () => {
    const job = makeJob({ lifecycleStatus: 'offer', currentStage: 'HR Interview', lastActivityAt: '2026-03-13T12:00:00Z' });

    expect(getDaysSinceLastActivity(job, now)).toBe(120);
    expect(getDisplayLifecycleStatus(job, now)).toBe('Offer');
    expect(matchesJobFilter(job, 'offer', now)).toBe(true);
  });

  it('keeps an old rejected job as rejected', () => {
    const job = makeJob({ lifecycleStatus: 'rejected', lastActivityAt: '2026-03-13T12:00:00Z' });

    expect(getDaysSinceLastActivity(job, now)).toBe(120);
    expect(getDisplayLifecycleStatus(job, now)).toBe('Rejected');
    expect(matchesJobFilter(job, 'rejected', now)).toBe(true);
  });

  it('moves an inactive job back to active after a new activity today', () => {
    const job = makeJob({ lastActivityAt: '2026-07-11T09:30:00Z' });

    expect(isJobInactive(job, now)).toBe(false);
    expect(matchesJobFilter(job, 'active', now)).toBe(true);
  });

  it('counts filters correctly and preserves descending last activity sorting', () => {
    const jobs = [
      makeJob({ id: 'inactive', lastActivityAt: '2026-04-11T12:00:00Z' }),
      makeJob({ id: 'offer', lifecycleStatus: 'offer', lastActivityAt: '2026-03-13T12:00:00Z' }),
      makeJob({ id: 'active', lastActivityAt: '2026-07-01T12:00:00Z' }),
      makeJob({ id: 'rejected', lifecycleStatus: 'rejected', lastActivityAt: '2026-03-13T12:00:00Z' }),
    ].sort((a, b) => new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime());

    expect(jobs.map((job) => job.id)).toEqual(['active', 'inactive', 'offer', 'rejected']);
    expect(jobs.filter((job) => matchesJobFilter(job, 'all', now))).toHaveLength(4);
    expect(jobs.filter((job) => matchesJobFilter(job, 'active', now))).toHaveLength(1);
    expect(jobs.filter((job) => matchesJobFilter(job, 'inactive', now))).toHaveLength(1);
    expect(jobs.filter((job) => matchesJobFilter(job, 'offer', now))).toHaveLength(1);
    expect(jobs.filter((job) => matchesJobFilter(job, 'rejected', now))).toHaveLength(1);
  });
});
