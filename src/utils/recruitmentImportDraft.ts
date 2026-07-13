import type { JobDraft } from '../types/job';
import type { PendingRecruitmentImport } from '../types/recruitmentEmail';

export type RecruitmentImportDisplayFields = {
  company: string;
  jobTitle: string;
  location: string;
};

export function getRecruitmentImportDisplayFields(importDraft: PendingRecruitmentImport): RecruitmentImportDisplayFields {
  return {
    company: importDraft.parsed.company?.trim() || '',
    jobTitle: importDraft.parsed.jobTitle?.trim() || '',
    location: importDraft.parsed.location?.trim() || '',
  };
}

export function createJobDraftFromRecruitmentImport(
  importDraft: PendingRecruitmentImport,
  fields: RecruitmentImportDisplayFields = getRecruitmentImportDisplayFields(importDraft),
): JobDraft {
  return {
    sourceType: 'email_page',
    company: fields.company.trim() || '未知公司',
    jobTitle: fields.jobTitle.trim() || '未知岗位',
    location: fields.location.trim(),
    salaryRange: '',
    sourceUrl: importDraft.emailPage.pageUrl,
    sourceName: '邮件',
    resumeName: '',
    originalJd: '',
  };
}
