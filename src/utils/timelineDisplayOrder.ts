import type { ApplicationProcessEvent } from '../types/job';

export function sortTimelineEventsForDisplay(events: ApplicationProcessEvent[]): ApplicationProcessEvent[] {
  return [...events].sort((a, b) => {
    const groupDiff = getDisplayGroup(a) - getDisplayGroup(b);

    if (groupDiff !== 0) {
      return groupDiff;
    }

    const timeDiff = getDisplayTime(b) - getDisplayTime(a);

    if (timeDiff !== 0) {
      return timeDiff;
    }

    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

function getDisplayGroup(event: ApplicationProcessEvent): number {
  if (isUnfinishedCurrentStage(event)) {
    return 0;
  }

  if (event.status === 'completed' || event.completedAt) {
    return 1;
  }

  return 2;
}

function isUnfinishedCurrentStage(event: ApplicationProcessEvent): boolean {
  return !event.completedAt && event.status !== 'completed' && event.status !== 'cancelled';
}

function getDisplayTime(event: ApplicationProcessEvent): number {
  return getFirstValidTime([
    event.completedAt,
    getStringField(event, 'interviewTime'),
    event.scheduledAt,
    event.occurredAt,
    event.deadlineAt,
    event.createdAt,
  ]);
}

function getFirstValidTime(values: Array<string | undefined>): number {
  for (const value of values) {
    if (!value) {
      continue;
    }

    const time = new Date(value).getTime();

    if (!Number.isNaN(time)) {
      return time;
    }
  }

  return 0;
}

function getStringField(event: ApplicationProcessEvent, fieldName: string): string | undefined {
  const value = (event as ApplicationProcessEvent & Record<string, unknown>)[fieldName];

  return typeof value === 'string' ? value : undefined;
}
