import type { Job, JobEvent, NextAction } from '../types/job';
import { deriveNextAction } from './processEvents';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type NextActionUrgency = 'overdue' | 'within24Hours' | 'within3Days' | 'within7Days' | 'later' | 'none';

export function getActiveNextAction(job: Job): NextAction | undefined {
  return deriveNextAction(job.timeline);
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

  const dateLabel = formatRelativeDueDate(nextAction.dueAt, now, shouldShowTime(nextAction));

  if (nextAction.type === 'interview') {
    return `${dateLabel} ${nextAction.title}`;
  }

  if (nextAction.type === 'assessment') {
    return `笔试需在${dateLabel}前完成`;
  }

  if (nextAction.type === 'assignment') {
    return formatAssignmentLabel(nextAction.dueAt, now);
  }

  if (nextAction.type === 'offer_response') {
    return `Offer 需在 ${formatDateOnly(nextAction.dueAt, now)} 前回复`;
  }

  if (nextAction.type === 'document') {
    return `需在${dateLabel}前补交材料`;
  }

  if (nextAction.type === 'scheduling') {
    return nextAction.title;
  }

  return `${nextAction.title} · ${formatDateOnly(nextAction.dueAt, now)}前`;
}

export function sortJobsByAttentionPriority(jobs: Job[], now: Date): Job[] {
  return jobs
    .map((job, index) => ({ job, index, bucket: getSortBucket(job, now) }))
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

function getSortBucket(job: Job, now: Date): { priority: number; time: number } {
  const nextAction = getActiveNextAction(job);

  if (!nextAction) {
    return { priority: 3, time: -new Date(job.lastActivityAt).getTime() };
  }

  if (!nextAction.dueAt) {
    return { priority: 2, time: -new Date(job.lastActivityAt).getTime() };
  }

  const dueTime = new Date(nextAction.dueAt).getTime();

  if (Number.isNaN(dueTime)) {
    return { priority: 2, time: -new Date(job.lastActivityAt).getTime() };
  }

  return dueTime < now.getTime() ? { priority: 0, time: dueTime } : { priority: 1, time: dueTime };
}

function formatRelativeDueDate(value: string, now: Date, includeTime: boolean): string {
  const dueDate = new Date(value);
  const days = calendarDayDifference(now, dueDate);
  const time = includeTime ? ` ${formatTime(dueDate)}` : '';

  if (days === 0) {
    return `今天${time}`;
  }

  if (days === 1) {
    return `明天${time}`;
  }

  if (days === 2) {
    return `后天${time}`;
  }

  return `${formatDateOnly(value, now)}${includeTime ? ` ${formatTime(dueDate)}` : ''}`;
}

function formatAssignmentLabel(value: string, now: Date): string {
  const dueDate = new Date(value);
  const days = calendarDayDifference(now, dueDate);

  if (days >= 0 && days <= 2) {
    return `作业需在${formatDateOnly(value, now)}前提交`;
  }

  return `作业需在 ${formatDateOnly(value, now)} 前提交`;
}

function formatOverdueLabel(nextAction: NextAction, now: Date): string {
  if (nextAction.type === 'interview') {
    return '面试时间已过，请确认状态';
  }

  const days = Math.max(1, calendarDayDifference(new Date(nextAction.dueAt ?? now), now));

  if (nextAction.type === 'assessment') {
    return `笔试已逾期 ${days} 天`;
  }

  if (nextAction.type === 'assignment') {
    return `作业已逾期 ${days} 天`;
  }

  if (nextAction.type === 'offer_response') {
    return `Offer 回复已逾期 ${days} 天`;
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

  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(dueDate);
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
  return nextAction.type === 'interview';
}
