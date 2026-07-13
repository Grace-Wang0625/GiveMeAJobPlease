import type {
  ApplicationProcessEvent,
  Job,
  JobDraftSource,
  JobDraft,
  JobLifecycleStatus,
  JobStage,
  NextAction,
  NextActionType,
} from '../types/job';
import type { EmailParseDebugRecord, PendingEmailDraft, PendingRecruitmentImport } from '../types/recruitmentEmail';
import {
  applyProcessDerivedFields,
  isProcessEventType,
  mapLegacyEventType,
  processEventTypeLabels,
} from './processEvents';

export const JOB_STORAGE_KEY = 'job-tracker.jobs.v1';
export const CAPTURE_DRAFT_STORAGE_KEY = 'job-tracker.captureDraft.v1';
export const PENDING_RECRUITMENT_IMPORT_STORAGE_KEY = 'job-tracker.pendingRecruitmentImport.v1';
export const PENDING_EMAIL_DRAFTS_STORAGE_KEY = 'job-tracker.pendingEmailDrafts.v1';
export const EMAIL_PARSE_DEBUG_STORAGE_KEY = 'job-tracker.lastEmailParseDebug.v1';
const LEGACY_JOB_STORAGE_KEYS = ['job-tracker.jobs'];

type ChromeStorageArea = {
  get: (keys: string | string[] | Record<string, unknown> | null) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
  remove: (keys: string | string[]) => Promise<void>;
};

type ChromeStorageChange = {
  oldValue?: unknown;
  newValue?: unknown;
};

type ChromeStorageOnChanged = {
  addListener: (callback: (changes: Record<string, ChromeStorageChange>, areaName: string) => void) => void;
  removeListener: (callback: (changes: Record<string, ChromeStorageChange>, areaName: string) => void) => void;
};

type ChromeLike = {
  storage?: {
    local?: ChromeStorageArea;
    onChanged?: ChromeStorageOnChanged;
  };
};

export type JobStorage = {
  loadJobs: () => Promise<Job[]>;
  saveJobs: (jobs: Job[]) => Promise<void>;
  clearJobs: () => Promise<void>;
};

type LegacyLifecycleStatus = JobLifecycleStatus | 'archived';
type LegacyJob = Partial<Omit<Job, 'lifecycleStatus' | 'currentStage' | 'sourceType' | 'timeline'>> & {
  currentStage?: JobStage | 'Archived' | 'Offer' | 'Rejected';
  lifecycleStatus?: LegacyLifecycleStatus;
  sourceType?: JobDraftSource | 'automatic';
  timeline?: unknown;
};

const validStages: JobStage[] = [
  '已保存',
  '已投递',
  '面试',
  'HR 面',
  '作业',
  'Saved',
  'Applied',
  'OA',
  'Recruiter Screen',
  'Interview',
  'HR Interview',
  'Take-home',
];

export async function loadJobs(): Promise<Job[]> {
  const storage = getStorageAdapter();
  return storage.loadJobs();
}

export async function saveJobs(jobs: Job[]): Promise<void> {
  const storage = getStorageAdapter();
  await storage.saveJobs(jobs);
}

export async function clearJobs(): Promise<void> {
  const storage = getStorageAdapter();
  await storage.clearJobs();
}

export async function saveCaptureDraft(draft: JobDraft): Promise<void> {
  const chromeStorage = getChromeStorage();

  if (chromeStorage) {
    await chromeStorage.set({ [CAPTURE_DRAFT_STORAGE_KEY]: draft });
    return;
  }

  window.localStorage.setItem(CAPTURE_DRAFT_STORAGE_KEY, JSON.stringify(draft));
}

export async function loadCaptureDraft(): Promise<JobDraft | null> {
  const chromeStorage = getChromeStorage();

  if (chromeStorage) {
    const stored = await chromeStorage.get(CAPTURE_DRAFT_STORAGE_KEY);
    await chromeStorage.remove(CAPTURE_DRAFT_STORAGE_KEY);
    return normalizeCaptureDraft(stored[CAPTURE_DRAFT_STORAGE_KEY]);
  }

  const value = window.localStorage.getItem(CAPTURE_DRAFT_STORAGE_KEY);
  window.localStorage.removeItem(CAPTURE_DRAFT_STORAGE_KEY);

  if (!value) {
    return null;
  }

  try {
    return normalizeCaptureDraft(JSON.parse(value));
  } catch {
    return null;
  }
}

