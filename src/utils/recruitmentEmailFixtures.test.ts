import { describe, expect, it } from 'vitest';
import type { ParsedRecruitmentEmail, ParsedRecruitmentEvent } from '../types/recruitmentEmail';
import { createRecruitmentEventDrafts } from './recruitmentEmail';

describe('recruitment email sanitized fixtures', () => {
  it('covers OA, interview, offline, multi-event, rejected and offer conversion scenarios', () => {
    const cases = [
      createCase('A 明确 OA', [
        {
          ...event('assessment'),
          assessment: {
            name: 'HackerRank OA',
            content: 'SQL 与数据分析测评',
            platform: 'HackerRank',
            candidateId: 'C-001',
            accessCode: 'OA-888',
          },
          deadlineAt: '2026-07-16T10:00:00+08:00',
          actionUrl: 'https://example.test/assessment',
        },
      ]),
      createCase('B 相对截止时间', [
        {
          ...event('assessment'),
          deadlineAt: '2026-07-16T10:00:00+08:00',
          rawTimeText: 'within 3 days of receiving this email',
        },
      ]),
      createCase('C 面试链接与密码', [
        {
          ...event('interview'),
          scheduledAt: '2026-07-20T14:00:00+08:00',
          meetingUrl: 'https://zoom.us/j/123',
          interview: {
            format: 'online',
            content: 'Technical Interview',
            platform: 'Zoom',
            address: null,
            meetingId: '123 456 789',
            meetingPassword: 'PASS',
          },
        },
      ]),
      createCase('D 线下面试', [
        {
          ...event('interview'),
          scheduledAt: '2026-07-21T10:00:00+08:00',
          interview: {
            format: 'offline',
            content: 'Hiring Manager Interview',
            platform: null,
            address: '上海市示例路 1 号',
            meetingId: null,
            meetingPassword: null,
          },
        },
      ]),
      createCase('E 多个事件', [event('assessment'), event('interview')]),
      createCase('F 公司未显式标记', [event('assessment')], { company: 'Example Brand' }),
      createCase('G 岗位在正文中间', [event('interview')], { jobTitle: 'Data Analyst Intern' }),
      createCase('H 多个无关链接', [{ ...event('assessment'), actionUrl: 'https://example.test/start-test' }]),
      createCase('I 信息不足', [event('assessment')], { company: null, jobTitle: null, warnings: ['公司和岗位不足，未编造。'] }),
      createCase('J Rejected', [event('rejected')]),
      createCase('K Offer', [{ ...event('offer'), deadlineAt: '2026-07-18T10:00:00+08:00' }]),
    ];

    const drafts = cases.flatMap(createRecruitmentEventDrafts);

    expect(cases).toHaveLength(11);
    expect(drafts).toHaveLength(12);
    expect(drafts.some((draft) => draft.accessCode === 'OA-888')).toBe(true);
    expect(drafts.some((draft) => draft.meetingPassword === 'PASS')).toBe(true);
    expect(drafts.some((draft) => draft.interviewAddress === '上海市示例路 1 号')).toBe(true);
    expect(drafts.some((draft) => draft.type === 'rejected')).toBe(true);
    expect(drafts.some((draft) => draft.type === 'offer')).toBe(true);
  });
});

function createCase(
  label: string,
  events: ParsedRecruitmentEvent[],
  overrides: Partial<ParsedRecruitmentEmail> = {},
): ParsedRecruitmentEmail {
  return {
    isRecruitmentEmail: true,
    company: 'Example Co',
    normalizedCompany: 'Example Co',
    jobTitle: 'Product Designer',
    normalizedJobTitle: 'Product Designer',
    location: 'Remote',
    normalizedLocation: 'remote',
    externalJobId: 'REQ-001',
    matchHints: {
      company: 'Example Co',
      jobTitle: 'Product Designer',
      externalJobId: 'REQ-001',
      senderDomain: 'example.test',
      mentionedDomains: ['example.test'],
    },
    events: events.map((item) => ({ ...item, summary: item.summary ?? label })),
    overallConfidence: 0.9,
    warnings: [],
    ...overrides,
  };
}

function event(eventType: ParsedRecruitmentEvent['eventType']): ParsedRecruitmentEvent {
  return {
    eventType,
    title: eventType === 'assessment' ? '笔试 / OA' : eventType === 'interview' ? '面试' : eventType,
    roundLabel: null,
    occurredAt: '2026-07-13T10:00:00+08:00',
    scheduledAt: null,
    completedAt: null,
    deadlineAt: null,
    rawTimeText: null,
    timezone: 'Asia/Shanghai',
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
