import { describe, expect, it } from 'vitest';
import type { ParsedRecruitmentEmail, ParsedRecruitmentEvent } from '../types/recruitmentEmail';
import { applyProcessDerivedFields } from './processEvents';
import { createRecruitmentEventDrafts, eventDraftToProcessEvent } from './recruitmentEmail';

describe('recruitment email event drafts', () => {
  it('does not treat scheduledAt or deadlineAt as Last Activity', () => {
    const parsed = createParsedEmail([
      {
        ...createParsedEvent('interview'),
        title: '面试',
        occurredAt: '2026-07-01T00:00:00.000Z',
        scheduledAt: '2026-07-10T00:00:00.000Z',
      },
      {
        ...createParsedEvent('assessment'),
        title: '笔试 / OA',
        occurredAt: '2026-07-02T00:00:00.000Z',
        deadlineAt: '2026-07-20T00:00:00.000Z',
      },
    ]);
    const events = createRecruitmentEventDrafts(parsed).map((draft) =>
      eventDraftToProcessEvent(draft, 'job-1', '2026-07-03T00:00:00.000Z'),
    );

    const job = applyProcessDerivedFields(
      {
        id: 'job-1',
        sourceType: 'manual',
        company: 'Acme',
        jobTitle: 'Designer',
        location: '未填写',
        lifecycleStatus: 'active',
        currentStage: '已投递',
        createdAt: '2026-07-01T00:00:00.000Z',
        updatedAt: '2026-07-03T00:00:00.000Z',
        lastActivityAt: '2026-07-01T00:00:00.000Z',
        descriptionOriginal: 'JD',
        descriptionSummary: '',
        timeline: events,
      },
      '2026-07-01T00:00:00.000Z',
    );

    expect(job.lastActivityAt).toBe('2026-07-02T00:00:00.000Z');
  });

  it('keeps raw time text and structured details on imported events', () => {
    const parsed = createParsedEmail([
      {
        ...createParsedEvent('assessment'),
        title: '笔试 / OA',
        occurredAt: '2026-07-13T08:00:00.000Z',
        deadlineAt: '2026-07-15T15:59:00.000Z',
        rawTimeText: '请于7月15日23:59前完成作答',
        assessment: {
          name: '数据分析测评',
          content: 'SQL 与数据分析测评',
          platform: 'HackerRank',
          candidateId: 'C-001',
          accessCode: 'ABC123',
        },
      },
    ]);

    const [draft] = createRecruitmentEventDrafts(parsed);

    expect(draft.rawDeadlineText).toBe('请于7月15日23:59前完成作答');
    expect(draft.deadlineAt).toBe('2026-07-15T15:59:00.000Z');
    expect(draft.assessmentContent).toBe('SQL 与数据分析测评');
    expect(draft.candidateId).toBe('C-001');
  });
});

function createParsedEmail(events: ParsedRecruitmentEvent[]): ParsedRecruitmentEmail {
  return {
    isRecruitmentEmail: true,
    company: 'Acme',
    normalizedCompany: 'Acme',
    jobTitle: 'Designer',
    normalizedJobTitle: 'Designer',
    location: null,
    normalizedLocation: null,
    externalJobId: null,
    matchHints: {
      company: 'Acme',
      jobTitle: 'Designer',
      externalJobId: null,
      senderDomain: 'acme.com',
      mentionedDomains: [],
    },
    events,
    overallConfidence: 0.9,
    warnings: [],
  };
}

function createParsedEvent(eventType: ParsedRecruitmentEvent['eventType']): ParsedRecruitmentEvent {
  return {
    eventType,
    title: '事件',
    roundLabel: null,
    occurredAt: null,
    scheduledAt: null,
    completedAt: null,
    deadlineAt: null,
    rawTimeText: null,
    timezone: null,
    timeIsAmbiguous: false,
    assessment: null,
    interview: null,
    actionUrl: null,
    meetingUrl: null,
    summary: null,
    confidence: 0.9,
    warnings: [],
  };
}