export async function savePendingRecruitmentImport(draft: PendingRecruitmentImport): Promise<void> {
  const chromeStorage = getChromeStorage();

  if (chromeStorage) {
    await chromeStorage.set({ [PENDING_RECRUITMENT_IMPORT_STORAGE_KEY]: draft });
    return;
  }

  window.localStorage.setItem(PENDING_RECRUITMENT_IMPORT_STORAGE_KEY, JSON.stringify(draft));
}

export async function loadPendingRecruitmentImport(): Promise<PendingRecruitmentImport | null> {
  const chromeStorage = getChromeStorage();

  if (chromeStorage) {
    const stored = await chromeStorage.get(PENDING_RECRUITMENT_IMPORT_STORAGE_KEY);
    await chromeStorage.remove(PENDING_RECRUITMENT_IMPORT_STORAGE_KEY);
    return normalizePendingRecruitmentImport(stored[PENDING_RECRUITMENT_IMPORT_STORAGE_KEY]);
  }

  const value = window.localStorage.getItem(PENDING_RECRUITMENT_IMPORT_STORAGE_KEY);
  window.localStorage.removeItem(PENDING_RECRUITMENT_IMPORT_STORAGE_KEY);

  if (!value) {
    return null;
  }

  try {
    return normalizePendingRecruitmentImport(JSON.parse(value));
  } catch {
    return null;
  }
}

export async function addPendingEmailDraft(draft: PendingEmailDraft): Promise<void> {
  const chromeStorage = getChromeStorage();
  const currentDrafts = await loadPendingEmailDrafts();
  const nextDrafts = [draft, ...currentDrafts].slice(0, 20);

  if (chromeStorage) {
    await chromeStorage.set({ [PENDING_EMAIL_DRAFTS_STORAGE_KEY]: nextDrafts });
    return;
  }

  window.localStorage.setItem(PENDING_EMAIL_DRAFTS_STORAGE_KEY, JSON.stringify(nextDrafts));
}

export async function saveEmailParseDebugRecord(record: EmailParseDebugRecord): Promise<void> {
  const chromeStorage = getChromeStorage();

  if (chromeStorage) {
    await chromeStorage.set({ [EMAIL_PARSE_DEBUG_STORAGE_KEY]: record });
    return;
  }

  window.localStorage.setItem(EMAIL_PARSE_DEBUG_STORAGE_KEY, JSON.stringify(record));
}

export async function loadEmailParseDebugRecord(): Promise<EmailParseDebugRecord | null> {
  const chromeStorage = getChromeStorage();
  const value = chromeStorage
    ? (await chromeStorage.get(EMAIL_PARSE_DEBUG_STORAGE_KEY))[EMAIL_PARSE_DEBUG_STORAGE_KEY]
    : window.localStorage.getItem(EMAIL_PARSE_DEBUG_STORAGE_KEY);

  if (typeof value === 'string') {
    try {
      return normalizeEmailParseDebugRecord(JSON.parse(value));
    } catch {
      return null;
    }
  }

  return normalizeEmailParseDebugRecord(value);
}

export async function loadPendingEmailDrafts(): Promise<PendingEmailDraft[]> {
  const chromeStorage = getChromeStorage();
  const value = chromeStorage
    ? (await chromeStorage.get(PENDING_EMAIL_DRAFTS_STORAGE_KEY))[PENDING_EMAIL_DRAFTS_STORAGE_KEY]
    : window.localStorage.getItem(PENDING_EMAIL_DRAFTS_STORAGE_KEY);

  if (typeof value === 'string') {
    try {
      return normalizePendingEmailDrafts(JSON.parse(value));
    } catch {
      return [];
    }
  }

  return normalizePendingEmailDrafts(value);
}

export function subscribeCaptureDraftChanges(onDraftAvailable: () => void): () => void {
  const onChanged = getChromeStorageChangeEvent();

  if (!onChanged) {
    return () => undefined;
  }

  const listener = (changes: Record<string, ChromeStorageChange>, areaName: string) => {
    if (areaName === 'local' && changes[CAPTURE_DRAFT_STORAGE_KEY]?.newValue !== undefined) {
      onDraftAvailable();
    }
  };

  onChanged.addListener(listener);

  return () => onChanged.removeListener(listener);
}

