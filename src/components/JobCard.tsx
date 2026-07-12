import type { Job } from '../types/job';
import { formatDateTime } from '../utils/date';
import { getDaysSinceLastActivity, getDisplayLifecycleStatus } from '../utils/jobStatus';
import { formatNextActionLabel, getActiveNextAction, getNextActionUrgency } from '../utils/nextAction';

type JobCardProps = {
  job: Job;
  isSelected: boolean;
  onSelect: (jobId: string) => void;
  now: Date;
};

const statusStyles: Record<string, string> = {
  Offer: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
  Inactive: 'bg-slate-100 text-slate-600 ring-slate-200',
};

const stageStyles: Record<string, string> = {
  面试: 'bg-blue-50 text-blue-700 ring-blue-200',
  'HR 面': 'bg-blue-50 text-blue-700 ring-blue-200',
  Interview: 'bg-blue-50 text-blue-700 ring-blue-200',
  'HR Interview': 'bg-blue-50 text-blue-700 ring-blue-200',
  OA: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  作业: 'bg-amber-50 text-amber-700 ring-amber-200',
  'Take-home': 'bg-amber-50 text-amber-700 ring-amber-200',
};

const displayStatusLabels: Record<string, string> = {
  Offer: 'Offer',
  Rejected: '已拒绝',
  Inactive: '停滞',
  Active: '进行中',
};

const urgencyStyles = {
  overdue: 'border-rose-200 bg-rose-50 text-rose-800',
  within24Hours: 'border-amber-300 bg-amber-50 text-amber-900',
  within3Days: 'border-amber-200 bg-amber-50/70 text-amber-800',
  within7Days: 'border-sky-100 bg-sky-50 text-sky-800',
  later: 'border-slate-200 bg-slate-50 text-slate-700',
  none: 'border-slate-200 bg-slate-50 text-slate-700',
};

export function JobCard({ job, isSelected, onSelect, now }: JobCardProps) {
  const displayStatus = getDisplayLifecycleStatus(job, now);
  const isInactive = displayStatus === 'Inactive';
  const stageClass = stageStyles[job.currentStage] ?? 'bg-slate-50 text-slate-600 ring-slate-200';
  const label = displayStatus === 'Active' ? job.currentStage : displayStatusLabels[displayStatus];
  const labelClass = displayStatus === 'Active' ? stageClass : statusStyles[displayStatus];
  const nextAction = getActiveNextAction(job);
  const urgency = getNextActionUrgency(nextAction, now);

  return (
    <button
      type="button"
      onClick={() => onSelect(job.id)}
      className={`w-full rounded-md border bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm ${
        isSelected ? 'border-slate-900 ring-2 ring-slate-900/10' : 'border-slate-200'
      } ${isInactive ? 'opacity-75' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-950">{job.company}</p>
          <h2 className="mt-1 text-base font-semibold leading-6 text-slate-800">{job.jobTitle}</h2>
        </div>
        <span className={`shrink-0 whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ring-1 ${labelClass}`}>
          {label}
        </span>
      </div>

      <div className="mt-3 flex min-w-0 items-center justify-between gap-3 text-sm text-slate-500">
        <span className="min-w-0 truncate">{job.location}</span>
        <span className="shrink-0 whitespace-nowrap">{formatDateTime(job.lastActivityAt)}</span>
      </div>

      {nextAction ? (
        <div className={`mt-3 rounded border px-3 py-2 text-sm ${urgencyStyles[urgency]}`}>
          <p className="line-clamp-2 font-medium">{formatNextActionLabel(nextAction, now)}</p>
        </div>
      ) : null}
      {isInactive ? (
        <p className="mt-3 text-sm font-medium text-slate-500">已 {getDaysSinceLastActivity(job, now)} 天无进展</p>
      ) : null}
    </button>
  );
}
