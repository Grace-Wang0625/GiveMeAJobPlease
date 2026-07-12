import { useEffect } from 'react';
import type { Job } from '../types/job';

type DeleteJobDialogProps = {
  job: Job | null;
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function DeleteJobDialog({ job, isOpen, onCancel, onConfirm }: DeleteJobDialogProps) {
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCancel();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen || !job) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 px-6">
      <div
        aria-modal="true"
        className="w-full max-w-md rounded-md border border-slate-200 bg-white p-6 shadow-panel"
        role="dialog"
      >
        <p className="text-sm font-semibold uppercase tracking-wide text-rose-600">危险操作</p>
        <h2 className="mt-2 text-xl font-semibold text-slate-950">
          确定删除「{job.company} - {job.jobTitle}」吗？
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-600">该岗位及其关联的进展记录将从当前列表中移除。</p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            autoFocus
            className="rounded-md border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            type="button"
            onClick={onCancel}
          >
            取消
          </button>
          <button
            className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
            type="button"
            onClick={onConfirm}
          >
            删除
          </button>
        </div>
      </div>
    </div>
  );
}