export function subscribePendingRecruitmentImportChanges(onImportAvailable: () => void): () => void {
  const onChanged = getChromeStorageChangeEvent();

  if (!onChanged) {
    return () => undefined;
  }

  const listener = (changes: Record<string, ChromeStorageChange>, areaName: string) => {
    if (areaName === 'local' && changes[PENDING_RECRUITMENT_IMPORT_STORAGE_KEY]?.newValue !== undefined) {
      onImportAvailable();
    }
  };

  onChanged.addListener(listener);

  return () => onChanged.removeListener(listener);
}

export function createJobStorage(): JobStorage {
  const chromeStorage = getChromeStorage();

  return chromeStorage ? createChromeStorageAdapter(chromeStorage) : createLocalStorageAdapter();
}

function getStorageAdapter(): JobStorage {
  return createJobStorage();
}

function createChromeStorageAdapter(chromeStorage: ChromeStorageArea): JobStorage {
  return {
    async loadJobs() {
      try {
        const stored = await chromeStorage.get(JOB_STORAGE_KEY);
        const storedValue = stored[JOB_STORAGE_KEY];

        if (storedValue !== undefined) {
          return migrateStoredJobs(storedValue);
        }

        const migratedLocalJobs = readLocalStorageJobs();
        if (migratedLocalJobs.length > 0) {
          await chromeStorage.set({ [JOB_STORAGE_KEY]: migratedLocalJobs });
          return migratedLocalJobs;
        }

        return [];
      } catch (error) {
        console.error('Failed to load jobs from chrome.storage.local.', error);
        return [];
      }
    },
    async saveJobs(jobs: Job[]) {
      try {
        await chromeStorage.set({ [JOB_STORAGE_KEY]: migrateJobs(jobs) });
      } catch (error) {
        console.error('Failed to save jobs to chrome.storage.local.', error);
      }
    },
    async clearJobs() {
      try {
        await chromeStorage.remove(JOB_STORAGE_KEY);
      } catch (error) {
        console.error('Failed to clear jobs from chrome.storage.local.', error);
      }
    },
  };
}

function createLocalStorageAdapter(): JobStorage {
  return {
    async loadJobs() {
      return readLocalStorageJobs();
    },
    async saveJobs(jobs: Job[]) {
      try {
        window.localStorage.setItem(JOB_STORAGE_KEY, JSON.stringify(migrateJobs(jobs)));
      } catch (error) {
        console.error('Failed to save jobs to localStorage.', error);
      }
    },
    async clearJobs() {
      try {
        window.localStorage.removeItem(JOB_STORAGE_KEY);
      } catch (error) {
        console.error('Failed to clear jobs from localStorage.', error);
      }
    },
  };
}

function readLocalStorageJobs(): Job[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }

  const storedValue = window.localStorage.getItem(JOB_STORAGE_KEY);
  const legacyStoredValue = storedValue ? null : getLegacyStoredValue();
  const valueToRead = storedValue ?? legacyStoredValue;

  if (!valueToRead) {
    return [];
  }

  try {
    const parsedValue: unknown = JSON.parse(valueToRead);
    const migratedJobs = migrateJobs(parsedValue);

    window.localStorage.setItem(JOB_STORAGE_KEY, JSON.stringify(migratedJobs));
    return migratedJobs;
  } catch (error) {
    console.error('Failed to parse stored jobs.', error);
    return [];
  }
}

function migrateStoredJobs(value: unknown): Job[] {
  if (typeof value === 'string') {
    try {
      return migrateJobs(JSON.parse(value));
    } catch {
      return [];
    }
  }

  return migrateJobs(value);
}

function getLegacyStoredValue(): string | null {
  for (const key of LEGACY_JOB_STORAGE_KEYS) {
    const value = window.localStorage.getItem(key);

    if (value) {
      return value;
    }
  }

  return null;
}

function getChromeStorage(): ChromeStorageArea | undefined {
  const chromeLike = (globalThis as { chrome?: ChromeLike }).chrome;
  return chromeLike?.storage?.local;
}

