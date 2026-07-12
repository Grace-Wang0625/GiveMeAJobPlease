import type { Job } from '../types/job';
import { JobCard } from './JobCard';

type JobListProps = {
  jobs: Job[];
  selectedJobId: string;
  onSelectJob: (jobId: string) => void;
  now: Date;
  emptyMessage?: string;
};

export function JobList({ emptyMessage = '暂无岗位', jobs, selectedJobId, onSelectJob, now }: JobListProps) {
  if (jobs.length === 0) {
    return (
      <div className="rounded-md border border-slate-200 bg-white p-4 text-sm font-medium text-slate-500 shadow-sm">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {jobs.map((job) => (
        <JobCard
          key={job.id}
          job={job}
          isSelected={job.id === selectedJobId}
          onSelect={onSelectJob}
          now={now}
        />
      ))}
    </div>
  );
}
