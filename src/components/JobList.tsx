import type { Job } from '../types/job';
import { JobCard } from './JobCard';

type JobListProps = {
  jobs: Job[];
  selectedJobId: string;
  onSelectJob: (jobId: string) => void;
  now: Date;
};

export function JobList({ jobs, selectedJobId, onSelectJob, now }: JobListProps) {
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