function getChromeStorageChangeEvent(): ChromeStorageOnChanged | undefined {
  const chromeLike = (globalThis as { chrome?: ChromeLike }).chrome;
  return chromeLike?.storage?.onChanged;
}

function normalizeCaptureDraft(value: unknown): JobDraft | null {
  if (!isRecord(value)) {
    return null;
  }

  const sourceType =
    value.sourceType === 'email_page'
      ? 'email_page'
      : value.sourceType === 'web_capture' || value.sourceType === 'automatic'
        ? 'web_capture'
        : 'manual';

  return {
    sourceType,
    company: getString(value.company, ''),
    jobTitle: getString(value.jobTitle, ''),
    location: getOptionalString(value.location) ?? '',
    salaryRange: getOptionalString(value.salaryRange) ?? '',
    sourceUrl: getOptionalString(value.sourceUrl) ?? '',
    sourceName: getOptionalString(value.sourceName) ?? '',
    resumeName: getOptionalString(value.resumeName) ?? '',
    originalJd: getString(value.originalJd, ''),
  };
}

export function migrateJobs(rawData: unknown): Job[] {
  if (!Array.isArray(rawData)) {
    console.error('Stored jobs data is not an array. Falling back to safe data.');
    return [];
  }

  return rawData
    .map((rawJob, index) => migrateJob(rawJob, index))
    .filter((job): job is Job => Boolean(job));
}

function migrateJob(rawJob: unknown, index: number): Job | null {
  if (!isRecord(rawJob)) {
    return null;
  }

  const job = rawJob as LegacyJob;
  const company = getString(job.company, '未知公司');
  const jobTitle = getString(job.jobTitle, '未命名岗位');
  const lastActivityAt = getValidIsoDate(job.lastActivityAt, getValidIsoDate(job.createdAt, new Date().toISOString()));
  const createdAt = getValidIsoDate(job.createdAt, lastActivityAt);
  const sourceName = getOptionalString(job.sourceName) ?? getOptionalString(job.source);
  const originalJd = getOptionalString(job.originalJd) ?? getString(job.descriptionOriginal, '');
  const aiSummary = job.aiSummary === null ? null : getOptionalString(job.aiSummary);

  const jobId = getString(job.id, `migrated-job-${index}-${Date.now()}`);
  const normalizedNextAction = normalizeNextAction(job.nextAction);
  const normalizedTimeline = Array.isArray(job.timeline)
    ? job.timeline.map((event) => normalizeTimelineEvent(event, getString(job.id, `migrated-job-${index}`))).filter((event): event is ApplicationProcessEvent => Boolean(event))
    : [];
  const timelineWithMigratedNextAction = mergeNextActionIntoTimeline(normalizedTimeline, normalizedNextAction, jobId, lastActivityAt);

  return applyProcessDerivedFields({
    id: jobId,
    sourceType:
      job.sourceType === 'email_page'
        ? 'email_page'
        : job.sourceType === 'web_capture' || job.sourceType === 'automatic'
          ? 'web_capture'
          : 'manual',
    company,
    jobTitle,
    location: getString(job.location, '未填写'),
    sourceUrl: getOptionalString(job.sourceUrl),
    sourceName,
    resumeName: getOptionalString(job.resumeName),
    originalJd,
    aiSummary,
    lifecycleStatus: normalizeLifecycleStatus(job),
    currentStage: normalizeCurrentStage(job.currentStage),
    createdAt,
    updatedAt: getValidIsoDate(job.updatedAt, createdAt),
    lastActivityAt,
    deletedAt: getOptionalString(job.deletedAt),
    nextAction: normalizedNextAction,
    descriptionOriginal: getString(job.descriptionOriginal, originalJd),
    descriptionSummary: getString(job.descriptionSummary, aiSummary ?? '暂未生成 AI 摘要。'),
    salaryRange: getOptionalString(job.salaryRange),
    source: sourceName,
    contact: getOptionalString(job.contact),
    timeline: timelineWithMigratedNextAction,
  }, createdAt);
}

function normalizeLifecycleStatus(job: LegacyJob): JobLifecycleStatus {
  if (job.lifecycleStatus === 'archived') {
    return 'active';
  }

  if (job.lifecycleStatus === 'active' || job.lifecycleStatus === 'offer' || job.lifecycleStatus === 'rejected') {
    return job.lifecycleStatus;
  }

  if (job.currentStage === 'Offer') {
    return 'offer';
  }

  if (job.currentStage === 'Rejected') {
    return 'rejected';
  }

  return 'active';
}

