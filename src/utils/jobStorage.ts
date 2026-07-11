import type { Job, JobLifecycleStatus, JobStage } from '../types/job';

const JOBS_STORAGE_KEY = 'job-tracker.jobs';

type LegacyLifecycleStatus = JobLifecycleStatus | 'archived';
type LegacyJob = Omit<Job, 'lifecycleStatus' | 'currentStage'> & {
  lifecycleStatus?: LegacyLifecycleStatus;
  currentStage: JobStage | 'Archived' | 'Offer' | 'Rejected';
};

function isJobArray(value: unknown): value is LegacyJob[] {
  return Array.isArray(value);
}

function migrateLegacyJob(job: LegacyJob): Job {
  const lifecycleStatus = job.lifecycleStatus === 'archived' ? 'active' : job.lifecycleStatus ?? inferLifecycle(job);
  const currentStage = normalizeCurrentStage(job.currentStage);

  return {
    ...job,
    lifecycleStatus,
    currentStage,
  };
}

function inferLifecycle(job: LegacyJob): JobLifecycleStatus {
  if (job.currentStage === 'Offer') {
    return 'offer';
  }

  if (job.currentStage === 'Rejected') {
    return 'rejected';
  }

  return 'active';
}

function normalizeCurrentStage(stage: LegacyJob['currentStage']): JobStage {
  if (stage === 'Archived' || stage === 'Offer' || stage === 'Rejected') {
    return 'Saved';
  }

  return stage;
}

export function loadJobsWithMigration(fallbackJobs: Job[]): Job[] {
  const storedValue = window.localStorage.getItem(JOBS_STORAGE_KEY);

  if (!storedValue) {
    return fallbackJobs;
  }

  try {
    const parsedValue: unknown = JSON.parse(storedValue);

    if (!isJobArray(parsedValue)) {
      return fallbackJobs;
    }

    const migratedJobs = parsedValue.map(migrateLegacyJob);
    window.localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(migratedJobs));

    return migratedJobs;
  } catch {
    return fallbackJobs;
  }
}
