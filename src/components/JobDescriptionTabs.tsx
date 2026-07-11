import { useState } from 'react';
import type { Job } from '../types/job';

type DescriptionTab = 'original' | 'summary';

type JobDescriptionTabsProps = {
  job: Job;
};

export function JobDescriptionTabs({ job }: JobDescriptionTabsProps) {
  const [activeTab, setActiveTab] = useState<DescriptionTab>('original');
  const content = activeTab === 'original' ? job.descriptionOriginal : job.descriptionSummary;

  return (
    <section className="border-t border-slate-200 pt-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Job Description</h3>
        <div className="flex rounded-md border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('original')}
            className={`rounded px-3 py-1.5 text-sm font-medium ${
              activeTab === 'original' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500'
            }`}
          >
            Original
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`rounded px-3 py-1.5 text-sm font-medium ${
              activeTab === 'summary' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500'
            }`}
          >
            AI Summary
          </button>
        </div>
      </div>
      <p className="mt-4 rounded-md border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">
        {content}
      </p>
    </section>
  );
}