function normalizeCurrentStage(stage: LegacyJob['currentStage']): JobStage {
  if (stage === 'Archived' || stage === 'Offer' || stage === 'Rejected' || !stage) {
    return '已保存';
  }

  return validStages.includes(stage) ? stage : '已保存';
}

function normalizeTimelineEvent(value: unknown, jobId: string): ApplicationProcessEvent | null {
  if (!isRecord(value)) {
    return null;
  }

  if (typeof value.id !== 'string' || typeof value.type !== 'string' || typeof value.title !== 'string') {
    return null;
  }

  const eventType = isProcessEventType(value.type) ? value.type : mapLegacyEventType(value.type, value.title);

  if (!eventType) {
    return null;
  }

  const occurredAt = getValidIsoDate(
    value.occurredAt,
    getValidIsoDate(value.createdAt, new Date().toISOString()),
  );
  const createdAt = getValidIsoDate(value.createdAt, occurredAt);
  const completedAt =
    getOptionalValidIsoDate(value.completedAt) ??
    inferCompletedAt(eventType, getOptionalValidIsoDate(value.updatedAt) ?? occurredAt);
  const scheduledAt = getOptionalValidIsoDate(value.scheduledAt);
  const deadlineAt = getOptionalValidIsoDate(value.deadlineAt);

  return {
    id: value.id,
    jobId,
    type: eventType,
    title: normalizeProcessTitle(eventType, value.title),
    roundLabel: getOptionalString(value.roundLabel),
    status: normalizeProcessStatus(value.status, eventType, Boolean(scheduledAt), Boolean(completedAt)),
    scheduledAt,
    completedAt,
    deadlineAt,
    rawDeadlineText: getOptionalString(value.rawDeadlineText),
    actionUrl: getOptionalString(value.actionUrl),
    meetingUrl: getOptionalString(value.meetingUrl),
    sourceEmailId: getOptionalString(value.sourceEmailId),
    quickNote: getOptionalString(value.quickNote) ?? legacyQuickNoteToText(value.interviewQuickNote),
    isInterviewLike: typeof value.isInterviewLike === 'boolean' ? value.isInterviewLike : undefined,
    createdAt,
    updatedAt: getValidIsoDate(value.updatedAt, createdAt),
    occurredAt,
    note: getOptionalString(value.note),
  };
}

function normalizePendingRecruitmentImport(value: unknown): PendingRecruitmentImport | null {
  if (!isRecord(value) || typeof value.id !== 'string' || !isRecord(value.parsed) || !Array.isArray(value.eventDrafts)) {
    return null;
  }

  const emailPage = isRecord(value.emailPage) ? value.emailPage : {};

  return {
    ...(value as PendingRecruitmentImport),
    emailPage: {
      provider:
        emailPage.provider === 'gmail' || emailPage.provider === 'outlook' || emailPage.provider === 'qq' || emailPage.provider === '163'
          ? emailPage.provider
          : 'unknown',
      pageUrl: getString(emailPage.pageUrl, getString(emailPage.url, '')),
      subject: getOptionalString(emailPage.subject) ?? null,
      senderName: getOptionalString(emailPage.senderName) ?? getOptionalString(emailPage.sender) ?? null,
      senderEmail: getOptionalString(emailPage.senderEmail) ?? null,
      sentAt: getOptionalString(emailPage.sentAt) ?? null,
      bodyTextLength: typeof emailPage.bodyTextLength === 'number' ? emailPage.bodyTextLength : 0,
      linksCount: typeof emailPage.linksCount === 'number' ? emailPage.linksCount : 0,
    },
  };
}

