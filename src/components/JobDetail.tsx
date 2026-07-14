import type { ApplicationProcessEvent, Job, NextAction } from '../types/job';
import { formatDateTime } from '../utils/date';
import { getDaysSinceLastActivity, getDisplayLifecycleStatus } from '../utils/jobStatus';
import { getActiveNextAction } from '../utils/nextAction';
import { JobDescriptionTabs } from './JobDescriptionTabs';
import { NextActionPanel } from './NextActionPanel';
import { Timeline } from './Timeline';

type JobDetailProps = {
  job: Job;
  now: Date;
  onDeleteJob: () => void;
  onEditJob: () => void;
  onCompleteNextAction: (completedAt?: string) => void;
  onDeleteNextAction: () => void;
  onDeleteProcessEvent: (eventId: string) => void;
  onSaveProcessEvent: (processEvent: ApplicationProcessEvent) => void;
  onSaveProcessQuickNote: (eventId: string, quickNote: string | undefined) => void;
  onSaveNextAction: (nextAction: NextAction) => void;
  onSaveOriginalJd: (originalJd: string) => void;
};

export function JobDetail({
  job,
  now,
  onCompleteNextAction,
  onDeleteJob,
  onDeleteNextAction,
  onDeleteProcessEvent,
  onEditJob,
  onSaveNextAction,
  onSaveOriginalJd,
  onSaveProcessEvent,
  onSaveProcessQuickNote,
}: JobDetailProps) {
  const displayStatus = getDisplayLifecycleStatus(job, now);
  const nextAction = getActiveNextAction(job);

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
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">状态</p>
            <p className="mt-1 font-semibold text-slate-950">{getChineseDisplayStatus(displayStatus)}</p>
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button
            className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            type="button"
            onClick={onEditJob}
          >
            编辑岗位
          </button>
        </div>
      </section>

      <section className="mt-8 border-t border-slate-200 pt-6">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">概览</h3>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <InfoItem label="最近进展" value={formatDateTime(job.lastActivityAt)} />
          <InfoItem label="当前阶段" value={job.currentStage} />
          <InfoItem label="未推进天数" value={`${getDaysSinceLastActivity(job, now)} 天`} />
          <InfoItem label="薪水范围" value={job.salaryRange ?? '未填写'} />
          <InfoItem href={job.sourceUrl} label="岗位链接" value={job.sourceUrl ?? '未填写'} />
        </div>
      </section>

      <NextActionPanel
        nextAction={nextAction}
        now={now}
        onComplete={onCompleteNextAction}
        onDelete={onDeleteNextAction}
        onSave={onSaveNextAction}
      />

      <div className="mt-8 space-y-8">
        <JobDescriptionTabs job={job} onSaveOriginalJd={onSaveOriginalJd} />
        <Timeline
          events={job.timeline}
          jobId={job.id}
          onDeleteProcessEvent={onDeleteProcessEvent}
          onSaveProcessEvent={onSaveProcessEvent}
          onSaveProcessQuickNote={onSaveProcessQuickNote}
        />
      </div>

      <section className="mt-8 border-t border-slate-200 pt-6">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">危险操作</h3>
        <div className="mt-4 rounded-md border border-rose-100 bg-rose-50/40 p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">删除岗位</p>
              <p className="mt-1 text-sm text-slate-600">从当前列表中移除这个岗位和它的进展记录。</p>
            </div>
            <button
              className="shrink-0 rounded-md border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
              type="button"
              onClick={onDeleteJob}
            >
              删除岗位
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

type InfoItemProps = {
  href?: string;
  label: string;
  value: string;
};

function InfoItem({ href, label, value }: InfoItemProps) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      {href ? (
        <a className="mt-1 block truncate text-sm font-medium leading-6 text-slate-900 underline-offset-2 hover:underline" href={href} rel="noreferrer" target="_blank">
          {value}
        </a>
      ) : (
        <p className="mt-1 text-sm font-medium leading-6 text-slate-900">{value}</p>
      )}
    </div>
  );
}

function getChineseDisplayStatus(status: string): string {
  if (status === 'Rejected') {
    return '已拒绝';
  }

  if (status === 'Inactive') {
    return '停滞';
  }

  if (status === 'Active') {
    return '进行中';
  }

  return status;
}
