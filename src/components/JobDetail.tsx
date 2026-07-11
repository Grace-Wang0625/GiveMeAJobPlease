import type { Job } from '../types/job';
import { formatDateTime } from '../utils/date';
import { getDaysSinceLastActivity, getDisplayLifecycleStatus } from '../utils/jobStatus';
import { JobDescriptionTabs } from './JobDescriptionTabs';
import { Timeline } from './Timeline';

type JobDetailProps = {
  job: Job;
  now: Date;
};

export function JobDetail({ job, now }: JobDetailProps) {
  const displayStatus = getDisplayLifecycleStatus(job, now);

  return (
    <main className="min-h-[calc(100vh-96px)] rounded-md border border-slate-200 bg-white p-6 shadow-panel">
      <section>
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-sm font-semibold text-slate-500">{job.company}</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">{job.jobTitle}</h1>
            <p className="mt-2 text-slate-600">{job.location}</p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status</p>
            <p className="mt-1 font-semibold text-slate-950">{displayStatus}</p>
          </div>
        </div>
      </section>

      <section className="mt-8 border-t border-slate-200 pt-6">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Overview</h3>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <InfoItem label="Last activity" value={formatDateTime(job.lastActivityAt)} />
          <InfoItem label="Current stage" value={job.currentStage} />
          <InfoItem label="Days without progress" value={`${getDaysSinceLastActivity(job, now)} days`} />
          <InfoItem label="Next action" value={job.nextAction} />
          <InfoItem label="Salary range" value={job.salaryRange ?? 'Not listed'} />
          <InfoItem label="Source" value={job.source ?? 'Not tracked'} />
          <InfoItem label="Contact" value={job.contact ?? 'Not tracked'} />
        </div>
      </section>

      <div className="mt-8 space-y-8">
        <JobDescriptionTabs job={job} />
        <Timeline events={job.timeline} />
      </div>
    </main>
  );
}

type InfoItemProps = {
  label: string;
  value: string;
};

function InfoItem({ label, value }: InfoItemProps) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-medium leading-6 text-slate-900">{value}</p>
    </div>
  );
}