function normalizeEmailParseDebugRecord(value: unknown): EmailParseDebugRecord | null {
  if (!isRecord(value) || typeof value.id !== 'string') {
    return null;
  }

  if (isRecord(value.emailPage)) {
    return {
      id: value.id,
      createdAt: getString(value.createdAt, new Date().toISOString()),
      status: value.status === 'parsed' || value.status === 'failed' ? value.status : 'started',
      message: getOptionalString(value.message),
      provider:
        value.emailPage.provider === 'gmail' ||
        value.emailPage.provider === 'outlook' ||
        value.emailPage.provider === 'qq' ||
        value.emailPage.provider === '163'
          ? value.emailPage.provider
          : 'unknown',
      subjectCaptured: Boolean(value.emailPage.subject),
      sentAtCaptured: Boolean(value.emailPage.sentAt),
      bodyTextLength: getString(value.emailPage.bodyText, '').length,
      linksCount: Array.isArray(value.emailPage.links) ? value.emailPage.links.length : 0,
      parsed: isRecord(value.parsed) ? (value.parsed as EmailParseDebugRecord['parsed']) : undefined,
    };
  }

  return value as EmailParseDebugRecord;
}

function normalizePendingEmailDrafts(value: unknown): PendingEmailDraft[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((draft): draft is PendingEmailDraft => isRecord(draft) && typeof draft.id === 'string');
}

function normalizeNextAction(value: unknown): NextAction | undefined {
  if (typeof value === 'string') {
    return migrateLegacyNextAction(value);
  }

  if (!isRecord(value) || typeof value.title !== 'string' || !value.title.trim()) {
    return undefined;
  }

  return {
    id: getString(value.id, `next-action-${Date.now()}`),
    title: value.title.trim(),
    type: normalizeNextActionType(value.type),
    dueAt: getOptionalValidIsoDate(value.dueAt),
    completedAt: getOptionalValidIsoDate(value.completedAt),
    sourceEventId: getOptionalString(value.sourceEventId),
  };
}

function migrateLegacyNextAction(value: string): NextAction | undefined {
  const title = value.trim();

  if (!title || isNonActionLegacyTitle(title)) {
    return undefined;
  }

  return {
    id: `legacy-next-action-${Date.now()}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
    title,
    type: inferNextActionType(title),
  };
}

function isNonActionLegacyTitle(title: string): boolean {
  return /^(job added|created|applied|application submitted|submitted application|application confirmed|waiting|received confirmation)$/i.test(
    title,
  );
}

function inferNextActionType(title: string): NextActionType {
  const normalizedTitle = title.toLowerCase();

  if (normalizedTitle.includes('interview')) {
    return 'interview';
  }

  if (normalizedTitle.includes('oa') || normalizedTitle.includes('assessment') || normalizedTitle.includes('笔试')) {
    return 'assessment';
  }

  if (normalizedTitle.includes('assignment') || normalizedTitle.includes('take-home') || normalizedTitle.includes('submit')) {
    return 'assignment';
  }

  if (normalizedTitle.includes('offer')) {
    return 'offer_response';
  }

  if (normalizedTitle.includes('document') || normalizedTitle.includes('材料')) {
    return 'document';
  }

  if (normalizedTitle.includes('schedule') || normalizedTitle.includes('availability') || normalizedTitle.includes('预约')) {
    return 'scheduling';
  }

  return 'other';
}

function normalizeNextActionType(value: unknown): NextActionType {
  const validTypes: NextActionType[] = [
    'assessment',
    'interview',
    'assignment',
    'offer_response',
    'document',
    'scheduling',
    'other',
  ];

  return typeof value === 'string' && validTypes.includes(value as NextActionType)
    ? (value as NextActionType)
    : 'other';
}

function normalizeProcessStatus(
  value: unknown,
  type: ApplicationProcessEvent['type'],
  hasScheduledAt: boolean,
  hasCompletedAt: boolean,
): ApplicationProcessEvent['status'] | undefined {
  if (value === 'pending' || value === 'scheduled' || value === 'completed' || value === 'cancelled') {
    return value;
  }

  if (hasCompletedAt || type === 'application_submitted' || type === 'offer' || type === 'rejected' || type === 'withdrawn') {
    return 'completed';
  }

  if (hasScheduledAt) {
    return 'scheduled';
  }

  return undefined;
}

function mergeNextActionIntoTimeline(
  timeline: ApplicationProcessEvent[],
  nextAction: NextAction | undefined,
  jobId: string,
  fallbackDate: string,
): ApplicationProcessEvent[] {
  if (!nextAction) {
    return timeline;
  }

  const existingEventIndex = nextAction.sourceEventId
    ? timeline.findIndex((event) => event.id === nextAction.sourceEventId)
    : -1;

  if (existingEventIndex >= 0) {
    return timeline.map((event, index) =>
      index === existingEventIndex ? mergeNextActionIntoEvent(event, nextAction, fallbackDate) : event,
    );
  }

  return [...timeline, createProcessEventFromNextAction(nextAction, jobId, fallbackDate)];
}

function mergeNextActionIntoEvent(
  event: ApplicationProcessEvent,
  nextAction: NextAction,
  fallbackDate: string,
): ApplicationProcessEvent {
  if (nextAction.completedAt || event.status === 'completed' || event.status === 'cancelled') {
    return {
      ...event,
      status: 'completed',
      completedAt: nextAction.completedAt ?? event.completedAt ?? fallbackDate,
      updatedAt: nextAction.completedAt ?? event.updatedAt,
    };
  }

  return {
    ...event,
    title: nextAction.title || event.title,
    occurredAt: event.occurredAt ?? fallbackDate,
    status: event.type === 'interview' || event.type === 'hr_interview' || event.type === 'phone_screen' ? 'scheduled' : 'pending',
    scheduledAt: nextAction.type === 'interview' ? nextAction.dueAt : event.scheduledAt,
    deadlineAt: nextAction.type !== 'interview' ? nextAction.dueAt : event.deadlineAt,
    updatedAt: fallbackDate,
  };
}

function createProcessEventFromNextAction(
  nextAction: NextAction,
  jobId: string,
  fallbackDate: string,
): ApplicationProcessEvent {
  const type = getProcessEventTypeFromNextAction(nextAction);
  const isCompleted = Boolean(nextAction.completedAt);

  return {
    id: nextAction.sourceEventId ?? `migrated-process-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    jobId,
    type,
    title: nextAction.title,
    roundLabel: nextAction.type === 'interview' ? nextAction.title : undefined,
    status: isCompleted ? 'completed' : nextAction.type === 'interview' && nextAction.dueAt ? 'scheduled' : 'pending',
    occurredAt: fallbackDate,
    scheduledAt: nextAction.type === 'interview' && !isCompleted ? nextAction.dueAt : undefined,
    deadlineAt: nextAction.type !== 'interview' && !isCompleted ? nextAction.dueAt : undefined,
    completedAt: nextAction.completedAt,
    createdAt: fallbackDate,
    updatedAt: nextAction.completedAt ?? fallbackDate,
  };
}

