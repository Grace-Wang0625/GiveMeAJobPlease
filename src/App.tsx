import { useMemo, useState } from 'react';
import { FilterTabs } from './components/FilterTabs';
import { JobDetail } from './components/JobDetail';
import { JobList } from './components/JobList';
import { jobs } from './data/jobs';
import type { JobStatusFilter } from './types/job';
import { loadJobsWithMigration } from './utils/jobStorage';
import { matchesJobFilter } from './utils/jobStatus';

export default function App() {
  const now = useMemo(() => new Date(), []);
  const [storedJobs] = useState(() => loadJobsWithMigration(jobs));
  const sortedJobs = useMemo(
    () => [...storedJobs].sort((a, b) => new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime()),
    [storedJobs],
  );
  const [activeFilter, setActiveFilter] = useState<JobStatusFilter>('all');
  const filterCounts = useMemo(
    () => ({
      all: sortedJobs.filter((job) => matchesJobFilter(job, 'all', now)).length,
      active: sortedJobs.filter((job) => matchesJobFilter(job, 'active', now)).length,
      offer: sortedJobs.filter((job) => matchesJobFilter(job, 'offer', now)).length,
      rejected: sortedJobs.filter((job) => matchesJobFilter(job, 'rejected', now)).length,
      inactive: sortedJobs.filter((job) => matchesJobFilter(job, 'inactive', now)).length,
    }),
    [now, sortedJobs],
  );
  const filteredJobs = useMemo(
    () => sortedJobs.filter((job) => matchesJobFilter(job, activeFilter, now)),
    [activeFilter, now, sortedJobs],
  );
  const [selectedJobId, setSelectedJobId] = useState(sortedJobs[0]?.id ?? '');
  const selectedJob = filteredJobs.find((job) => job.id === selectedJobId) ?? filteredJobs[0] ?? sortedJobs[0];

  function handleFilterChange(filter: JobStatusFilter) {
    setActiveFilter(filter);
    const firstMatchingJob = sortedJobs.find((job) => matchesJobFilter(job, filter, now));
    if (firstMatchingJob) {
      setSelectedJobId(firstMatchingJob.id);
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f7f9]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-8 py-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">Job Pipeline</p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">求职岗位管理</h1>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600">
            {filteredJobs.length} roles
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-[400px_minmax(0,1fr)] gap-6 px-8 py-6">
        <aside className="min-w-0">
          <div className="mb-4 space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Home</h2>
            <FilterTabs activeFilter={activeFilter} counts={filterCounts} onChange={handleFilterChange} />
          </div>
          <JobList
            jobs={filteredJobs}
            selectedJobId={selectedJob?.id ?? ''}
            onSelectJob={setSelectedJobId}
            now={now}
          />
        </aside>

        {selectedJob ? (
          <JobDetail job={selectedJob} now={now} />
        ) : (
          <main className="rounded-md border border-slate-200 bg-white p-8 text-slate-600">
            No jobs match this filter.
          </main>
        )}
      </div>
    </div>
  );
}
