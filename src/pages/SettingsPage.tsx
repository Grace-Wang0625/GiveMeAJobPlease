import { useRef, useState } from 'react';
import type { Job } from '../types/job';
import {
  clearUserData,
  exportBackupData,
  importBackupData,
  getApplications,
  parseBackupData,
  type ImportMode,
} from '../utils/backupData';

type SettingsPageProps = {
  onJobsChanged: (jobs: Job[]) => void;
  onNotify: (message: string) => void;
};

export function SettingsPage({ onJobsChanged, onNotify }: SettingsPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [error, setError] = useState('');

  async function handleExport() {
    const backup = await exportBackupData();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `job-tracker-backup-${backup.exportedAt.slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify('备份文件已导出');
  }

  async function handleImportFile(file: File) {
    setError('');

    try {
      const parsed = parseBackupData(JSON.parse(await file.text()));

      if (importMode === 'overwrite') {
        const confirmed = window.confirm('覆盖导入会替换当前所有本地岗位和草稿。请先确认你已经导出现有数据。');
        if (!confirmed) {
          return;
        }
      }

      await importBackupData(parsed, importMode);
      onJobsChanged(await getApplications());
      onNotify(importMode === 'merge' ? '备份已合并导入' : '备份已覆盖导入');
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : '导入失败，请检查 JSON 文件。');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  async function handleClearAllData() {
    const confirmed = window.confirm('确定要清空全部本地数据吗？这会删除岗位、招聘流程、面试笔记、草稿和本地设置。请先导出备份。');
    if (!confirmed) {
      return;
    }

    const secondConfirmed = window.confirm('再次确认：清空后无法从插件内撤销。');
    if (!secondConfirmed) {
      return;
    }

    await clearUserData({ includeSettings: true });
    onJobsChanged([]);
    onNotify('本地数据已清空');
  }

  return (
    <main className="mx-auto max-w-7xl px-8 py-6">
      <div className="mb-5">
        <p className="text-sm font-semibold text-slate-500">本地数据</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">设置</h1>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="rounded-md border border-slate-200 bg-white p-5 shadow-panel">
          <h2 className="text-base font-semibold text-slate-950">备份与恢复</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            导出文件只会在你点击按钮时生成。导入前请确认文件来自你信任的位置。
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              type="button"
              onClick={handleExport}
            >
              导出全部数据
            </button>
            <button
              className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              type="button"
              onClick={() => fileInputRef.current?.click()}
            >
              导入备份
            </button>
            <button
              className="rounded-md border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
              type="button"
              onClick={handleClearAllData}
            >
              清空全部本地数据
            </button>
          </div>

          <div className="mt-5 rounded-md border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-semibold text-slate-800">导入方式</p>
            <div className="mt-3 flex gap-3">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  checked={importMode === 'merge'}
                  name="importMode"
                  type="radio"
                  value="merge"
                  onChange={() => setImportMode('merge')}
                />
                合并
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  checked={importMode === 'overwrite'}
                  name="importMode"
                  type="radio"
                  value="overwrite"
                  onChange={() => setImportMode('overwrite')}
                />
                覆盖
              </label>
            </div>
          </div>

          <input
            ref={fileInputRef}
            accept="application/json,.json"
            className="hidden"
            type="file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void handleImportFile(file);
              }
            }}
          />

          {error ? <p className="mt-4 text-sm font-medium text-rose-700">{error}</p> : null}
        </section>

        <aside className="rounded-md border border-slate-200 bg-white p-5 shadow-panel">
          <h2 className="text-base font-semibold text-slate-950">隐私说明</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            所有求职记录、招聘流程、面试笔记及草稿默认仅保存在当前用户的本地浏览器中。本插件不会将这些数据上传至服务器。
          </p>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            DeepSeek API Key 也只保存在本地浏览器中，不会被导出到备份文件。
          </p>
        </aside>
      </div>
    </main>
  );
}