function getProcessEventTypeFromNextAction(nextAction: NextAction): ApplicationProcessEvent['type'] {
  if (nextAction.type === 'interview') {
    return 'interview';
  }

  if (nextAction.type === 'assessment') {
    return 'assessment';
  }

  if (nextAction.type === 'assignment') {
    return 'assignment';
  }

  return 'custom';
}

function inferCompletedAt(type: ApplicationProcessEvent['type'], occurredAt: string): string | undefined {
  if (type === 'application_submitted' || type === 'offer' || type === 'rejected' || type === 'withdrawn') {
    return occurredAt;
  }

  return undefined;
}

function normalizeProcessTitle(type: ApplicationProcessEvent['type'], title: string): string {
  if (!title.trim()) {
    return processEventTypeLabels[type];
  }

  return title;
}

function legacyQuickNoteToText(value: unknown): string | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const parts = [
    Array.isArray(value.questionTags) ? value.questionTags.filter((tag) => typeof tag === 'string').join(' · ') : '',
    getOptionalString(value.businessNotes),
    getOptionalString(value.teamNotes),
    getOptionalString(value.overtimeNotes),
    getOptionalString(value.workStyleNotes),
    getOptionalString(value.interviewerNotes),
    getOptionalString(value.quickSummary),
  ].filter((part): part is string => Boolean(part?.trim()));

  return parts.length ? parts.join('\n') : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function getOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function getOptionalValidIsoDate(value: unknown): string | undefined {
  if (typeof value !== 'string' || Number.isNaN(new Date(value).getTime())) {
    return undefined;
  }

  return value;
}

function getValidIsoDate(value: unknown, fallback: string): string {
  if (typeof value !== 'string') {
    return fallback;
  }

  return Number.isNaN(new Date(value).getTime()) ? fallback : value;
}

export const loadJobsWithMigration = loadJobs;
