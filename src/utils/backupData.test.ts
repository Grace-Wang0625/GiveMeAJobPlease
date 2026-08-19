import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Job } from '../types/job';
import { BACKUP_SCHEMA_VERSION, exportBackupData, importBackupData, parseBackupData } from './backupData';
import { JOB_STORAGE_KEY } from './jobStorage';

describe('backup data', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('exports applications without requiring remote storage', async () => {
    const localStorageMock = createLocalStorageMock();
    vi.stubGlobal('window', { localStorage: localStorageMock });
    localStorageMock.setItem(JOB_STORAGE_KEY, JSON.stringify([createJob('job-1')]));

    const backup = await exportBackupData();

    expect(backup.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(backup.applications).toHaveLength(1);
    expect(backup.processes).toEqual([]);
    expect(backup.notes).toEqual([]);
    expect(backup.settings).toEqual({});
  });

  it('rejects incompatible backup files', () => {
    expect(() => parseBackupData({ schemaVersion: 999, applications: [] })).toThrow('备份文件版本不兼容。');
  });

  it('merges imported applications by id', async () => {
    const localStorageMock = createLocalStorageMock();
    vi.stubGlobal('window', { localStorage: localStorageMock });
    localStorageMock.setItem(JOB_STORAGE_KEY, JSON.stringify([createJob('existing')]));

    await importBackupData(
      parseBackupData({
        applications: [createJob('imported')],
        drafts: { interviewNoteDrafts: {} },
        exportedAt: '2026-07-14T00:00:00Z',
        schemaVersion: BACKUP_SCHEMA_VERSION,
      }),
      'merge',
    );

    const stored = JSON.parse(localStorageMock.getItem(JOB_STORAGE_KEY) ?? '[]') as Job[];
    expect(stored.map((job) => job.id).sort()).toEqual(['existing', 'imported']);
  });
});

function createJob(id: string): Job {
  const timestamp = '2026-07-14T00:00:00Z';
  return {
    id,
    sourceType: 'manual',
    company: '测试公司',
    jobTitle: '测试岗位',
    location: '远程',
    lifecycleStatus: 'active',
    currentStage: '已保存',
    createdAt: timestamp,
    updatedAt: timestamp,
    lastActivityAt: timestamp,
    descriptionOriginal: '',
    descriptionSummary: '',
    timeline: [],
  };
}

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
