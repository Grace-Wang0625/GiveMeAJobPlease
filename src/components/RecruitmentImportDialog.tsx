import { useEffect, useState } from 'react';
import type { ApplicationProcessEventStatus, ApplicationProcessEventType, Job } from '../types/job';
import type { PendingRecruitmentImport, RecruitmentEventDraft } from '../types/recruitmentEmail';
import { matchesJobSearch } from '../utils/jobSearch';
import { processEventTypeLabels } from '../utils/processEvents';
import { getCompanyHintFromDomain } from '../utils/recruitmentMatcher';
import { getRecruitmentImportDisplayFields, type RecruitmentImportDisplayFields } from '../utils/recruitmentImportDraft';

type RecruitmentImportDialogProps = {
  importDraft: PendingRecruitmentImport | null;
  jobs: Job[];
  onClose: () => void;
  onConfirm: (jobId: string, eventDrafts: RecruitmentEventDraft[]) => void;
  onCreateJobAndSelect: (draft: PendingRecruitmentImport, fields: RecruitmentImportDisplayFields) => string | undefined;
  onSaveForLater: (draft: PendingRecruitmentImport) => void;
  onIgnore: () => void;
};

const eventTypes: ApplicationProcessEventType[] = [
  'application_submitted',
  'assessment',
  'interview',
  'hr_interview',
  'offer',
  'rejected',
  'withdrawn',
  'custom',
];

const statuses: ApplicationProcessEventStatus[] = ['pending', 'scheduled', 'completed', 'cancelled'];
const statusLabels: Record<ApplicationProcessEventStatus, string> = {
  pending: '待完成',
  scheduled: '待进行',
  completed: '已完成',
  cancelled: '已取消',
};

