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
    const aTime = getProcessEventSortTime(a);
    const bTime = getProcessEventSortTime(b);

    if (aTime !== bTime) {
      return aTime - bTime;
    }

    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

export function deriveCurrentStage(events: ApplicationProcessEvent[]): string {
  const latestEvent = getLatestActivityEvent(events);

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
  const latestEvent = getLatestActivityEvent(events);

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
  const latestEvent = getLatestActivityEvent(events);

  return latestEvent ? new Date(getActivityTime(latestEvent)!).toISOString() : fallback;
}

export function isInterviewProcessEvent(event: Pick<ApplicationProcessEvent, 'type' | 'isInterviewLike'>): boolean {
  return event.type === 'interview' || event.type === 'hr_interview' || event.type === 'phone_screen' || Boolean(event.isInterviewLike);
}

export function createNextActionFromProcessEvent(event: ApplicationProcessEvent): NextAction | undefined {
  if (event.status === 'completed' || event.status === 'cancelled') {
    return undefined;
  }

  const dueAt = getActionDueAt(event);

  if (isInterviewProcessEvent(event) && event.status === 'scheduled' && event.scheduledAt) {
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

  if ((event.type === 'assessment' || event.type === 'assignment' || event.type === 'offer') && event.deadlineAt) {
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
  return getProcessEventTimeLabels(event).join(' · ') || undefined;
}

export function getProcessEventTimeLabels(event: ApplicationProcessEvent): string[] {
  const labels: string[] = [];

  if (event.occurredAt) {
    labels.push(`${getOccurredAtLabel(event)}：${formatProcessDateTime(event.occurredAt)}`);
  }

  if (event.scheduledAt) {
    labels.push(`${isInterviewProcessEvent(event) ? '面试时间' : '安排'}：${formatProcessDateTime(event.scheduledAt)}`);
  }

  if (event.completedAt) {
    labels.push(`完成：${formatProcessDateTime(event.completedAt)}`);
  }

  if (event.deadlineAt) {
    labels.push(`${event.status === 'completed' ? '原截止' : '截止'}：${formatProcessDateTime(event.deadlineAt)}`);
  }

  return labels;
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

export function applyProcessDerivedFields(job: Job, fallbackLastActivityAt = job.createdAt ?? job.lastActivityAt): Job {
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

export function getActivityTime(event: Pick<ApplicationProcessEvent, 'completedAt' | 'occurredAt'>): number | undefined {
  const value = event.completedAt ?? event.occurredAt;

  if (!value) {
    return undefined;
  }

  const time = new Date(value).getTime();
  return Number.isNaN(time) ? undefined : time;
}

function getLatestActivityEvent(events: ApplicationProcessEvent[]): ApplicationProcessEvent | undefined {
  return events
    .map((event) => ({ event, time: getActivityTime(event) }))
    .filter((entry): entry is { event: ApplicationProcessEvent; time: number } => entry.time !== undefined)
    .sort((a, b) => b.time - a.time)[0]?.event;
}

function getProcessEventSortTime(event: ApplicationProcessEvent): number {
  const value =
    getActivityTime(event) ??
    getValidTime(event.scheduledAt) ??
    getValidTime(event.deadlineAt) ??
    getValidTime(event.createdAt) ??
    0;

  return value;
}

function getValidTime(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }

  const time = new Date(value).getTime();
  return Number.isNaN(time) ? undefined : time;
}

function getActionDueAt(event: ApplicationProcessEvent): string | undefined {
  if (isInterviewProcessEvent(event)) {
    return event.scheduledAt;
  }

  if (event.type === 'assessment' || event.type === 'assignment' || event.type === 'offer') {
    return event.deadlineAt;
  }

  if (event.type === 'custom') {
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

  if (event.type === 'offer') {
    return 'offer_response';
  }

  return 'other';
}

function getOccurredAtLabel(event: ApplicationProcessEvent): string {
  if (event.type === 'assessment') {
    return '收到';
  }

  if (isInterviewProcessEvent(event)) {
    return '收到安排';
  }

  if (event.type === 'offer') {
    return '收到 Offer';
  }

  if (event.type === 'rejected') {
    return '收到拒信';
  }

  return '发生';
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
