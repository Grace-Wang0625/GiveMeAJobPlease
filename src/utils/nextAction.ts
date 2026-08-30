import type { Job, JobEvent, NextAction } from '../types/job';
import { createNextActionFromProcessEvent, deriveNextAction } from './processEvents';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type NextActionUrgency = 'overdue' | 'within24Hours' | 'within3Days' | 'within7Days' | 'later' | 'none';

export function getActiveNextAction(job: Job): NextAction | undefined {
  return deriveNextAction(job.timeline);
}

export function getPendingPriorityAction(job: Job): NextAction | undefined {
  return job.timeline
    .map(createNextActionFromProcessEvent)
    .filter(
      (nextAction): nextAction is NextAction =>
        Boolean(nextAction?.dueAt) &&
        (nextAction?.type === 'interview' || nextAction?.type === 'assessment') &&
        !Number.isNaN(new Date(nextAction.dueAt!).getTime()),
    )
    .sort((a, b) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime())[0];
}

export function getNextActionUrgency(nextAction: NextAction | undefined, now: Date): NextActionUrgency {
  if (!nextAction?.dueAt || nextAction.completedAt) {
    return nextAction && !nextAction.completedAt ? 'later' : 'none';
  }

  const dueTime = new Date(nextAction.dueAt).getTime();
  const nowTime = now.getTime();

  if (Number.isNaN(dueTime)) {
    return 'later';
  }

  if (dueTime < nowTime) {
    return 'overdue';
  }

  const diff = dueTime - nowTime;

  if (diff <= MS_PER_DAY) {
    return 'within24Hours';
  }

  if (diff <= 3 * MS_PER_DAY) {
    return 'within3Days';
  }

  if (diff <= 7 * MS_PER_DAY) {
    return 'within7Days';
  }

  return 'later';
}

export function formatNextActionLabel(nextAction: NextAction, now: Date): string {
  if (!nextAction.dueAt) {
    return nextAction.title;
  }

  if (new Date(nextAction.dueAt).getTime() < now.getTime()) {
    return formatOverdueLabel(nextAction, now);
  }

  const includeTime = shouldShowTime(nextAction);
  const dateLabel = formatActionDateTime(nextAction.dueAt, now, { includeTime });

  if (nextAction.type === 'interview') {
    return `${dateLabel} ${nextAction.title}`;
  }

  if (nextAction.type === 'assessment') {
    return `笔试需在${formatBeforeDeadline(dateLabel, includeTime)}完成`;
  }

  if (nextAction.type === 'assignment') {
    return formatAssignmentLabel(nextAction.dueAt, now);
  }

  if (nextAction.type === 'offer_response') {
    return `Offer 需在 ${formatBeforeDeadline(dateLabel, includeTime)}回复`;
  }

  if (nextAction.type === 'document') {
    return `需在${formatBeforeDeadline(dateLabel, includeTime)}补交材料`;
  }

  if (nextAction.type === 'scheduling') {
    return nextAction.title;
  }

  return `${nextAction.title} · ${formatBeforeDeadline(dateLabel, includeTime)}`;
}

export function sortJobsByAttentionPriority(jobs: Job[]): Job[] {
  return jobs
    .map((job, index) => ({ job, index, bucket: getSortBucket(job) }))
    .sort((a, b) => {
      if (a.bucket.priority !== b.bucket.priority) {
        return a.bucket.priority - b.bucket.priority;
      }

      if (a.bucket.time !== b.bucket.time) {
        return a.bucket.time - b.bucket.time;
      }

      return a.index - b.index;
    })
    .map(({ job }) => job);
}

export function isInterviewEvent(event: Pick<JobEvent, 'type'>): boolean {
  const normalizedType = event.type.toLowerCase();

  return (
    normalizedType.includes('interview') ||
    normalizedType.includes('phone screen') ||
    normalizedType.includes('recruiter screen') ||
    normalizedType.includes('hiring manager') ||
    normalizedType.includes('technical')
  );
}

function getSortBucket(job: Job): { priority: number; time: number } {
  const priorityAction = getPendingPriorityAction(job);

  if (priorityAction?.dueAt) {
    return { priority: 0, time: new Date(priorityAction.dueAt).getTime() };
  }

  const lastActivityTime = new Date(job.lastActivityAt).getTime();
  return { priority: 1, time: Number.isNaN(lastActivityTime) ? 0 : -lastActivityTime };
}

function formatActionDateTime(value: string, now: Date, options: { includeTime: boolean }): string {
  const dueDate = new Date(value);
  const days = calendarDayDifference(now, dueDate);
  const time = options.includeTime ? ` ${formatTime(dueDate)}` : '';

  if (days === 0) {
    return `今天${time}`;
  }

  if (days === 1) {
    return `明天${time}`;
  }

  if (days === 2) {
    return `后天${time}`;
  }

  return `${formatDateOnly(value, now)}${time}`;
}

function formatAssignmentLabel(value: string, now: Date): string {
  const dueDate = new Date(value);
  const days = calendarDayDifference(now, dueDate);
  const dateLabel = formatActionDateTime(value, now, { includeTime: hasSpecificTime(value) });

  if (days >= 0 && days <= 2) {
    return `作业需在${formatBeforeDeadline(dateLabel, hasSpecificTime(value))}提交`;
  }

  return `作业需在 ${formatBeforeDeadline(dateLabel, hasSpecificTime(value))}提交`;
}

function formatOverdueLabel(nextAction: NextAction, now: Date): string {
  if (nextAction.type === 'interview') {
    return '面试时间已过，请确认状态';
  }

  const dueAt = nextAction.dueAt ?? now.toISOString();
  const days = Math.max(1, calendarDayDifference(new Date(dueAt), now));
  const dateLabel = formatActionDateTime(dueAt, now, { includeTime: shouldShowTime(nextAction) });

  if (nextAction.type === 'assessment') {
    return `笔试已于${dateLabel}截止`;
  }

  if (nextAction.type === 'assignment') {
    return `作业已于${dateLabel}截止`;
  }

  if (nextAction.type === 'offer_response') {
    return `Offer 回复已于${dateLabel}截止`;
  }

  return `${nextAction.title} 已逾期 ${days} 天`;
}

function formatDateOnly(value: string, now: Date): string {
  const dueDate = new Date(value);
  const days = calendarDayDifference(now, dueDate);

  if (days === 0) {
    return '今天';
  }

  if (days === 1) {
    return '明天';
  }

  if (days === 2) {
    return '后天';
  }

  if (dueDate.getFullYear() !== now.getFullYear()) {
    return `${dueDate.getFullYear()}年${dueDate.getMonth() + 1}月${dueDate.getDate()}日`;
  }

  return `${dueDate.getMonth() + 1}月${dueDate.getDate()}日`;
}

function formatBeforeDeadline(dateLabel: string, includeTime: boolean): string {
  return includeTime ? `${dateLabel} 前` : `${dateLabel}前`;
}

function formatTime(value: Date): string {
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(value);
}

function calendarDayDifference(from: Date, to: Date): number {
  const fromDay = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const toDay = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());

  return Math.round((toDay - fromDay) / MS_PER_DAY);
}

function shouldShowTime(nextAction: NextAction): boolean {
  if (!nextAction.dueAt) {
    return false;
  }

  return nextAction.type === 'interview' || hasSpecificTime(nextAction.dueAt);
}

function hasSpecificTime(value: string): boolean {
  if (!/[tT]\d{2}:\d{2}/.test(value)) {
    return false;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return date.getHours() !== 0 || date.getMinutes() !== 0;
}
