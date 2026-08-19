const INTERVIEW_NOTE_DRAFT_PREFIX = 'job-tracker.interviewNoteDraft.v1';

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

export function getInterviewNoteDraftKey(applicationId: string, stageId: string): string {
  return `${INTERVIEW_NOTE_DRAFT_PREFIX}.${applicationId}.${stageId}`;
}

export function isInterviewNoteDraftKey(key: string): boolean {
  return key.startsWith(`${INTERVIEW_NOTE_DRAFT_PREFIX}.`);
}

export async function loadInterviewNoteDraft(applicationId: string, stageId: string): Promise<string | undefined> {
  const key = getInterviewNoteDraftKey(applicationId, stageId);
  const chromeStorage = getChromeStorage();

  if (chromeStorage) {
    const stored = await chromeStorage.get(key);
    const value = stored[key];
    return typeof value === 'string' ? value : undefined;
  }

  const storage = getLocalStorage();
  if (!storage) {
    return undefined;
  }

  return storage.getItem(key) ?? undefined;
}

export async function saveInterviewNoteDraft(applicationId: string, stageId: string, draft: string): Promise<void> {
  const key = getInterviewNoteDraftKey(applicationId, stageId);
  const chromeStorage = getChromeStorage();

  if (chromeStorage) {
    await chromeStorage.set({ [key]: draft });
    return;
  }

  const storage = getLocalStorage();
  if (!storage) {
    return;
  }

  storage.setItem(key, draft);
}

export async function clearInterviewNoteDraft(applicationId: string, stageId: string): Promise<void> {
  const key = getInterviewNoteDraftKey(applicationId, stageId);
  const chromeStorage = getChromeStorage();

  if (chromeStorage) {
    await chromeStorage.remove(key);
    return;
  }

  const storage = getLocalStorage();
  if (!storage) {
    return;
  }

  storage.removeItem(key);
}

export async function loadAllInterviewNoteDrafts(): Promise<Record<string, string>> {
  const chromeStorage = getChromeStorage();

  if (chromeStorage) {
    const stored = await chromeStorage.get(null);
    return Object.fromEntries(
      Object.entries(stored).filter(
        (entry): entry is [string, string] => isInterviewNoteDraftKey(entry[0]) && typeof entry[1] === 'string',
      ),
    );
  }

  const storage = getLocalStorage();
  if (!storage) {
    return {};
  }

  const drafts: Record<string, string> = {};
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key && isInterviewNoteDraftKey(key)) {
      const value = storage.getItem(key);
      if (value !== null) {
        drafts[key] = value;
      }
    }
  }

  return drafts;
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
