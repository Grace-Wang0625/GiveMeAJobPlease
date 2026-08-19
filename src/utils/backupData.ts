import type { Job } from '../types/job';
import { DEEPSEEK_API_KEY_STORAGE_KEY } from './apiKeyStorage';
import {
  CAPTURE_DRAFT_STORAGE_KEY,
  EMAIL_PARSE_DEBUG_STORAGE_KEY,
  JOB_STORAGE_KEY,
  PENDING_EMAIL_DRAFTS_STORAGE_KEY,
  PENDING_RECRUITMENT_IMPORT_STORAGE_KEY,
  clearJobs,
  loadJobs,
  migrateJobs,
  saveJobs,
} from './jobStorage';
import { isInterviewNoteDraftKey, loadAllInterviewNoteDrafts } from './interviewNoteDraftStorage';

export const BACKUP_SCHEMA_VERSION = 1;

export type BackupDrafts = {
  captureDraft?: unknown;
  interviewNoteDrafts: Record<string, string>;
  pendingEmailDrafts?: unknown;
  pendingRecruitmentImport?: unknown;
};

export type BackupData = {
  applications: Job[];
  drafts: BackupDrafts;
  exportedAt: string;
  notes: [];
  processes: [];
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  settings: Record<string, never>;
};

export type ImportMode = 'merge' | 'overwrite';

type ChromeStorageArea = {
  get: (keys: string | string[] | Record<string, unknown> | null) => Promise<Record<string, unknown>>;
  remove: (keys: string | string[]) => Promise<void>;
  set: (items: Record<string, unknown>) => Promise<void>;
};

type ChromeLike = {
  storage?: {
    local?: ChromeStorageArea;
  };
};

const APP_STORAGE_KEYS = [
  JOB_STORAGE_KEY,
  CAPTURE_DRAFT_STORAGE_KEY,
  PENDING_RECRUITMENT_IMPORT_STORAGE_KEY,
  PENDING_EMAIL_DRAFTS_STORAGE_KEY,
  EMAIL_PARSE_DEBUG_STORAGE_KEY,
  DEEPSEEK_API_KEY_STORAGE_KEY,
];

export async function getApplications(): Promise<Job[]> {
  return loadJobs();
}

export async function saveApplication(application: Job): Promise<void> {
  const applications = await loadJobs();
  await saveJobs([application, ...applications.filter((item) => item.id !== application.id)]);
}

export async function updateApplication(application: Job): Promise<void> {
  const applications = await loadJobs();
  await saveJobs(applications.map((item) => (item.id === application.id ? application : item)));
}

export async function deleteApplication(applicationId: string): Promise<void> {
  const applications = await loadJobs();
  await saveJobs(applications.filter((item) => item.id !== applicationId));
}

export async function getDraft(key: string): Promise<unknown> {
  const values = await getStorageValues([key]);
  return values[key];
}

export async function saveDraft(key: string, value: unknown): Promise<void> {
  await setStorageValues({ [key]: value });
}

export async function clearDraft(key: string): Promise<void> {
  await removeStorageValues([key]);
}

export async function exportBackupData(): Promise<BackupData> {
  const applications = await loadJobs();
  const rawDrafts = await getStorageValues([
    CAPTURE_DRAFT_STORAGE_KEY,
    PENDING_RECRUITMENT_IMPORT_STORAGE_KEY,
    PENDING_EMAIL_DRAFTS_STORAGE_KEY,
  ]);

  return {
    applications,
    drafts: {
      captureDraft: rawDrafts[CAPTURE_DRAFT_STORAGE_KEY],
      interviewNoteDrafts: await loadAllInterviewNoteDrafts(),
      pendingEmailDrafts: rawDrafts[PENDING_EMAIL_DRAFTS_STORAGE_KEY],
      pendingRecruitmentImport: rawDrafts[PENDING_RECRUITMENT_IMPORT_STORAGE_KEY],
    },
    exportedAt: new Date().toISOString(),
    notes: [],
    processes: [],
    schemaVersion: BACKUP_SCHEMA_VERSION,
    settings: {},
  };
}

