import { useEffect, useState, type FormEvent } from 'react';
import type { ApplicationProcessEvent, ApplicationProcessEventStatus, ApplicationProcessEventType } from '../types/job';
import {
  getProcessEventDisplayTitle,
  getProcessEventStatusLabel,
  getProcessEventTimeLabels,
  processEventTypeLabels,
} from '../utils/processEvents';
import {
  clearInterviewNoteDraft,
  loadInterviewNoteDraft,
  saveInterviewNoteDraft,
} from '../utils/interviewNoteDraftStorage';
import { sortTimelineEventsForDisplay } from '../utils/timelineDisplayOrder';

type TimelineProps = {
  events: ApplicationProcessEvent[];
  jobId: string;
  onDeleteProcessEvent: (eventId: string) => void;
  onSaveProcessEvent: (processEvent: ApplicationProcessEvent) => void;
  onSaveProcessQuickNote: (eventId: string, quickNote: string | undefined) => void;
};

type EventFormState = {
  type: ApplicationProcessEventType;
  title: string;
  roundLabel: string;
  status: '' | ApplicationProcessEventStatus;
  occurredAt: string;
  scheduledAt: string;
  completedAt: string;
  deadlineAt: string;
  isInterviewLike: boolean;
};

const processEventTypes: { label: string; value: ApplicationProcessEventType }[] = [
  { label: '已投递', value: 'application_submitted' },
  { label: '笔试 / OA', value: 'assessment' },
  { label: '面试', value: 'interview' },
  { label: 'HR 面', value: 'hr_interview' },
  { label: 'Offer', value: 'offer' },
  { label: '已拒绝', value: 'rejected' },
  { label: '已放弃', value: 'withdrawn' },
  { label: '其他', value: 'custom' },
];

const statusOptions: { label: string; value: '' | ApplicationProcessEventStatus }[] = [
  { label: '不设置', value: '' },
  { label: '已安排', value: 'scheduled' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' },
];

export function Timeline({
  events,
  jobId,
  onDeleteProcessEvent,
  onSaveProcessEvent,
  onSaveProcessQuickNote,
}: TimelineProps) {
  const [editingEvent, setEditingEvent] = useState<ApplicationProcessEvent | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const sortedEvents = sortTimelineEventsForDisplay(events);

  return (
    <section className="border-t border-slate-200 pt-6">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">招聘流程</h3>
        <button
          className="rounded-md border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setIsCreating(true);
          }}
        >
          + 添加流程
        </button>
      </div>

      {isCreating || editingEvent ? (
        <ProcessEventForm
          event={editingEvent}
          jobId={jobId}
          onCancel={() => {
            setEditingEvent(null);
            setIsCreating(false);
          }}
          onSave={(event) => {
            onSaveProcessEvent(event);
            setEditingEvent(null);
            setIsCreating(false);
          }}
        />
      ) : null}

      {sortedEvents.length ? (
        <div className="mt-4 space-y-4">
          {sortedEvents.map((event) => (
            <ProcessEventItem
              key={event.id}
              event={event}
              jobId={jobId}
              onDelete={() => onDeleteProcessEvent(event.id)}
              onEdit={() => {
                setIsCreating(false);
                setEditingEvent(event);
              }}
              onSaveQuickNote={(quickNote) => onSaveProcessQuickNote(event.id, quickNote)}
            />
          ))}
        </div>
      ) : (
        <p className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
          尚未记录招聘流程
        </p>
      )}
    </section>
  );
}

type ProcessEventItemProps = {
  event: ApplicationProcessEvent;
  jobId: string;
  onDelete: () => void;
  onEdit: () => void;
  onSaveQuickNote: (quickNote: string | undefined) => void;
};

