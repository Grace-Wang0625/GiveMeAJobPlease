import { describe, expect, it } from 'vitest';
import type { Job } from '../types/job';
import type { ParsedRecruitmentEmail } from '../types/recruitmentEmail';
import { matchParsedEmailToJobs, normalizeTitleForMatching } from './recruitmentMatcher';

describe('matchParsedEmailToJobs', () => {
  it('matches local jobs from structured DeepSeek fields without reading raw email text', () => {
    const parsed = createParsedEmail({
      company: '京东',
      normalizedCompany: '京东',
      jobTitle: '数据分析',
      normalizedJobTitle: '数据分析',
      matchHints: {
        company: '京东',
        jobTitle: '数据分析',
        externalJobId: null,
        senderDomain: 'jd.com',
        mentionedDomains: ['jd.com'],
      },
    });
    const jobs = [createJob('job-jd', '京东', '数据分析师', 'https://campus.jd.com/job/123')];

    const [candidate] = matchParsedEmailToJobs(parsed, jobs);

    expect(candidate).toMatchObject({
      jobId: 'job-jd',
      confidence: 'high',
    });
    expect(candidate.reasons).toContain('公司名称一致');
  });

  it('does not match only by company when title conflicts strongly', () => {
    const parsed = createParsedEmail({
      company: 'Acme',
      normalizedCompany: 'Acme',
      jobTitle: 'Backend Engineer',
      normalizedJobTitle: 'Backend Engineer',
    });
    const jobs = [createJob('job-designer', 'Acme', 'Product Designer')];

    const [candidate] = matchParsedEmailToJobs(parsed, jobs);

    expect(candidate.confidence).not.toBe('high');
  });

  it('normalizes titles for matching without stemming or damaging analyst', () => {
    expect(normalizeTitleForMatching('数据分析师')).toBe('data analyst');
    expect(normalizeTitleForMatching('数据分析')).toBe('data analyst');
    expect(normalizeTitleForMatching('Senior Data Analyst')).toBe('senior data analyst');
    expect(normalizeTitleForMatching('Data Analyst')).toBe('data analyst');
    expect(normalizeTitleForMatching('Data Analyst')).not.toContain('analysi');
  });

  it('uses company aliases and sender domains for matching without changing display names', () => {
    const parsed = createParsedEmail({
      company: null,
      normalizedCompany: null,
      jobTitle: '数据分析师',
      normalizedJobTitle: 'data analyst',
      matchHints: {
        company: null,
        jobTitle: 'data analyst',
        externalJobId: null,
        senderDomain: 'jd.com',
        mentionedDomains: [],
      },
    });
    const jobs = [createJob('job-jd', '京东', '数据分析师')];

    const [candidate] = matchParsedEmailToJobs(parsed, jobs);

    expect(candidate.jobId).toBe('job-jd');
    expect(candidate.reasons).toContain('发件人域名与京东匹配');
    expect(jobs[0].company).toBe('京东');
  });
});

function createParsedEmail(overrides: Partial<ParsedRecruitmentEmail>): ParsedRecruitmentEmail {
  return {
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
    events: [],
    overallConfidence: 0.9,
    warnings: [],
    ...overrides,
  };
}

function createJob(id: string, company: string, jobTitle: string, sourceUrl?: string): Job {
  return {
    id,
    sourceType: 'manual',
    company,
    jobTitle,
    location: '未填写',
    lifecycleStatus: 'active',
    currentStage: '已投递',
    createdAt: '2026-07-01T00:00:00.000Z',
    updatedAt: '2026-07-01T00:00:00.000Z',
    lastActivityAt: '2026-07-01T00:00:00.000Z',
    sourceUrl,
    descriptionOriginal: 'JD',
    descriptionSummary: '',
    timeline: [],
  };
}
