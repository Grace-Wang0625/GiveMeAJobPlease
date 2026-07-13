import type { Job } from '../types/job';
import { normalizeCompanyForMatching, normalizeTitleForMatching } from './recruitmentMatcher';

export function matchesJobSearch(job: Pick<Job, 'company' | 'jobTitle' | 'location'>, query: string): boolean {
  const rawQuery = query.trim().toLowerCase();

  if (!rawQuery) {
    return true;
  }

  const rawSearchText = `${job.company} ${job.jobTitle} ${job.location}`.toLowerCase();
  if (rawSearchText.includes(rawQuery)) {
    return true;
  }

  const normalizedQuery = normalizeTitleForMatching(query);
  const normalizedTitle = normalizeTitleForMatching(job.jobTitle);
  const normalizedCompanyQuery = normalizeCompanyForMatching(query);
  const normalizedCompany = normalizeCompanyForMatching(job.company);

  return Boolean(
    (normalizedQuery && normalizedTitle.includes(normalizedQuery)) ||
      (normalizedCompanyQuery && normalizedCompany.includes(normalizedCompanyQuery)),
  );
}
