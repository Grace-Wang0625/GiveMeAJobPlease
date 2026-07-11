import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Job } from '../types/job';
import { loadJobsWithMigration } from './jobStorage';

const fallbackJob: Job = {
  id: 'fallback',
  company: 'Fallback Co',
  jobTitle: 'Designer',
  location: 'Remote',
  lifecycleStatus: 'active',
  currentStage: 'Applied',
  lastActivityAt: '2026-07-01T12:00:00Z',
  nextAction: 'Follow up',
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

  it('converts old archived lifecycle status to active without throwing', () => {
    localStorage.setItem(
      'job-tracker.jobs',
      JSON.stringify([
        {
          ...fallbackJob,
          id: 'legacy',
          lifecycleStatus: 'archived',
          currentStage: 'Archived',
          lastActivityAt: '2026-01-01T12:00:00Z',
        },
      ]),
    );

    const jobs = loadJobsWithMigration([fallbackJob]);

    expect(jobs).toHaveLength(1);
    expect(jobs[0].lifecycleStatus).toBe('active');
    expect(jobs[0].currentStage).toBe('Saved');
    expect(jobs[0].lastActivityAt).toBe('2026-01-01T12:00:00Z');
    expect(localStorage.getItem('job-tracker.jobs')).toContain('"lifecycleStatus":"active"');
  });
});
