import type { Job, JobDraft } from '../types/job';
import { getSourceNameFromUrl, validateJobDraft } from './jobDraft';

export function createJobId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `job-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function createJobFromDraft(draft: JobDraft): Job {
  const validation = validateJobDraft(draft);

  if (!validation.normalizedDraft) {
    throw new Error(Object.values(validation.errors)[0] ?? '岗位信息不完整');
  }

  const normalizedDraft = validation.normalizedDraft;
  const timestamp = new Date().toISOString();
  const sourceName =
    normalizedDraft.sourceName?.trim() || getSourceNameFromUrl(normalizedDraft.sourceUrl) || undefined;
  const jobId = createJobId();

  return {
    id: jobId,
    sourceType: normalizedDraft.sourceType,
    company: normalizedDraft.company,
    jobTitle: normalizedDraft.jobTitle,
    location: normalizedDraft.location?.trim() || '未填写',
    salaryRange: normalizedDraft.salaryRange?.trim() || undefined,
    sourceUrl: normalizedDraft.sourceUrl,
    sourceName,
    resumeName: normalizedDraft.resumeName?.trim() ?? '',
    originalJd: normalizedDraft.originalJd,
    aiSummary: null,
    lifecycleStatus: 'active',
    currentStage: '已投递',
    createdAt: timestamp,
    updatedAt: timestamp,
    lastActivityAt: timestamp,
    deletedAt: undefined,
    descriptionOriginal: normalizedDraft.originalJd,
    descriptionSummary: '暂未生成 AI 摘要。',
    source: sourceName,
    timeline: [
      {
        id: createJobId(),
        jobId,
        type: 'application_submitted',
        title: '已投递',
        status: 'completed',
        occurredAt: timestamp,
        completedAt: timestamp,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    ],
  };
}
