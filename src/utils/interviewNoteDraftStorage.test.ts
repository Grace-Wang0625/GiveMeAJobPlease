import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearInterviewNoteDraft,
  getInterviewNoteDraftKey,
  loadInterviewNoteDraft,
  saveInterviewNoteDraft,
} from './interviewNoteDraftStorage';

describe('interview note draft storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses application id and stage id in the draft key', () => {
    expect(getInterviewNoteDraftKey('job-1', 'stage-2')).toBe(
      'job-tracker.interviewNoteDraft.v1.job-1.stage-2',
    );
  });

  it('saves, loads, and clears interview note drafts from localStorage', async () => {
    const localStorageMock = createLocalStorageMock();
    vi.stubGlobal('window', { localStorage: localStorageMock });

    await saveInterviewNoteDraft('job-1', 'stage-2', '面试官关注 SQL 和实验设计');

    await expect(loadInterviewNoteDraft('job-1', 'stage-2')).resolves.toBe('面试官关注 SQL 和实验设计');

    await clearInterviewNoteDraft('job-1', 'stage-2');

    await expect(loadInterviewNoteDraft('job-1', 'stage-2')).resolves.toBeUndefined();
  });
});

function createLocalStorageMock(): Storage {
  const store = new Map<string, string>();

  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => [...store.keys()][index] ?? null,
    removeItem: (key: string) => store.delete(key),
    setItem: (key: string, value: string) => store.set(key, value),
  };
}
