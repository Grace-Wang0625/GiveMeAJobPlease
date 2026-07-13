import { useState } from 'react';
import type { Job } from '../types/job';

type DescriptionTab = 'original' | 'summary';

type JobDescriptionTabsProps = {
  job: Job;
  onSaveOriginalJd: (originalJd: string) => void;
};

export function JobDescriptionTabs({ job, onSaveOriginalJd }: JobDescriptionTabsProps) {
  const [activeTab, setActiveTab] = useState<DescriptionTab>('original');
  const [isEditingOriginalJd, setIsEditingOriginalJd] = useState(false);
  const [draftOriginalJd, setDraftOriginalJd] = useState('');
  const originalContent = job.originalJd ?? job.descriptionOriginal;
  const summaryContent = job.aiSummary ?? job.descriptionSummary;
  const content = activeTab === 'original' ? originalContent : summaryContent;

  function startEditingOriginalJd() {
    setDraftOriginalJd(originalContent);
    setIsEditingOriginalJd(true);
    setActiveTab('original');
  }

  function saveOriginalJd() {
    const trimmedDraft = draftOriginalJd.trim();

    if (!trimmedDraft) {
      return;
    }

    onSaveOriginalJd(trimmedDraft);
    setIsEditingOriginalJd(false);
  }

  return (
    <section className="border-t border-slate-200 pt-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">岗位描述</h3>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('original')}
              className={`rounded px-3 py-1.5 text-sm font-medium ${
                activeTab === 'original' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500'
              }`}
            >
              原始 JD
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`rounded px-3 py-1.5 text-sm font-medium ${
                activeTab === 'summary' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500'
              }`}
            >
              AI 摘要
            </button>
          </div>
          {activeTab === 'original' && !isEditingOriginalJd ? (
            <button
              className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              type="button"
              onClick={startEditingOriginalJd}
            >
              编辑 JD
            </button>
          ) : null}
        </div>
      </div>
      {isEditingOriginalJd && activeTab === 'original' ? (
        <div className="mt-4">
          <textarea
            className="min-h-[360px] w-full resize-y rounded-md border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
            value={draftOriginalJd}
            onChange={(event) => setDraftOriginalJd(event.target.value)}
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">{draftOriginalJd.length} 字符</span>
            <div className="flex gap-2">
              <button
                className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                type="button"
                onClick={() => setIsEditingOriginalJd(false)}
              >
                取消
              </button>
              <button
                className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={!draftOriginalJd.trim()}
                type="button"
                onClick={saveOriginalJd}
              >
                保存 JD
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-4 whitespace-pre-wrap rounded-md border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">
          {content}
        </p>
      )}
    </section>
  );
}