function ProcessEventItem({ event, jobId, onDelete, onEdit, onSaveQuickNote }: ProcessEventItemProps) {
  const [isEditingQuickNote, setIsEditingQuickNote] = useState(false);
  const title = getProcessEventDisplayTitle(event);
  const timeLabels = getProcessEventTimeLabels(event);
  const statusLabel = getProcessEventStatusLabel(event);

  return (
    <article className="relative pl-6">
      <div className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-slate-900" />
      <div className="rounded-md border border-slate-200 bg-white p-4">
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-slate-900">{title}</p>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-500">
              {timeLabels.map((timeLabel) => (
                <span key={timeLabel}>{timeLabel}</span>
              ))}
              {statusLabel ? <span>状态：{statusLabel}</span> : null}
            </div>
            {event.actionUrl || event.meetingUrl ? (
              <div className="mt-2 flex flex-wrap gap-2 text-sm">
                {event.actionUrl ? (
                  <a
                    className="font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-950"
                    href={event.actionUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    操作链接
                  </a>
                ) : null}
                {event.meetingUrl ? (
                  <a
                    className="font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-950"
                    href={event.meetingUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    会议链接
                  </a>
                ) : null}
              </div>
            ) : null}
            {event.quickNote ? <p className="mt-2 line-clamp-1 text-sm leading-6 text-slate-600">{event.quickNote}</p> : null}
          </div>
          <div className="flex shrink-0 gap-2">
            <button className="text-sm font-semibold text-slate-500 hover:text-slate-950" type="button" onClick={onEdit}>
              编辑
            </button>
            <button className="text-sm font-semibold text-rose-600 hover:text-rose-700" type="button" onClick={onDelete}>
              删除
            </button>
          </div>
        </div>

        {canUseQuickNote(event) ? (
          <QuickNoteEditor
            isEditing={isEditingQuickNote}
            jobId={jobId}
            quickNote={event.quickNote}
            stageId={event.id}
            onCancel={() => setIsEditingQuickNote(false)}
            onEdit={() => setIsEditingQuickNote(true)}
            onSave={(quickNote) => {
              onSaveQuickNote(quickNote);
              void clearInterviewNoteDraft(jobId, event.id);
              setIsEditingQuickNote(false);
            }}
          />
        ) : null}
      </div>
    </article>
  );
}

type QuickNoteEditorProps = {
  isEditing: boolean;
  jobId: string;
  quickNote?: string;
  onCancel: () => void;
  onEdit: () => void;
  onSave: (quickNote: string | undefined) => void;
  stageId: string;
};

function QuickNoteEditor({ isEditing, jobId, quickNote, onCancel, onEdit, onSave, stageId }: QuickNoteEditorProps) {
  const [draft, setDraft] = useState(quickNote ?? '');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  useEffect(() => {
    if (isEditing) {
      void loadInterviewNoteDraft(jobId, stageId).then((storedDraft) => {
        setDraft(storedDraft ?? quickNote ?? '');
        setSaveStatus('saved');
      });
    }
  }, [isEditing, jobId, quickNote, stageId]);

  useEffect(() => {
    if (!isEditing) {
      return undefined;
    }

    setSaveStatus('saving');
    const timeoutId = window.setTimeout(() => {
      void saveInterviewNoteDraft(jobId, stageId, draft).then(() => setSaveStatus('saved'));
    }, 800);

    return () => window.clearTimeout(timeoutId);
  }, [draft, isEditing, jobId, stageId]);

  if (!isEditing) {
    return (
      <div className="mt-3 border-t border-slate-100 pt-3">
        <button className="text-sm font-semibold text-slate-600 hover:text-slate-950" type="button" onClick={onEdit}>
          {quickNote ? '编辑速记' : '添加面试速记'}
        </button>
        {quickNote && quickNote.length > 120 ? (
          <button className="ml-3 text-sm font-semibold text-slate-500 hover:text-slate-900" type="button" onClick={onEdit}>
            查看全部
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3">
      <p className="text-sm font-semibold text-slate-800">可以简单记录这次面试中获得的信息：</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-500">
        <li>团队负责什么业务？</li>
        <li>团队规模和组织架构？</li>
        <li>+1 或直属领导给你的印象？</li>
        <li>工作节奏和加班情况？</li>
        <li>面试重点问了什么？</li>
        <li>有没有影响你是否接受 Offer 的信息？</li>
      </ul>
      <textarea
        className="mt-3 min-h-28 w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
        placeholder="例如：团队负责商家增长，约 8 人；+1 沟通直接；通常晚上 7 点左右下班；重点问了 SQL 和实验设计。"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="text-xs text-slate-500">
          {draft.length} 字符 · {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? 'Saved' : '未保存'}
        </span>
        <div className="flex gap-2">
          <button
            className="rounded-md border border-rose-200 bg-white px-3 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"
            type="button"
            onClick={() => onSave(undefined)}
          >
            删除速记
          </button>
          <button
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            type="button"
            onClick={onCancel}
          >
            取消
          </button>
          <button
            className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800"
            type="button"
            onClick={() => onSave(draft.trim() || undefined)}
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}

type ProcessEventFormProps = {
  event: ApplicationProcessEvent | null;
  jobId: string;
  onCancel: () => void;
  onSave: (event: ApplicationProcessEvent) => void;
};

function ProcessEventForm({ event, jobId, onCancel, onSave }: ProcessEventFormProps) {
  const [form, setForm] = useState<EventFormState>(() => toFormState(event));
  const shouldShowRoundLabel = form.type === 'interview' || form.type === 'hr_interview';
  const shouldShowDeadline = form.type === 'assessment' || form.type === 'assignment' || form.type === 'offer';
  const shouldShowScheduled = shouldShowRoundLabel || (!shouldShowDeadline && form.status !== 'completed');

  function handleTypeChange(type: ApplicationProcessEventType) {
    setForm((current) => {
      const shouldReplaceTitle =
        !current.title.trim() || current.title.trim() === getDefaultProcessTitle(current.type);
      const isFinalOrCompletedNode = type === 'application_submitted' || type === 'offer' || type === 'rejected' || type === 'withdrawn';

      return {
        ...current,
        type,
        title: shouldReplaceTitle ? getDefaultProcessTitle(type) : current.title,
        status: isFinalOrCompletedNode ? 'completed' : current.status,
      };
    });
  }

  function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();

    if (!form.title.trim()) {
      return;
    }

    const timestamp = new Date().toISOString();

    onSave({
      id: event?.id ?? createProcessEventId(),
      jobId,
      type: form.type,
      title: form.title.trim(),
      roundLabel: form.roundLabel.trim() || undefined,
      status: form.status || undefined,
      occurredAt: form.occurredAt ? new Date(form.occurredAt).toISOString() : undefined,
      scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : undefined,
      completedAt: form.completedAt ? new Date(form.completedAt).toISOString() : undefined,
      deadlineAt: form.deadlineAt ? new Date(form.deadlineAt).toISOString() : undefined,
      quickNote: event?.quickNote,
      isInterviewLike: undefined,
      createdAt: event?.createdAt ?? timestamp,
      updatedAt: timestamp,
    });
  }

  return (
    <form className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4" onSubmit={handleSubmit}>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-sm font-semibold text-slate-800">类型 *</span>
          <select
            className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
            value={form.type}
            onChange={(changeEvent) => handleTypeChange(changeEvent.target.value as ApplicationProcessEventType)}
          >
            {processEventTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-slate-800">标题 *</span>
          <input
            className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
            value={form.title}
            onChange={(changeEvent) => setForm((current) => ({ ...current, title: changeEvent.target.value }))}
          />
        </label>
        {shouldShowRoundLabel ? (
          <label className="block">
            <span className="text-sm font-semibold text-slate-800">面试轮次 / 名称</span>
            <input
              className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
              placeholder="一面、二面、直属经理面"
              value={form.roundLabel}
              onChange={(changeEvent) => setForm((current) => ({ ...current, roundLabel: changeEvent.target.value }))}
            />
          </label>
        ) : null}
        <label className="block">
          <span className="text-sm font-semibold text-slate-800">状态</span>
          <select
            className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
            value={form.status}
            onChange={(changeEvent) =>
              setForm((current) => ({ ...current, status: changeEvent.target.value as EventFormState['status'] }))
            }
          >
            {statusOptions.map((status) => (
              <option key={status.value || 'none'} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </label>
        <DateTimeField
          label={getOccurredAtFieldLabel(form.type)}
          value={form.occurredAt}
          onChange={(value) => setForm((current) => ({ ...current, occurredAt: value }))}
        />
        {shouldShowScheduled ? (
          <DateTimeField
            label={shouldShowRoundLabel ? '面试时间' : '安排时间'}
            value={form.scheduledAt}
            onChange={(value) => setForm((current) => ({ ...current, scheduledAt: value }))}
          />
        ) : null}
        {(form.status === 'completed' || form.type === 'application_submitted') ? (
          <DateTimeField
            label="完成时间"
            value={form.completedAt}
            onChange={(value) => setForm((current) => ({ ...current, completedAt: value }))}
          />
        ) : null}
        {shouldShowDeadline ? (
          <DateTimeField
            label="截止时间"
            value={form.deadlineAt}
            onChange={(value) => setForm((current) => ({ ...current, deadlineAt: value }))}
          />
        ) : null}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button
          className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          type="button"
          onClick={onCancel}
        >
          取消
        </button>
        <button className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800" type="submit">
          保存
        </button>
      </div>
    </form>
  );
}

function DateTimeField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-800">{label}</span>
      <input
        className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
        type="datetime-local"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function toFormState(event: ApplicationProcessEvent | null): EventFormState {
  return {
    type: event?.type ?? 'interview',
    title: event?.title ?? getDefaultProcessTitle('interview'),
    roundLabel: event?.roundLabel ?? '',
    status: event?.status ?? '',
    occurredAt: event?.occurredAt ? toDateTimeLocalValue(event.occurredAt) : event ? '' : toDateTimeLocalValue(new Date().toISOString()),
    scheduledAt: event?.scheduledAt ? toDateTimeLocalValue(event.scheduledAt) : '',
    completedAt: event?.completedAt ? toDateTimeLocalValue(event.completedAt) : '',
    deadlineAt: event?.deadlineAt ? toDateTimeLocalValue(event.deadlineAt) : '',
    isInterviewLike: event?.isInterviewLike ?? false,
  };
}

function getDefaultProcessTitle(type: ApplicationProcessEventType): string {
  return processEventTypeLabels[type];
}

function getOccurredAtFieldLabel(type: ApplicationProcessEventType): string {
  if (type === 'assessment') {
    return '收到 OA 时间';
  }

  if (type === 'interview' || type === 'hr_interview' || type === 'phone_screen') {
    return '收到安排时间';
  }

  if (type === 'offer') {
    return '收到 Offer 时间';
  }

  if (type === 'rejected') {
    return '收到拒信时间';
  }

  return '发生时间';
}

function toDateTimeLocalValue(value: string): string {
  const date = new Date(value);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000);

  return localDate.toISOString().slice(0, 16);
}

function createProcessEventId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `process-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function canUseQuickNote(event: ApplicationProcessEvent): boolean {
  return event.type === 'interview' || event.type === 'hr_interview';
}
