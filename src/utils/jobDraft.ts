import type { JobDraft } from '../types/job';

export type JobDraftValidationResult = {
  normalizedDraft?: JobDraft;
  errors: Partial<Record<keyof JobDraft, string>>;
};

export function validateJobDraft(draft: JobDraft): JobDraftValidationResult {
  const errors: Partial<Record<keyof JobDraft, string>> = {};
  const company = draft.company.trim();
  const jobTitle = draft.jobTitle.trim();
  const originalJd = draft.originalJd.trim();
  const sourceUrl = draft.sourceUrl?.trim() ?? '';

  if (!company) {
    errors.company = '请输入公司名称';
  }

  if (!jobTitle) {
    errors.jobTitle = '请输入岗位名称';
  }

  if (draft.sourceType !== 'email_page' && !originalJd) {
    errors.originalJd = '请粘贴原始 JD';
  }

  if (draft.sourceType === 'web_capture' && !sourceUrl) {
    errors.sourceUrl = '网页识别的岗位必须保留岗位链接';
  }

  if (sourceUrl && !isReasonableUrl(sourceUrl)) {
    errors.sourceUrl = '请输入有效的网址';
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  return {
    errors: {},
    normalizedDraft: {
      sourceType: draft.sourceType,
      company,
      jobTitle,
      location: draft.location?.trim() ?? '',
      salaryRange: draft.salaryRange?.trim() ?? '',
      sourceUrl: sourceUrl ? normalizeSourceUrl(sourceUrl) : undefined,
      sourceName: draft.sourceName?.trim() ?? '',
      resumeName: draft.resumeName?.trim() ?? '',
      originalJd,
    },
  };
}

export function normalizeSourceUrl(value: string): string {
  const trimmedValue = value.trim();
  const valueWithProtocol = /^https?:\/\//i.test(trimmedValue) ? trimmedValue : `https://${trimmedValue}`;

  return new URL(valueWithProtocol).toString();
}

export function isReasonableUrl(value: string): boolean {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return false;
  }

  const valueWithProtocol = /^https?:\/\//i.test(trimmedValue) ? trimmedValue : `https://${trimmedValue}`;

  try {
    const url = new URL(valueWithProtocol);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      Boolean(url.hostname.includes('.') && !url.hostname.startsWith('.') && !url.hostname.endsWith('.'))
    );
  } catch {
    return false;
  }
}

export function getSourceNameFromUrl(value?: string): string {
  if (!value) {
    return '';
  }

  const hostname = new URL(value).hostname.replace(/^www\./, '');

  if (/linkedin\.com$/i.test(hostname) || hostname === 'linkedin.com') {
    return 'LinkedIn';
  }

  const parts = hostname.split('.');
  const candidate = parts.length > 2 && parts[0] === 'careers' ? parts[1] : parts[0];

  return candidate ? `${candidate[0].toUpperCase()}${candidate.slice(1)} Website` : '公司官网';
}