export function RecruitmentImportDialog({
  importDraft,
  jobs,
  onClose,
  onConfirm,
  onCreateJobAndSelect,
  onSaveForLater,
  onIgnore,
}: RecruitmentImportDialogProps) {
  const [selectedJobId, setSelectedJobId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [eventDrafts, setEventDrafts] = useState<RecruitmentEventDraft[]>([]);
  const [displayFields, setDisplayFields] = useState<RecruitmentImportDisplayFields>({ company: '', jobTitle: '', location: '' });

  const openKey = importDraft?.id ?? '';
  useEffect(() => {
    if (!importDraft) {
      return;
    }

    setSelectedJobId(importDraft.matchedJobId ?? importDraft.matchCandidates[0]?.jobId ?? '');
    setEventDrafts(importDraft.eventDrafts);
    setDisplayFields(getRecruitmentImportDisplayFields(importDraft));
    setSearchQuery('');
  }, [openKey, importDraft]);

  const visibleJobs = jobs
    .filter((job) => !job.deletedAt)
    .filter((job) => {
      return matchesJobSearch(job, searchQuery);
    })
    .slice(0, 20);

  if (!importDraft) {
    return null;
  }

  const selectedEventDrafts = eventDrafts.filter((eventDraft) => eventDraft.selected);
  const companyDomainHint = !displayFields.company ? getCompanyHintFromDomain(importDraft.parsed.matchHints.senderDomain) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 px-4 py-6">
      <section className="max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
        <header className="border-b border-slate-200 px-5 py-4">
          <p className="text-xs font-semibold text-slate-500">邮件识别结果</p>
          <h2 className="mt-1 text-lg font-semibold text-slate-950">
            {importDraft.emailPage.subject || '招聘邮件'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {importDraft.emailPage.senderEmail || importDraft.emailPage.senderName || '未知发件人'}
          </p>
        </header>

        <div className="grid max-h-[68vh] grid-cols-[280px_minmax(0,1fr)] overflow-y-auto">
          <aside className="border-r border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">关联岗位</p>
            <div className="mt-2 space-y-2">
              {importDraft.matchCandidates.slice(0, 3).map((candidate) => {
                const job = jobs.find((item) => item.id === candidate.jobId);
                if (!job) {
                  return null;
                }

                return (
                  <button
                    className={`w-full rounded-md border px-3 py-2 text-left text-sm ${
                      selectedJobId === job.id
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                    key={candidate.jobId}
                    type="button"
                    onClick={() => setSelectedJobId(job.id)}
                  >
                    <span className="block font-semibold">{job.company}</span>
                    <span className="block truncate text-xs opacity-80">{job.jobTitle}</span>
                    <span className="mt-1 block text-[11px] opacity-70">{candidate.reasons.join('、') || '可能匹配'}</span>
                  </button>
                );
              })}
            </div>

            <label className="mt-4 block">
              <span className="text-xs font-semibold text-slate-500">搜索现有岗位</span>
              <input
                className="mt-2 w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
                placeholder="公司或岗位"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </label>
            <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
              {visibleJobs.map((job) => (
                <button
                  className={`w-full rounded-md px-3 py-2 text-left text-xs ${
                    selectedJobId === job.id ? 'bg-slate-100 font-semibold text-slate-950' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                  key={job.id}
                  type="button"
                  onClick={() => setSelectedJobId(job.id)}
                >
                  {job.company} · {job.jobTitle}
                </button>
              ))}
            </div>

            <button
              className="mt-4 w-full rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              type="button"
              onClick={() => {
                const newJobId = onCreateJobAndSelect(importDraft, displayFields);
                if (newJobId) {
                  setSelectedJobId(newJobId);
                }
              }}
            >
              创建新岗位并关联
            </button>
          </aside>

          <main className="p-4">
            <div className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">
              <div className="grid grid-cols-3 gap-2">
                <TextField
                  label="识别公司"
                  value={displayFields.company}
                  onChange={(value) => setDisplayFields((current) => ({ ...current, company: value ?? '' }))}
                />
                <TextField
                  label="识别岗位"
                  value={displayFields.jobTitle}
                  onChange={(value) => setDisplayFields((current) => ({ ...current, jobTitle: value ?? '' }))}
                />
                <TextField
                  label="识别地点"
                  value={displayFields.location}
                  onChange={(value) => setDisplayFields((current) => ({ ...current, location: value ?? '' }))}
                />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-500">
                <span>地点：{displayFields.location || '未识别'}</span>
                <span>Job ID：{importDraft.parsed.externalJobId || '未识别'}</span>
                <span>置信度：{Math.round((importDraft.parsed.overallConfidence ?? 0) * 100)}%</span>
                <span>匹配候选：{importDraft.matchCandidates.length} 个</span>
              </div>
              {(importDraft.parsed.warnings ?? []).length ? (
                <p className="mt-2 text-xs text-amber-700">提醒：{(importDraft.parsed.warnings ?? []).join('；')}</p>
              ) : null}
              {companyDomainHint ? (
                <p className="mt-2 text-xs text-amber-700">
                  根据发件人域名 {importDraft.parsed.matchHints.senderDomain} 推测可能为{companyDomainHint}，请确认公司名称。
                </p>
              ) : null}
            </div>

            <div className="mt-4 space-y-3">
              {eventDrafts.map((eventDraft) => (
                <EventDraftEditor
                  eventDraft={eventDraft}
                  key={eventDraft.id}
                  onChange={(nextDraft) =>
                    setEventDrafts((currentDrafts) =>
                      currentDrafts.map((currentDraft) => (currentDraft.id === nextDraft.id ? nextDraft : currentDraft)),
                    )
                  }
                />
              ))}
            </div>
          </main>
        </div>

        <footer className="flex items-center justify-between border-t border-slate-200 px-5 py-4">
          <div className="flex gap-2">
            <button className="rounded-md px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-50" type="button" onClick={onIgnore}>
              忽略
            </button>
            <button
              className="rounded-md px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-50"
              type="button"
              onClick={() => onSaveForLater(importDraft)}
            >
              稍后处理
            </button>
          </div>
          <div className="flex gap-2">
            <button className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700" type="button" onClick={onClose}>
              取消
            </button>
            <button
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              disabled={!selectedJobId || selectedEventDrafts.length === 0}
              type="button"
              onClick={() => onConfirm(selectedJobId, selectedEventDrafts)}
            >
              确认加入流程
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}

function EventDraftEditor({
  eventDraft,
  onChange,
}: {
  eventDraft: RecruitmentEventDraft;
  onChange: (eventDraft: RecruitmentEventDraft) => void;
}) {
  return (
    <article className="rounded-md border border-slate-200 p-3">
      <div className="flex items-start gap-3">
        <input
          checked={eventDraft.selected}
          className="mt-1"
          type="checkbox"
          onChange={(event) => onChange({ ...eventDraft, selected: event.target.checked })}
        />
        <div className="grid flex-1 grid-cols-2 gap-2">
          <label className="block">
            <span className="text-[11px] font-semibold text-slate-500">类型</span>
            <select
              className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              value={eventDraft.type}
              onChange={(event) => onChange({ ...eventDraft, type: event.target.value as ApplicationProcessEventType })}
            >
              {eventTypes.map((type) => (
                <option key={type} value={type}>
                  {processEventTypeLabels[type]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold text-slate-500">状态</span>
            <select
              className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              value={eventDraft.status ?? ''}
              onChange={(event) =>
                onChange({
                  ...eventDraft,
                  status: event.target.value ? (event.target.value as ApplicationProcessEventStatus) : undefined,
                })
              }
            >
              <option value="">自动判断</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {statusLabels[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold text-slate-500">名称</span>
            <input
              className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              value={eventDraft.title ?? ''}
              onChange={(event) => onChange({ ...eventDraft, title: event.target.value })}
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold text-slate-500">面试轮次 / 备注名</span>
            <input
              className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              value={eventDraft.roundLabel ?? ''}
              onChange={(event) => onChange({ ...eventDraft, roundLabel: event.target.value || undefined })}
            />
          </label>
          <DateTimeField label="收到时间" value={eventDraft.occurredAt} onChange={(value) => onChange({ ...eventDraft, occurredAt: value })} />
          <DateTimeField label="安排时间" value={eventDraft.scheduledAt} onChange={(value) => onChange({ ...eventDraft, scheduledAt: value })} />
          <DateTimeField label="完成时间" value={eventDraft.completedAt} onChange={(value) => onChange({ ...eventDraft, completedAt: value })} />
          <DateTimeField label="截止时间" value={eventDraft.deadlineAt} onChange={(value) => onChange({ ...eventDraft, deadlineAt: value })} />
          <UrlField
            label="操作链接"
            value={eventDraft.actionUrl}
            onChange={(value) => onChange({ ...eventDraft, actionUrl: value })}
          />
          <UrlField
            label="会议链接"
            value={eventDraft.meetingUrl}
            onChange={(value) => onChange({ ...eventDraft, meetingUrl: value })}
          />
          {eventDraft.type === 'assessment' ? (
            <>
              <TextField label="测评名称" value={eventDraft.assessmentName} onChange={(value) => onChange({ ...eventDraft, assessmentName: value })} />
              <TextField
                label="测评内容"
                value={eventDraft.assessmentContent}
                onChange={(value) => onChange({ ...eventDraft, assessmentContent: value })}
              />
              <TextField
                label="测评平台"
                value={eventDraft.assessmentPlatform}
                onChange={(value) => onChange({ ...eventDraft, assessmentPlatform: value })}
              />
              <TextField label="Candidate ID" value={eventDraft.candidateId} onChange={(value) => onChange({ ...eventDraft, candidateId: value })} />
              <TextField label="Access Code" value={eventDraft.accessCode} onChange={(value) => onChange({ ...eventDraft, accessCode: value })} />
            </>
          ) : null}
          {eventDraft.type === 'interview' || eventDraft.type === 'hr_interview' ? (
            <>
              <TextField
                label="面试内容"
                value={eventDraft.interviewContent}
                onChange={(value) => onChange({ ...eventDraft, interviewContent: value })}
              />
              <TextField
                label="面试平台"
                value={eventDraft.interviewPlatform}
                onChange={(value) => onChange({ ...eventDraft, interviewPlatform: value })}
              />
              <TextField label="会议号" value={eventDraft.meetingId} onChange={(value) => onChange({ ...eventDraft, meetingId: value })} />
              <TextField
                label="会议密码"
                value={eventDraft.meetingPassword}
                onChange={(value) => onChange({ ...eventDraft, meetingPassword: value })}
              />
              <TextField
                label="线下地址"
                value={eventDraft.interviewAddress}
                onChange={(value) => onChange({ ...eventDraft, interviewAddress: value })}
              />
            </>
          ) : null}
        </div>
      </div>
      {eventDraft.note ? <p className="mt-2 whitespace-pre-line text-xs leading-5 text-slate-500">{eventDraft.note}</p> : null}
      {eventDraft.warnings?.length ? <p className="mt-2 text-xs text-amber-700">提醒：{eventDraft.warnings.join('；')}</p> : null}
    </article>
  );
}

function TextField({ label, value, onChange }: { label: string; value?: string; onChange: (value: string | undefined) => void }) {
  return (
    <label className="block">
      <span className="text-[11px] font-semibold text-slate-500">{label}</span>
      <input
        className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || undefined)}
      />
    </label>
  );
}

function DateTimeField({ label, value, onChange }: { label: string; value?: string; onChange: (value: string | undefined) => void }) {
  return (
    <label className="block">
      <span className="text-[11px] font-semibold text-slate-500">{label}</span>
      <input
        className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
        type="datetime-local"
        value={toDateTimeLocal(value)}
        onChange={(event) => onChange(event.target.value ? new Date(event.target.value).toISOString() : undefined)}
      />
    </label>
  );
}

function UrlField({ label, value, onChange }: { label: string; value?: string; onChange: (value: string | undefined) => void }) {
  return (
    <label className="col-span-2 block">
      <span className="text-[11px] font-semibold text-slate-500">{label}</span>
      <input
        className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
        placeholder="https://..."
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value.trim() || undefined)}
      />
    </label>
  );
}

function toDateTimeLocal(value?: string): string {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
