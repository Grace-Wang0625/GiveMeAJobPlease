export const DEEPSEEK_API_KEY_STORAGE_KEY = 'job-tracker.deepseekApiKey.v1';

type ChromeStorageArea = {
  get: (keys: string | string[] | Record<string, unknown> | null) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
  remove: (keys: string | string[]) => Promise<void>;
};

type ChromeLike = {
  storage?: {
    local?: ChromeStorageArea;
  };
};

export async function loadDeepSeekApiKey(): Promise<string> {
  const chromeStorage = getChromeStorage();

  if (chromeStorage) {
    const stored = await chromeStorage.get(DEEPSEEK_API_KEY_STORAGE_KEY);
    return typeof stored[DEEPSEEK_API_KEY_STORAGE_KEY] === 'string' ? stored[DEEPSEEK_API_KEY_STORAGE_KEY] : '';
  }

  return window.localStorage.getItem(DEEPSEEK_API_KEY_STORAGE_KEY) ?? '';
}

export async function saveDeepSeekApiKey(apiKey: string): Promise<void> {
  const trimmedKey = apiKey.trim();
  const chromeStorage = getChromeStorage();

  if (chromeStorage) {
    if (trimmedKey) {
      await chromeStorage.set({ [DEEPSEEK_API_KEY_STORAGE_KEY]: trimmedKey });
    } else {
      await chromeStorage.remove(DEEPSEEK_API_KEY_STORAGE_KEY);
    }
    return;
  }

  if (trimmedKey) {
    window.localStorage.setItem(DEEPSEEK_API_KEY_STORAGE_KEY, trimmedKey);
  } else {
    window.localStorage.removeItem(DEEPSEEK_API_KEY_STORAGE_KEY);
  }
}

function getChromeStorage(): ChromeStorageArea | undefined {
  const chromeLike = (globalThis as { chrome?: ChromeLike }).chrome;
  return chromeLike?.storage?.local;
}
