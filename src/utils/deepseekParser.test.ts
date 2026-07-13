import { describe, expect, it, vi } from 'vitest';
import type { ExtractedEmailPage } from '../types/recruitmentEmail';
import { parseRecruitmentEmailWithDeepSeek } from './deepseekParser';

describe('parseRecruitmentEmailWithDeepSeek', () => {
  it('normalizes a structured assessment email response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  isRecruitmentEmail: true,
                  company: 'Acme',
                  normalizedCompany: 'Acme',
                  jobTitle: 'Data Analyst',
                  normalizedJobTitle: 'Data Analyst',
                  location: 'Shanghai',
                  normalizedLocation: 'shanghai',
                  externalJobId: 'REQ-123',
                  matchHints: {
                    company: 'Acme',
                    jobTitle: 'Data Analyst',
                    externalJobId: 'REQ-123',
                    senderDomain: 'acme.com',
                    mentionedDomains: ['hackerrank.com'],
                  },
                  events: [
                    {
                      eventType: 'assessment',
                      title: 'HackerRank OA',
                      roundLabel: null,
                      occurredAt: '2026-07-13T10:00:00+08:00',
                      scheduledAt: null,
                      completedAt: null,
                      deadlineAt: '2026-07-16T10:00:00+08:00',
                      rawTimeText: 'within 3 days of receiving this email',
                      timezone: 'Asia/Shanghai',
                      timeIsAmbiguous: false,
                      assessment: {
                        name: 'HackerRank OA',
                        content: 'SQL 与数据分析测评',
                        platform: 'HackerRank',
                        candidateId: 'C-001',
                        accessCode: 'ABC123',
                      },
                      interview: null,
                      actionUrl: 'https://hackerrank.com/test',
                      meetingUrl: null,
                      summary: '请完成 OA',
                      confidence: 0.91,
                      warnings: [],
                    },
                  ],
                  overallConfidence: 0.9,
                  warnings: [],
                }),
              },
            },
          ],
        }),
      })),
    );

    const parsed = await parseRecruitmentEmailWithDeepSeek(createEmailPage(), 'sk-test');

    expect(parsed.company).toBe('Acme');
    expect(parsed.externalJobId).toBe('REQ-123');
    expect(parsed.events[0]).toMatchObject({
      eventType: 'assessment',
      actionUrl: 'https://hackerrank.com/test',
      deadlineAt: '2026-07-16T02:00:00.000Z',
      assessment: {
        candidateId: 'C-001',
        accessCode: 'ABC123',
      },
    });

    vi.unstubAllGlobals();
  });

  it('clears invalid urls and times instead of passing them to the UI', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  isRecruitmentEmail: true,
                  company: null,
                  normalizedCompany: null,
                  jobTitle: null,
                  normalizedJobTitle: null,
                  location: null,
                  normalizedLocation: null,
                  externalJobId: null,
                  matchHints: {
                    company: null,
                    jobTitle: null,
                    externalJobId: null,
                    senderDomain: null,
                    mentionedDomains: [],
                  },
                  events: [
                    {
                      eventType: 'interview',
                      title: 'Technical Interview',
                      roundLabel: 'Technical Interview',
                      occurredAt: 'not-a-date',
                      scheduledAt: '2026-07-20T14:00:00+08:00',
                      completedAt: null,
                      deadlineAt: null,
                      rawTimeText: '2026-07-20 14:00',
                      timezone: 'Asia/Shanghai',
                      timeIsAmbiguous: false,
                      assessment: null,
                      interview: {
                        format: 'online',
                        content: 'Technical Interview',
                        platform: 'Zoom',
                        address: null,
                        meetingId: '123 456 789',
                        meetingPassword: 'PASS',
                      },
                      actionUrl: 'javascript:bad',
                      meetingUrl: 'https://zoom.us/j/123',
                      summary: null,
                      confidence: 2,
                      warnings: [],
                    },
                  ],
                  overallConfidence: -1,
                  warnings: [],
                }),
              },
            },
          ],
        }),
      })),
    );

    const parsed = await parseRecruitmentEmailWithDeepSeek(createEmailPage(), 'sk-test');

    expect(parsed.overallConfidence).toBe(0);
    expect(parsed.events[0].confidence).toBe(1);
    expect(parsed.events[0].occurredAt).toBeNull();
    expect(parsed.events[0].actionUrl).toBeNull();
    expect(parsed.events[0].meetingUrl).toBe('https://zoom.us/j/123');
    expect(parsed.events[0].warnings).toContain('occurredAt 不是有效 ISO 时间，已清空。');

    vi.unstubAllGlobals();
  });

  it('keeps display fields in the original email language and uses normalized fields only for matching', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  isRecruitmentEmail: true,
                  company: '字节跳动',
                  normalizedCompany: 'bytedance',
                  jobTitle: '数据分析师',
                  normalizedJobTitle: 'data analyst',
                  location: '新加坡',
                  normalizedLocation: 'singapore',
                  externalJobId: null,
                  matchHints: {
                    company: 'bytedance',
                    jobTitle: 'data analyst',
                    externalJobId: null,
                    senderDomain: 'bytedance.com',
                    mentionedDomains: [],
                  },
                  events: [],
                  overallConfidence: 0.9,
                  warnings: [],
                }),
              },
            },
          ],
        }),
      })),
    );

    const parsed = await parseRecruitmentEmailWithDeepSeek(createEmailPage(), 'sk-test');

    expect(parsed.company).toBe('字节跳动');
    expect(parsed.normalizedCompany).toBe('bytedance');
    expect(parsed.jobTitle).toBe('数据分析师');
    expect(parsed.normalizedJobTitle).toBe('data analyst');
    expect(parsed.location).toBe('新加坡');
    expect(parsed.normalizedLocation).toBe('singapore');

    vi.unstubAllGlobals();
  });

  it('does not allow sender domain to become the display company', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  isRecruitmentEmail: true,
                  company: 'jd.com',
                  normalizedCompany: 'jd',
                  jobTitle: '数据分析师',
                  normalizedJobTitle: 'data analyst',
                  location: null,
                  normalizedLocation: null,
                  externalJobId: null,
                  matchHints: {
                    company: null,
                    jobTitle: 'data analyst',
                    externalJobId: null,
                    senderDomain: 'jd.com',
                    mentionedDomains: [],
                  },
                  events: [],
                  overallConfidence: 0.7,
                  warnings: [],
                }),
              },
            },
          ],
        }),
      })),
    );

    const parsed = await parseRecruitmentEmailWithDeepSeek(createEmailPage(), 'sk-test');

    expect(parsed.company).toBeNull();
    expect(parsed.normalizedCompany).toBe('jd');
    expect(parsed.matchHints.senderDomain).toBe('jd.com');
    expect(parsed.warnings).toContain('company 看起来是域名，已清空展示公司，请用户确认。');

    vi.unstubAllGlobals();
  });

  it('keeps Chinese and English company display names as returned from the email language', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  isRecruitmentEmail: true,
                  company: '阿里巴巴',
                  normalizedCompany: 'alibaba',
                  jobTitle: '商业分析师',
                  normalizedJobTitle: 'business analyst',
                  location: null,
                  normalizedLocation: null,
                  externalJobId: null,
                  matchHints: {
                    company: 'alibaba',
                    jobTitle: 'business analyst',
                    externalJobId: null,
                    senderDomain: 'alibaba.com',
                    mentionedDomains: [],
                  },
                  events: [],
                  overallConfidence: 0.9,
                  warnings: [],
                }),
              },
            },
          ],
        }),
      })),
    );

    const parsed = await parseRecruitmentEmailWithDeepSeek(createEmailPage(), 'sk-test');

    expect(parsed.company).toBe('阿里巴巴');
    expect(parsed.normalizedCompany).toBe('alibaba');

    vi.unstubAllGlobals();
  });
});

function createEmailPage(): ExtractedEmailPage {
  return {
    provider: 'gmail',
    pageUrl: 'https://mail.google.com/mail/u/0/#inbox/test',
    subject: 'Assessment invitation',
    senderName: 'Acme Recruiting',
    senderEmail: 'recruiting@acme.com',
    sentAt: '2026-07-13T02:00:00.000Z',
    bodyText: 'Please complete the assessment within 3 days of receiving this email.',
    links: [{ text: 'Start Assessment', url: 'https://hackerrank.com/test' }],
  };
}
