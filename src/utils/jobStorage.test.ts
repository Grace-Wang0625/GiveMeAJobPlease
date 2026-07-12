import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Job } from '../types/job';
import { JOB_STORAGE_KEY, loadJobs } from './jobStorage';

const fallbackJob: Job = {
  id: 'fallback',
  sourceType: 'manual',
  company: 'Fallback Co',
  jobTitle: 'Designer',
  location: 'Remote',
    lifecycleStatus: 'active',
    currentStage: '已投递',
    lastActivityAt: '2026-07-01T12:00:00Z',
  nextAction: {
    id: 'fallback-next-action',
    title: 'Follow up',
    type: 'other',
  },
  descriptionOriginal: 'Original',
  descriptionSummary: 'Summary',
  timeline: [],
};

function createLocalStorageMock(): Storage {
  const store = new Map<string, string>();

  return {
    get length() {
      return store.size;
    },
    clear: vi.fn(() => store.clear()),
    getItem: vi.fn((key: string) => store.get(key) ?? null),
    key: vi.fn((index: number) => Array.from(store.keys())[index] ?? null),
    removeItem: vi.fn((key: string) => store.delete(key)),
    setItem: vi.fn((key: string, value: string) => store.set(key, value)),
  };
}

describe('job localStorage migration', () => {
  beforeEach(() => {
    const localStorageMock = createLocalStorageMock();

    vi.stubGlobal('localStorage', localStorageMock);
    vi.stubGlobal('window', { localStorage: localStorageMock });
    localStorage.clear();
  });

  it('converts old archived lifecycle status to active without throwing', async () => {
    localStorage.setItem(
      'job-tracker.jobs',
      JSON.stringify([
        {
          ...fallbackJob,
          id: 'legacy',
          nextAction: undefined,
          lifecycleStatus: 'archived',
          currentStage: 'Archived',
          lastActivityAt: '2026-01-01T12:00:00Z',
        },
      ]),
    );

    const jobs = await loadJobs();

    expect(jobs).toHaveLength(1);
    expect(jobs[0].lifecycleStatus).toBe('active');
    expect(jobs[0].currentStage).toBe('已保存');
    expect(jobs[0].lastActivityAt).toBe('2026-01-01T12:00:00Z');
    expect(localStorage.getItem(JOB_STORAGE_KEY)).toContain('"lifecycleStatus":"active"');
  });

  it('migrates a legacy string next action to structured data', async () => {
    localStorage.setItem(
      JOB_STORAGE_KEY,
      JSON.stringify([
        {
          ...fallbackJob,
          nextAction: 'Schedule interview with hiring manager',
        },
      ]),
    );

    const jobs = await loadJobs();

    expect(jobs[0].nextAction).toMatchObject({
      title: 'Schedule interview with hiring manager',
      type: 'interview',
    });
  });
});
