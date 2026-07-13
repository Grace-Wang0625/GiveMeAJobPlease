import { describe, expect, it } from 'vitest';
import type { PendingRecruitmentImport } from '../types/recruitmentEmail';
import { createJobDraftFromRecruitmentImport } from './recruitmentImportDraft';

describe('createJobDraftFromRecruitmentImport', () => {
  it('uses display company and never falls back to sender domain', () => {
    const draft = createJobDraftFromRecruitmentImport(createPendingImport({ company: null, normalizedCompany: 'jd' }));

    expect(draft.company).toBe('未知公司');
    expect(draft.company).not.toBe('jd.com');
  });

  it('preserves Chinese company names in formal job drafts', () => {
    const draft = createJobDraftFromRecruitmentImport(createPendingImport({ company: '京东', normalizedCompany: 'jd' }));

    expect(draft.company).toBe('京东');
    expect(draft.jobTitle).toBe('数据分析师');
  });
});

function createPendingImport(overrides: Partial<PendingRecruitmentImport['parsed']>): PendingRecruitmentImport {
  return {
    id: 'import-1',
    emailPage: {
      provider: 'gmail',
      pageUrl: 'https://mail.google.com/mail/u/0/#inbox/test',
      subject: '招聘邮件',
      senderName: null,
      senderEmail: 'recruiter@jd.com',
      sentAt: null,
      bodyTextLength: 100,
      linksCount: 0,
    },
    parsed: {
      isRecruitmentEmail: true,
      company: '京东',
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
      overallConfidence: 0.8,
      warnings: [],
      ...overrides,
    },
    eventDrafts: [],
    matchCandidates: [],
    createdAt: '2026-07-13T00:00:00.000Z',
  };
}
