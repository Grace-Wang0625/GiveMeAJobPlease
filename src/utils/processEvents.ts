import type {
  ApplicationProcessEvent,
  ApplicationProcessEventType,
  Job,
  JobLifecycleStatus,
  NextAction,
  NextActionType,
} from '../types/job';

export const processEventTypeLabels: Record<ApplicationProcessEventType, string> = {
  application_submitted: '已投递',
  assessment: '笔试 / OA',
  phone_screen: '面试',
  interview: '面试',
  hr_interview: 'HR 面',
  assignment: '其他',
  offer: 'Offer',
  rejected: 'Rejected',
  withdrawn: '已放弃',
  custom: '其他',
};

export function sortProcessEvents(events: ApplicationProcessEvent[]): ApplicationProcessEvent[] {
  return [...events].sort((a, b) => {
    const aTime = getBusinessTime(a);
    const bTime = getBusinessTime(b);

    if (aTime !== bTime) {
      return aTime - bTime;
    }

    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

export function deriveCurrentStage(events: ApplicationProcessEvent[]): string {
  const latestEvent = [...events].sort((a, b) => getBusinessTime(b) - getBusinessTime(a))[0];

  if (!latestEvent) {
    return '已保存';
  }

  if ((latestEvent.type === 'interview' || latestEvent.type === 'hr_interview') && latestEvent.roundLabel?.trim()) {
    return latestEvent.roundLabel.trim();
  }

  if (latestEvent.type === 'application_submitted') {
    return '已投递';
  }

  if (latestEvent.type === 'assessment') {
    return 'OA';
  }

  if (latestEvent.type === 'phone_screen') {
    return latestEvent.roundLabel?.trim() || '面试';
  }

  if (latestEvent.type === 'assignment') {
    return '作业';
  }

  if (latestEvent.type === 'custom') {
    return latestEvent.roundLabel?.trim() || latestEvent.title;
  }

  if (latestEvent.type === 'rejected') {
    return '已拒绝';
  }

  return processEventTypeLabels[latestEvent.type];
}

export function deriveLifecycleStatusFromEvents(events: ApplicationProcessEvent[], fallback: JobLifecycleStatus): JobLifecycleStatus {
  const latestEvent = [...events].sort((a, b) => getBusinessTime(b) - getBusinessTime(a))[0];

  if (latestEvent?.type === 'offer') {
    return 'offer';
  }

  if (latestEvent?.type === 'rejected' || latestEvent?.type === 'withdrawn') {
    return 'rejected';
  }

  if (events.length > 0) {
    return 'active';
  }

  if (fallback === 'offer' || fallback === 'rejected') {
    return fallback;
  }

  return 'active';
}

export function deriveLastActivityAt(events: ApplicationProcessEvent[], fallback: string): string {
  const latestEvent = [...events].sort((a, b) => getBusinessTime(b) - getBusinessTime(a))[0];

  return latestEvent ? new Date(getBusinessTime(latestEvent)).toISOString() : fallback;
}

export function isInterviewProcessEvent(event: Pick<ApplicationProcessEvent, 'type' | 'isInterviewLike'>): boolean {
  return event.type === 'interview' || event.type === 'hr_interview' || event.type === 'phone_screen' || Boolean(event.isInterviewLike);
}

export function createNextActionFromProcessEvent(event: ApplicationProcessEvent): NextAction | undefined {
  if (event.status === 'completed' || event.status === 'cancelled') {
    return undefined;
  }

  const dueAt = getActionDueAt(event);

  if (isInterviewProcessEvent(event) && (event.status === 'pending' || event.status === 'scheduled')) {
    return {
      id: `next-${event.id}`,
      title: getProcessEventDisplayTitle(event),
      type: 'interview',
      dueAt,
      sourceEventId: event.id,
    };
  }

  if (event.type === 'custom' && (event.status === 'pending' || event.status === 'scheduled')) {
    return {
      id: `next-${event.id}`,
      title: getProcessEventDisplayTitle(event),
      type: getNextActionType(event),
      dueAt,
      sourceEventId: event.id,
    };
  }

  if (!dueAt) {
    return undefined;
  }

  if (event.type === 'assessment' || event.type === 'assignment') {
    return {
      id: `next-${event.id}`,
      title: getProcessEventDisplayTitle(event),
      type: getNextActionType(event),
      dueAt,
      sourceEventId: event.id,
    };
  }

  return undefined;
}

export function deriveNextAction(events: ApplicationProcessEvent[]): NextAction | undefined {
  return events
    .map(createNextActionFromProcessEvent)
    .filter((nextAction): nextAction is NextAction => Boolean(nextAction))
    .sort((a, b) => {
      const aTime = a.dueAt ? new Date(a.dueAt).getTime() : Number.POSITIVE_INFINITY;
      const bTime = b.dueAt ? new Date(b.dueAt).getTime() : Number.POSITIVE_INFINITY;

      return aTime - bTime;
    })[0];
}

export function getProcessEventDisplayTitle(event: ApplicationProcessEvent): string {
  if ((event.type === 'interview' || event.type === 'hr_interview' || event.type === 'phone_screen') && event.roundLabel?.trim()) {
    return event.roundLabel.trim();
  }

  return event.title.trim() || processEventTypeLabels[event.type];
}

export function getProcessEventTimeLabel(event: ApplicationProcessEvent): string | undefined {
  if (event.scheduledAt) {
    return `安排：${formatProcessDateTime(event.scheduledAt)}`;
  }

  if (event.deadlineAt) {
    return `截止：${formatProcessDateTime(event.deadlineAt)}`;
  }

  if (event.completedAt) {
    return formatProcessDateTime(event.completedAt);
  }

  return undefined;
}

export function getProcessEventStatusLabel(event: ApplicationProcessEvent): string | undefined {
  if (event.status === 'scheduled') {
    return '待进行';
  }

  if (event.status === 'completed') {
    return '已完成';
  }

  if (event.status === 'cancelled') {
    return '已取消';
  }

  if (event.deadlineAt && !event.completedAt) {
    return '待完成';
  }

  return undefined;
}

export function isProcessEventType(value: unknown): value is ApplicationProcessEventType {
  return (
    value === 'application_submitted' ||
    value === 'assessment' ||
    value === 'phone_screen' ||
    value === 'interview' ||
    value === 'hr_interview' ||
    value === 'assignment' ||
    value === 'offer' ||
    value === 'rejected' ||
    value === 'withdrawn' ||
    value === 'custom'
  );
}

export function mapLegacyEventType(type: string, title: string): ApplicationProcessEventType | undefined {
  const normalized = `${type} ${title}`.toLowerCase();

  if (/created|updated|jd updated|resume updated|restored|deleted|details-updated|note updated/.test(normalized)) {
    return undefined;
  }

  if (/application|applied|submitted/.test(normalized)) {
    return 'application_submitted';
  }

  if (/assessment|oa|test|笔试/.test(normalized)) {
    return 'assessment';
  }

  if (/phone|recruiter screen|call/.test(normalized)) {
    return 'phone_screen';
  }

  if (/hr/.test(normalized) && /interview|面/.test(normalized)) {
    return 'hr_interview';
  }

  if (/interview|technical|hiring manager|面试/.test(normalized)) {
    return 'interview';
  }

  if (/assignment|take-home|case|exercise|portfolio/.test(normalized)) {
    return 'assignment';
  }

  if (/offer/.test(normalized)) {
    return 'offer';
  }

  if (/reject|rejected/.test(normalized)) {
    return 'rejected';
  }

  if (/withdraw/.test(normalized)) {
    return 'withdrawn';
  }

  return undefined;
}

export function applyProcessDerivedFields(job: Job, fallbackLastActivityAt = job.lastActivityAt): Job {
  const timeline = sortProcessEvents(job.timeline);

  return {
    ...job,
    timeline,
    currentStage: deriveCurrentStage(timeline),
    lifecycleStatus: deriveLifecycleStatusFromEvents(timeline, job.lifecycleStatus),
    lastActivityAt: deriveLastActivityAt(timeline, fallbackLastActivityAt),
    nextAction: deriveNextAction(timeline),
  };
}

function getBusinessTime(event: ApplicationProcessEvent): number {
  const value = event.completedAt ?? event.scheduledAt ?? event.deadlineAt ?? event.occurredAt ?? event.createdAt;

  return new Date(value).getTime();
}

function getActionDueAt(event: ApplicationProcessEvent): string | undefined {
  if (isInterviewProcessEvent(event)) {
    return event.scheduledAt;
  }

  if (event.type === 'assessment' || event.type === 'assignment' || event.type === 'custom') {
    return event.deadlineAt ?? event.scheduledAt;
  }

  return undefined;
}

function getNextActionType(event: ApplicationProcessEvent): NextActionType {
  if (event.type === 'assessment') {
    return 'assessment';
  }

  if (event.type === 'assignment') {
    return 'assignment';
  }

  if (isInterviewProcessEvent(event)) {
    return 'interview';
  }

  return 'other';
}

function formatProcessDateTime(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value));
}
