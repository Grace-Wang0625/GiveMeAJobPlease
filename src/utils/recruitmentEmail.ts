import type { ApplicationProcessEvent, ApplicationProcessEventStatus, ApplicationProcessEventType } from '../types/job';
import type { ParsedRecruitmentEmail, ParsedRecruitmentEvent, RecruitmentEventDraft } from '../types/recruitmentEmail';
import { createJobId } from './jobFactory';
import { processEventTypeLabels } from './processEvents';

export function createRecruitmentEventDrafts(parsedEmail: ParsedRecruitmentEmail): RecruitmentEventDraft[] {
  return parsedEmail.events.map((event) => {
    const type = mapEventType(event.eventType);

    return {
      id: createJobId(),
      selected: true,
      type,
      title: event.title?.trim() || getDefaultTitle(type),
      roundLabel: event.roundLabel?.trim() || undefined,
      status: inferDraftStatus(event),
      occurredAt: normalizeIso(event.occurredAt),
      scheduledAt: normalizeIso(event.scheduledAt),
      completedAt: normalizeIso(event.completedAt),
      deadlineAt: normalizeIso(event.deadlineAt),
      rawDeadlineText: event.rawTimeText?.trim() || undefined,
      actionUrl: normalizeUrl(event.actionUrl),
      meetingUrl: normalizeUrl(event.meetingUrl),
      note: createEventNote(event),
      confidence: event.confidence,
      warnings: event.warnings,
      assessmentName: event.assessment?.name ?? undefined,
      assessmentContent: event.assessment?.content ?? undefined,
      assessmentPlatform: event.assessment?.platform ?? undefined,
      candidateId: event.assessment?.candidateId ?? undefined,
      accessCode: event.assessment?.accessCode ?? undefined,
      interviewFormat: event.interview?.format,
      interviewContent: event.interview?.content ?? undefined,
      interviewPlatform: event.interview?.platform ?? undefined,
      interviewAddress: event.interview?.address ?? undefined,
      meetingId: event.interview?.meetingId ?? undefined,
      meetingPassword: event.interview?.meetingPassword ?? undefined,
      timezone: event.timezone ?? undefined,
      timeIsAmbiguous: event.timeIsAmbiguous,
    };
  });
}

export function eventDraftToProcessEvent(
  draft: RecruitmentEventDraft,
  jobId: string,
  timestamp: string,
): ApplicationProcessEvent {
  return {
    id: draft.id,
    jobId,
    type: draft.type,
    title: draft.title?.trim() || getDefaultTitle(draft.type),
    roundLabel: draft.roundLabel?.trim() || undefined,
    status: draft.status ?? inferStatus(draft),
    occurredAt: draft.occurredAt,
    scheduledAt: draft.scheduledAt,
    completedAt: draft.completedAt,
    deadlineAt: draft.deadlineAt,
    rawDeadlineText: draft.rawDeadlineText,
    actionUrl: draft.actionUrl,
    meetingUrl: draft.meetingUrl,
    quickNote: draft.quickNote,
    note: createDraftNote(draft),
    isInterviewLike: draft.type === 'interview' || draft.type === 'hr_interview',
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function mapEventType(eventType: ParsedRecruitmentEvent['eventType']): ApplicationProcessEventType {
  if (eventType === 'assessment' || eventType === 'interview' || eventType === 'hr_interview' || eventType === 'offer' || eventType === 'rejected') {
    return eventType;
  }

  return 'custom';
}

function inferDraftStatus(event: ParsedRecruitmentEvent): ApplicationProcessEventStatus | undefined {
  if (event.completedAt || event.eventType === 'offer' || event.eventType === 'rejected') {
    return 'completed';
  }

  if (event.scheduledAt) {
    return 'scheduled';
  }

  if (event.deadlineAt) {
    return 'pending';
  }

  return undefined;
}

function inferStatus(draft: RecruitmentEventDraft): ApplicationProcessEvent['status'] {
  if (draft.completedAt || draft.type === 'offer' || draft.type === 'rejected' || draft.type === 'withdrawn') {
    return 'completed';
  }

  if (draft.scheduledAt) {
    return 'scheduled';
  }

  if (draft.deadlineAt) {
    return 'pending';
  }

  return undefined;
}

function getDefaultTitle(type: ApplicationProcessEventType): string {
  return processEventTypeLabels[type] ?? '其他';
}

function createEventNote(event: ParsedRecruitmentEvent): string | undefined {
  return joinNotes([
    event.summary,
    event.assessment?.content ? `测评内容：${event.assessment.content}` : undefined,
    event.assessment?.platform ? `测评平台：${event.assessment.platform}` : undefined,
    event.assessment?.candidateId ? `Candidate ID：${event.assessment.candidateId}` : undefined,
    event.assessment?.accessCode ? `Access Code：${event.assessment.accessCode}` : undefined,
    event.interview?.content ? `面试内容：${event.interview.content}` : undefined,
    event.interview?.platform ? `面试平台：${event.interview.platform}` : undefined,
    event.interview?.address ? `面试地址：${event.interview.address}` : undefined,
    event.interview?.meetingId ? `会议号：${event.interview.meetingId}` : undefined,
    event.interview?.meetingPassword ? `会议密码：${event.interview.meetingPassword}` : undefined,
    event.rawTimeText ? `原始时间：${event.rawTimeText}` : undefined,
    event.warnings.length ? `提醒：${event.warnings.join('；')}` : undefined,
  ]);
}

function createDraftNote(draft: RecruitmentEventDraft): string | undefined {
  return joinNotes([
    draft.note,
    draft.assessmentContent ? `测评内容：${draft.assessmentContent}` : undefined,
    draft.assessmentPlatform ? `测评平台：${draft.assessmentPlatform}` : undefined,
    draft.candidateId ? `Candidate ID：${draft.candidateId}` : undefined,
    draft.accessCode ? `Access Code：${draft.accessCode}` : undefined,
    draft.interviewContent ? `面试内容：${draft.interviewContent}` : undefined,
    draft.interviewPlatform ? `面试平台：${draft.interviewPlatform}` : undefined,
    draft.interviewAddress ? `面试地址：${draft.interviewAddress}` : undefined,
    draft.meetingId ? `会议号：${draft.meetingId}` : undefined,
    draft.meetingPassword ? `会议密码：${draft.meetingPassword}` : undefined,
    draft.warnings?.length ? `提醒：${draft.warnings.join('；')}` : undefined,
  ]);
}

function joinNotes(parts: Array<string | null | undefined>): string | undefined {
  const note = parts.filter((part): part is string => Boolean(part?.trim())).join('\n');
  return note || undefined;
}

function normalizeIso(value: string | null | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  const time = new Date(value).getTime();
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

function normalizeUrl(value: string | null | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