export function parseBackupData(value: unknown): BackupData {
  if (!isRecord(value) || value.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw new Error('备份文件版本不兼容。');
  }

  if (!Array.isArray(value.applications)) {
    throw new Error('备份文件缺少 applications 数组。');
  }

  const drafts = isRecord(value.drafts) ? value.drafts : {};
  const interviewNoteDrafts = isRecord(drafts.interviewNoteDrafts)
    ? Object.fromEntries(
        Object.entries(drafts.interviewNoteDrafts).filter(
          (entry): entry is [string, string] => isInterviewNoteDraftKey(entry[0]) && typeof entry[1] === 'string',
        ),
      )
    : {};

  return {
    applications: migrateJobs(value.applications),
    drafts: {
      captureDraft: drafts.captureDraft,
      interviewNoteDrafts,
      pendingEmailDrafts: drafts.pendingEmailDrafts,
      pendingRecruitmentImport: drafts.pendingRecruitmentImport,
    },
    exportedAt: typeof value.exportedAt === 'string' ? value.exportedAt : new Date().toISOString(),
    notes: [],
    processes: [],
    schemaVersion: BACKUP_SCHEMA_VERSION,
    settings: {},
  };
}

export async function importBackupData(backup: BackupData, mode: ImportMode): Promise<void> {
  const applications =
    mode === 'merge' ? mergeApplications(await loadJobs(), backup.applications) : backup.applications;

  if (mode === 'overwrite') {
    await clearUserData({ includeSettings: false });
  }

  await saveJobs(applications);
  await restoreDrafts(backup.drafts);
}

export async function clearUserData({ includeSettings }: { includeSettings: boolean }): Promise<void> {
  await clearJobs();
  const allValues = await getStorageValues(null);
  const draftKeys = Object.keys(allValues).filter(isInterviewNoteDraftKey);
  const keysToRemove = [...APP_STORAGE_KEYS.filter((key) => includeSettings || key !== DEEPSEEK_API_KEY_STORAGE_KEY), ...draftKeys];
  await removeStorageValues(keysToRemove);
}

function mergeApplications(existingApplications: Job[], importedApplications: Job[]): Job[] {
  const byId = new Map(existingApplications.map((application) => [application.id, application]));
  importedApplications.forEach((application) => byId.set(application.id, application));
  return [...byId.values()];
}

async function restoreDrafts(drafts: BackupDrafts): Promise<void> {
  const values: Record<string, unknown> = {};

  if (drafts.captureDraft !== undefined) {
    values[CAPTURE_DRAFT_STORAGE_KEY] = drafts.captureDraft;
  }

  if (drafts.pendingRecruitmentImport !== undefined) {
    values[PENDING_RECRUITMENT_IMPORT_STORAGE_KEY] = drafts.pendingRecruitmentImport;
  }

  if (drafts.pendingEmailDrafts !== undefined) {
    values[PENDING_EMAIL_DRAFTS_STORAGE_KEY] = drafts.pendingEmailDrafts;
  }

  Object.assign(values, drafts.interviewNoteDrafts);

  if (Object.keys(values).length > 0) {
    await setStorageValues(values);
  }
}

async function getStorageValues(keys: string | string[] | null): Promise<Record<string, unknown>> {
  const chromeStorage = getChromeStorage();
  if (chromeStorage) {
    return chromeStorage.get(keys);
  }

  const storage = getLocalStorage();
  if (!storage) {
    return {};
  }

  const keysToRead =
    keys === null
      ? Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter((key): key is string => Boolean(key))
      : Array.isArray(keys)
        ? keys
        : [keys];
  return Object.fromEntries(
    keysToRead.map((key) => {
      const value = storage.getItem(key);
      if (value === null) {
        return [key, undefined];
      }

      try {
        return [key, JSON.parse(value)];
      } catch {
        return [key, value];
      }
    }),
  );
}

async function setStorageValues(values: Record<string, unknown>): Promise<void> {
  const chromeStorage = getChromeStorage();
  if (chromeStorage) {
    await chromeStorage.set(values);
    return;
  }

  const storage = getLocalStorage();
  if (!storage) {
    return;
  }

  Object.entries(values).forEach(([key, value]) => {
    storage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
  });
}

async function removeStorageValues(keys: string[]): Promise<void> {
  if (keys.length === 0) {
    return;
  }

  const chromeStorage = getChromeStorage();
  if (chromeStorage) {
    await chromeStorage.remove(keys);
    return;
  }

  const storage = getLocalStorage();
  if (!storage) {
    return;
  }

  keys.forEach((key) => storage.removeItem(key));
}

function getChromeStorage(): ChromeStorageArea | undefined {
  const chromeLike = (globalThis as { chrome?: ChromeLike }).chrome;
  return chromeLike?.storage?.local;
}

function getLocalStorage(): Storage | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }

  return window.localStorage;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
