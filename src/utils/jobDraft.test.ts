import { describe, expect, it } from 'vitest';
import type { JobDraft } from '../types/job';
import { validateJobDraft } from './jobDraft';

const baseDraft: JobDraft = {
  sourceType: 'manual',
  company: 'Acme',
  jobTitle: 'Designer',
  location: '',
  salaryRange: '',
  sourceUrl: '',
  sourceName: '',
  resumeName: '',
  originalJd: 'Job description',
};

describe('job draft validation', () => {
  it('allows manual drafts without sourceUrl', () => {
    const result = validateJobDraft(baseDraft);

    expect(result.normalizedDraft?.sourceUrl).toBeUndefined();
    expect(result.errors.sourceUrl).toBeUndefined();
  });

  it('normalizes manual sourceUrl when provided', () => {
    const result = validateJobDraft({ ...baseDraft, sourceUrl: 'example.com/jobs/1' });

    expect(result.normalizedDraft?.sourceUrl).toBe('https://example.com/jobs/1');
  });

  it('requires sourceUrl for web capture drafts', () => {
    const result = validateJobDraft({ ...baseDraft, sourceType: 'web_capture', sourceUrl: '' });

    expect(result.normalizedDraft).toBeUndefined();
    expect(result.errors.sourceUrl).toBe('网页识别的岗位必须保留岗位链接');
  });
});
