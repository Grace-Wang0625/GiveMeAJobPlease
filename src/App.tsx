import { useEffect, useMemo, useState } from 'react';
import { CreateJobDialog } from './components/CreateJobDialog';
import { DeleteJobDialog } from './components/DeleteJobDialog';
import { FilterTabs } from './components/FilterTabs';
import { JobDetail } from './components/JobDetail';
import { JobList } from './components/JobList';
import { JobSearchBox } from './components/JobSearchBox';
import { RecruitmentImportDialog } from './components/RecruitmentImportDialog';
import { Toast } from './components/Toast';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import type { ApplicationProcessEvent, Job, JobDraft, JobStatusFilter, NextAction } from './types/job';
import type { PendingRecruitmentImport, RecruitmentEventDraft } from './types/recruitmentEmail';
import { createJobFromDraft, createJobId } from './utils/jobFactory';
import { getSourceNameFromUrl, validateJobDraft } from './utils/jobDraft';
import {
  addPendingEmailDraft,
  loadCaptureDraft,
  loadJobs,
  loadPendingRecruitmentImport,
  saveJobs,
  subscribeCaptureDraftChanges,
  subscribePendingRecruitmentImportChanges,
} from './utils/jobStorage';
import { matchesJobSearch } from './utils/jobSearch';
import { matchesJobFilter } from './utils/jobStatus';
import { getActiveNextAction, sortJobsByAttentionPriority } from './utils/nextAction';
import { applyProcessDerivedFields, createNextActionFromProcessEvent } from './utils/processEvents';
import { createJobDraftFromRecruitmentImport, type RecruitmentImportDisplayFields } from './utils/recruitmentImportDraft';
import { eventDraftToProcessEvent } from './utils/recruitmentEmail';

type ToastState = {
  actionLabel?: string;
  message: string;
  onAction?: () => void;
  timeoutMs: number;
};

type DashboardPage = 'jobs' | 'analytics' | 'settings';

export default function App() {
  const now = useMemo(() => new Date(), []);
  const [jobsState, setJobsState] = useState<Job[]>([]);
  const [isStorageReady, setIsStorageReady] = useState(false);
  const [createJobDraft, setCreateJobDraft] = useState<JobDraft | null>(null);
  const [createDialogMode, setCreateDialogMode] = useState<'create' | 'edit'>('create');
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [isCreateJobOpen, setIsCreateJobOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [pendingRecruitmentImport, setPendingRecruitmentImport] = useState<PendingRecruitmentImport | null>(null);
  const [activeFilter, setActiveFilter] = useState<JobStatusFilter>('all');
  const [activePage, setActivePage] = useState<DashboardPage>('jobs');
  const visibleJobs = useMemo(() => jobsState.filter((job) => !job.deletedAt), [jobsState]);
  const filterCounts = useMemo(
    () => ({
      all: jobsState.filter((job) => matchesJobFilter(job, 'all', now)).length,
      active: jobsState.filter((job) => matchesJobFilter(job, 'active', now)).length,
      offer: jobsState.filter((job) => matchesJobFilter(job, 'offer', now)).length,
      rejected: jobsState.filter((job) => matchesJobFilter(job, 'rejected', now)).length,
      inactive: jobsState.filter((job) => matchesJobFilter(job, 'inactive', now)).length,
    }),
    [jobsState, now],
  );
  const lifecycleFilteredJobs = useMemo(
    () => jobsState.filter((job) => matchesJobFilter(job, activeFilter, now)),
    [activeFilter, jobsState, now],
  );
  const searchedJobs = useMemo(
    () => lifecycleFilteredJobs.filter((job) => matchesJobSearch(job, searchQuery)),
    [lifecycleFilteredJobs, searchQuery],
  );
  const filteredJobs = useMemo(
    () => sortJobsByAttentionPriority(searchedJobs, now),
    [now, searchedJobs],
  );
  const [selectedJobId, setSelectedJobId] = useState('');
  const selectedJob = filteredJobs.find((job) => job.id === selectedJobId) ?? filteredJobs[0] ?? null;

  useEffect(() => {
    let isMounted = true;

    async function hydrateJobs() {
      const storedJobs = await loadJobs();

      if (!isMounted) {
        return;
      }

      setJobsState(storedJobs);
      setIsStorageReady(true);

      const pendingDraft = await loadCaptureDraft();
      if (pendingDraft && isMounted) {
        openCreateJobDialog(pendingDraft);
      }

      const pendingImport = await loadPendingRecruitmentImport();
      if (pendingImport && isMounted) {
        openRecruitmentImportDialog(pendingImport);
      }
    }

    void hydrateJobs();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    return subscribeCaptureDraftChanges(() => {
      void loadCaptureDraft().then((pendingDraft) => {
        if (pendingDraft) {
          openCreateJobDialog(pendingDraft);
        }
      });
    });
  }, []);

  useEffect(() => {
    return subscribePendingRecruitmentImportChanges(() => {
      void loadPendingRecruitmentImport().then((pendingImport) => {
        if (pendingImport) {
          openRecruitmentImportDialog(pendingImport);
        }
      });
    });
  }, []);

  useEffect(() => {
    if (!isStorageReady) {
      return;
    }

    void saveJobs(jobsState);
  }, [isStorageReady, jobsState]);

  useEffect(() => {
    if (selectedJob && selectedJob.id !== selectedJobId) {
      setSelectedJobId(selectedJob.id);
      return;
    }

    if (!selectedJob && selectedJobId) {
      setSelectedJobId('');
    }
  }, [selectedJob, selectedJobId]);

  useEffect(() => {
    if (!isCreateJobOpen || createDialogMode !== 'edit' || !editingJobId) {
      return;
    }

    const editingJob = jobsState.find((job) => job.id === editingJobId && !job.deletedAt);
    if (!editingJob) {
      closeCreateJobDialog();
    }
  }, [createDialogMode, editingJobId, isCreateJobOpen, jobsState]);

  useEffect(() => {
    if (!toast) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => setToast(null), toast.timeoutMs);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  function handleFilterChange(filter: JobStatusFilter) {
    setActiveFilter(filter);
    const firstMatchingJob = sortJobsByAttentionPriority(
      jobsState.filter((job) => matchesJobFilter(job, filter, now)).filter((job) => matchesJobSearch(job, searchQuery)),
      now,
    )[0];
    if (firstMatchingJob) {
      setSelectedJobId(firstMatchingJob.id);
    }
  }

  function openCreateJobDialog(draft?: JobDraft) {
    setCreateJobDraft(draft ?? createEmptyManualDraft());
    setCreateDialogMode('create');
    setEditingJobId(null);
    setIsCreateJobOpen(true);
  }

  function openRecruitmentImportDialog(importDraft: PendingRecruitmentImport) {
    setPendingRecruitmentImport(importDraft);
    const matchedJobId = importDraft.matchedJobId ?? importDraft.matchCandidates[0]?.jobId;
    if (matchedJobId) {
      setSelectedJobId(matchedJobId);
    }
  }

  function closeCreateJobDialog() {
    setCreateJobDraft(null);
    setEditingJobId(null);
    setIsCreateJobOpen(false);
  }

  function handleCreateJob(draft: JobDraft) {
    let newJob: Job;

    try {
      newJob = createJobFromDraft(draft);
    } catch (error) {
      setToast({ message: error instanceof Error ? error.message : '岗位信息不完整', timeoutMs: 3000 });
      return;
    }

    setJobsState((currentJobs) => [newJob, ...currentJobs]);
    setSelectedJobId(newJob.id);
    closeCreateJobDialog();

    if (activeFilter !== 'all' && activeFilter !== 'active') {
      setActiveFilter('active');
    }

    setToast({ message: '岗位已新增', timeoutMs: 3000 });
  }

  function openEditJobDialog(job: Job) {
    setCreateJobDraft(jobDraftFromJob(job));
    setCreateDialogMode('edit');
    setEditingJobId(job.id);
    setIsCreateJobOpen(true);
  }

  function handleEditJob(draft: JobDraft) {
    if (!editingJobId) {
      closeCreateJobDialog();
      return;
    }

    const existingJob = jobsState.find((job) => job.id === editingJobId && !job.deletedAt);
    if (!existingJob) {
      closeCreateJobDialog();
      return;
    }

    let updatedJob: Job;

    try {
      updatedJob = updateJobFromDraft(existingJob, draft);
    } catch (error) {
      setToast({ message: error instanceof Error ? error.message : '岗位信息不完整', timeoutMs: 3000 });
      return;
    }

    setJobsState((currentJobs) => currentJobs.map((job) => (job.id === updatedJob.id ? updatedJob : job)));
    setSelectedJobId(updatedJob.id);
    closeCreateJobDialog();

    if (!matchesJobFilter(updatedJob, activeFilter, new Date())) {
      setActiveFilter(updatedJob.lifecycleStatus === 'active' ? 'active' : 'all');
    }

    setToast({ message: '岗位已更新', timeoutMs: 3000 });
  }

  function handleConfirmJobDialog(draft: JobDraft) {
    if (createDialogMode === 'edit') {
      handleEditJob(draft);
      return;
    }

    handleCreateJob(draft);
  }

  function handleConfirmDelete() {
    if (!selectedJob) {
      return;
    }

    const deletedJob = selectedJob;
    const timestamp = new Date().toISOString();
    const nextJobs = jobsState.map((job) => (job.id === deletedJob.id ? { ...job, deletedAt: timestamp } : job));
    const nextFilteredJobs = sortJobsByAttentionPriority(
      nextJobs.filter((job) => matchesJobFilter(job, activeFilter, now)),
      now,
    );

    setJobsState(nextJobs);
    setSelectedJobId(nextFilteredJobs[0]?.id ?? '');
    setIsDeleteDialogOpen(false);
    setToast({
      actionLabel: '撤销',
      message: '岗位已删除',
      onAction: () => handleUndoDelete(deletedJob),
      timeoutMs: 5000,
    });
  }

  function handleUndoDelete(jobToRestore: Job) {
    setJobsState((currentJobs) =>
      currentJobs.map((job) => (job.id === jobToRestore.id ? { ...jobToRestore, deletedAt: undefined } : job)),
    );
    if (!matchesJobFilter({ ...jobToRestore, deletedAt: undefined }, activeFilter, now)) {
      setActiveFilter('all');
    }
    setSelectedJobId(jobToRestore.id);
    setToast({ message: '已恢复', timeoutMs: 3000 });
  }

  function handleSaveNextAction(nextAction: NextAction) {
    if (!selectedJob) {
      return;
    }

    const timestamp = new Date().toISOString();
    setJobsState((currentJobs) =>
      currentJobs.map((job) => (job.id === selectedJob.id ? upsertProcessEventFromNextAction(job, nextAction, timestamp) : job)),
    );
    setToast({ message: '下一步已保存', timeoutMs: 3000 });
  }

  function handleCompleteNextAction(completedAtOverride?: string) {
    const activeNextAction = selectedJob ? getActiveNextAction(selectedJob) : undefined;

    if (!selectedJob || !activeNextAction?.sourceEventId) {
      return;
    }

    const completedAt = completedAtOverride ?? new Date().toISOString();

    setJobsState((currentJobs) =>
      currentJobs.map((job) =>
        job.id === selectedJob.id ? completeProcessAction(job, activeNextAction.sourceEventId!, completedAt) : job,
      ),
    );
    setSelectedJobId(selectedJob.id);
    setToast({ message: '已标记完成', timeoutMs: 3000 });
  }

  function handleDeleteNextAction() {
    const activeNextAction = selectedJob ? getActiveNextAction(selectedJob) : undefined;

    if (!selectedJob || !activeNextAction?.sourceEventId) {
      return;
    }

    const timestamp = new Date().toISOString();
    setJobsState((currentJobs) =>
      currentJobs.map((job) =>
        job.id === selectedJob.id ? cancelProcessAction(job, activeNextAction.sourceEventId!, timestamp) : job,
      ),
    );
    setToast({ message: '下一步已删除', timeoutMs: 3000 });
  }

  function handleSaveProcessEvent(processEvent: ApplicationProcessEvent) {
    if (!selectedJob) {
      return;
    }

    const timestamp = new Date().toISOString();
    setJobsState((currentJobs) =>
      currentJobs.map((job) => {
        if (job.id !== selectedJob.id) {
          return job;
        }

        const eventExists = job.timeline.some((event) => event.id === processEvent.id);
        const nextTimeline = eventExists
          ? job.timeline.map((event) => (event.id === processEvent.id ? { ...processEvent, updatedAt: timestamp } : event))
          : [
              ...job.timeline,
              {
                ...processEvent,
                jobId: job.id,
                occurredAt: processEvent.occurredAt ?? timestamp,
                createdAt: timestamp,
                updatedAt: timestamp,
              },
            ];
        const nextActionFromEvent = createNextActionFromProcessEvent(processEvent);
        const shouldRemoveLinkedNextAction =
          job.nextAction?.sourceEventId === processEvent.id && !nextActionFromEvent;
        const nextJob = applyProcessDerivedFields(
          {
            ...job,
            timeline: nextTimeline,
            nextAction: nextActionFromEvent ?? (shouldRemoveLinkedNextAction ? undefined : job.nextAction),
            updatedAt: timestamp,
          },
          job.createdAt ?? job.lastActivityAt,
        );

        return nextJob;
      }),
    );
    setToast({ message: '招聘流程已保存', timeoutMs: 3000 });
  }

  function handleDeleteProcessEvent(eventId: string) {
    if (!selectedJob) {
      return;
    }

    const timestamp = new Date().toISOString();
    setJobsState((currentJobs) =>
      currentJobs.map((job) => {
        if (job.id !== selectedJob.id) {
          return job;
        }

        return applyProcessDerivedFields(
          {
            ...job,
            timeline: job.timeline.filter((event) => event.id !== eventId),
            nextAction: job.nextAction?.sourceEventId === eventId ? undefined : job.nextAction,
            updatedAt: timestamp,
          },
          job.createdAt ?? job.lastActivityAt,
        );
      }),
    );
    setToast({ message: '招聘流程已删除', timeoutMs: 3000 });
  }

  function handleSaveProcessQuickNote(eventId: string, quickNote: string | undefined) {
    if (!selectedJob) {
      return;
    }

    const timestamp = new Date().toISOString();
    setJobsState((currentJobs) =>
      currentJobs.map((job) =>
        job.id === selectedJob.id
          ? {
              ...job,
              timeline: job.timeline.map((event) =>
                event.id === eventId ? { ...event, quickNote, updatedAt: timestamp } : event,
              ),
              updatedAt: timestamp,
            }
          : job,
      ),
    );
    setToast({ message: quickNote ? '面试速记已保存' : '面试速记已删除', timeoutMs: 3000 });
  }

  function handleSaveOriginalJd(originalJd: string) {
    if (!selectedJob) {
      return;
    }

    const timestamp = new Date().toISOString();

    setJobsState((currentJobs) =>
      currentJobs.map((job) =>
        job.id === selectedJob.id
          ? {
              ...job,
              originalJd,
              descriptionOriginal: originalJd,
              updatedAt: timestamp,
            }
          : job,
      ),
    );
    setToast({ message: 'JD 已保存', timeoutMs: 3000 });
  }

  function handleConfirmRecruitmentImport(jobId: string, eventDrafts: RecruitmentEventDraft[]) {
    const timestamp = new Date().toISOString();
    const processEvents = eventDrafts.map((eventDraft) => eventDraftToProcessEvent(eventDraft, jobId, timestamp));

    setJobsState((currentJobs) =>
      currentJobs.map((job) => {
        if (job.id !== jobId) {
          return job;
        }

        return applyProcessDerivedFields(
          {
            ...job,
            timeline: [...job.timeline, ...processEvents],
            updatedAt: timestamp,
          },
          job.createdAt ?? job.lastActivityAt,
        );
      }),
    );
    setSelectedJobId(jobId);
    setPendingRecruitmentImport(null);
    setToast({ message: '邮件流程已加入岗位', timeoutMs: 3000 });
  }

  function handleCreateJobFromRecruitmentImport(
    importDraft: PendingRecruitmentImport,
    fields?: RecruitmentImportDisplayFields,
  ): string | undefined {
    const newJob = createJobFromDraft(createJobDraftFromRecruitmentImport(importDraft, fields));

    setJobsState((currentJobs) => [newJob, ...currentJobs]);
    setSelectedJobId(newJob.id);
    setToast({ message: '已创建新岗位，请确认要加入的流程', timeoutMs: 3000 });
    return newJob.id;
  }

  function handleSaveRecruitmentImportForLater(importDraft: PendingRecruitmentImport) {
    void addPendingEmailDraft({
      id: importDraft.id,
      subject: importDraft.emailPage.subject ?? undefined,
      sender: importDraft.emailPage.senderEmail ?? importDraft.emailPage.senderName ?? undefined,
      company: importDraft.parsed.company ?? undefined,
      jobTitle: importDraft.parsed.jobTitle ?? undefined,
      eventCount: importDraft.eventDrafts.length,
      createdAt: new Date().toISOString(),
    });
    setPendingRecruitmentImport(null);
    setToast({ message: '已放入稍后处理', timeoutMs: 3000 });
  }

  return (
    <div className="min-h-screen bg-[#f6f7f9]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-8 py-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">求职进展</p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">求职岗位管理</h1>
            <nav className="mt-3 flex items-center gap-2" aria-label="Dashboard">
              <button
                className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                  activePage === 'jobs'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
                type="button"
                onClick={() => setActivePage('jobs')}
              >
                岗位管理
              </button>
              <button
                className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                  activePage === 'analytics'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
                type="button"
                onClick={() => setActivePage('analytics')}
              >
                求职分析
              </button>
              <button
                className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                  activePage === 'settings'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
                type="button"
                onClick={() => setActivePage('settings')}
              >
                设置
              </button>
            </nav>
          </div>
          {activePage === 'jobs' ? (
            <div className="flex items-center gap-3">
              <button
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
                type="button"
                onClick={() => openCreateJobDialog()}
              >
                + 新增岗位
              </button>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600">
                {filteredJobs.length} 个岗位
              </div>
            </div>
          ) : (
            <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600">
              {visibleJobs.length} 个岗位
            </div>
          )}
        </div>
      </header>

      {activePage === 'jobs' ? (
        <div className="mx-auto grid max-w-7xl grid-cols-[400px_minmax(0,1fr)] gap-6 px-8 py-6">
          <aside className="min-w-0">
            <div className="mb-4 space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">岗位</h2>
              <FilterTabs activeFilter={activeFilter} counts={filterCounts} onChange={handleFilterChange} />
              <JobSearchBox value={searchQuery} onChange={setSearchQuery} />
            </div>
            <JobList
              emptyMessage={searchQuery.trim() ? '没有找到相关岗位' : '暂无岗位'}
              jobs={filteredJobs}
              selectedJobId={selectedJob?.id ?? ''}
              onSelectJob={setSelectedJobId}
              now={now}
            />
          </aside>

          {selectedJob ? (
            <JobDetail
              job={selectedJob}
              now={now}
              onDeleteJob={() => setIsDeleteDialogOpen(true)}
              onEditJob={() => openEditJobDialog(selectedJob)}
              onSaveNextAction={handleSaveNextAction}
              onCompleteNextAction={handleCompleteNextAction}
              onDeleteNextAction={handleDeleteNextAction}
              onSaveOriginalJd={handleSaveOriginalJd}
              onSaveProcessEvent={handleSaveProcessEvent}
              onDeleteProcessEvent={handleDeleteProcessEvent}
              onSaveProcessQuickNote={handleSaveProcessQuickNote}
            />
          ) : (
            <main className="rounded-md border border-slate-200 bg-white p-8 text-slate-600 shadow-panel">
              <h2 className="text-xl font-semibold text-slate-950">还没有记录岗位</h2>
              <p className="mt-2 text-sm">浏览岗位页面并点击插件，或手动新增岗位。</p>
            </main>
          )}
        </div>
      ) : activePage === 'analytics' ? (
        <AnalyticsPage jobs={visibleJobs} now={now} />
      ) : (
        <SettingsPage
          onJobsChanged={(jobs) => {
            setJobsState(jobs);
            setSelectedJobId('');
            setActiveFilter('all');
          }}
          onNotify={(message) => setToast({ message, timeoutMs: 3000 })}
        />
      )}

      <CreateJobDialog
        initialValues={createJobDraft}
        isOpen={isCreateJobOpen}
        mode={createDialogMode}
        onClose={closeCreateJobDialog}
        onConfirm={handleConfirmJobDialog}
        title={
          createDialogMode === 'edit' && editingJobId
            ? `${jobsState.find((job) => job.id === editingJobId)?.company ?? ''} - ${
                jobsState.find((job) => job.id === editingJobId)?.jobTitle ?? ''
              }`
            : undefined
        }
      />
      <DeleteJobDialog
        isOpen={isDeleteDialogOpen}
        job={selectedJob}
        onCancel={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleConfirmDelete}
      />
      <RecruitmentImportDialog
        importDraft={pendingRecruitmentImport}
        jobs={jobsState}
        onClose={() => setPendingRecruitmentImport(null)}
        onConfirm={handleConfirmRecruitmentImport}
        onCreateJobAndSelect={handleCreateJobFromRecruitmentImport}
        onSaveForLater={handleSaveRecruitmentImportForLater}
        onIgnore={() => {
          setPendingRecruitmentImport(null);
          setToast({ message: '已忽略邮件识别结果', timeoutMs: 3000 });
        }}
      />
      {toast ? <Toast actionLabel={toast.actionLabel} message={toast.message} onAction={toast.onAction} /> : null}
    </div>
  );
}

function updateJobFromDraft(existingJob: Job, draft: JobDraft): Job {
  const validation = validateJobDraft(draft);

  if (!validation.normalizedDraft) {
    throw new Error(Object.values(validation.errors)[0] ?? '岗位信息不完整');
  }

  const normalizedDraft = validation.normalizedDraft;
  const timestamp = new Date().toISOString();
  const sourceName =
    normalizedDraft.sourceName?.trim() || getSourceNameFromUrl(normalizedDraft.sourceUrl) || undefined;
  const salaryRange = normalizedDraft.salaryRange?.trim() || undefined;

  return {
    ...existingJob,
    sourceType: existingJob.sourceType,
    company: normalizedDraft.company,
    jobTitle: normalizedDraft.jobTitle,
    location: normalizedDraft.location?.trim() || '未填写',
    salaryRange,
    sourceUrl: normalizedDraft.sourceUrl,
    sourceName,
    resumeName: normalizedDraft.resumeName?.trim() ?? '',
    originalJd: normalizedDraft.originalJd,
    updatedAt: timestamp,
    descriptionOriginal: normalizedDraft.originalJd,
    source: sourceName,
  };
}

function jobDraftFromJob(job: Job): JobDraft {
  return {
    sourceType: job.sourceType,
    company: job.company,
    jobTitle: job.jobTitle,
    location: job.location,
    salaryRange: job.salaryRange,
    sourceUrl: job.sourceUrl ?? '',
    sourceName: job.sourceName ?? job.source,
    resumeName: job.resumeName,
    originalJd: job.originalJd ?? job.descriptionOriginal,
  };
}

function createEmptyManualDraft(): JobDraft {
  return {
    sourceType: 'manual',
    company: '',
    jobTitle: '',
    location: '',
    salaryRange: '',
    sourceUrl: '',
    sourceName: '',
    resumeName: '',
    originalJd: '',
  };
}

function upsertProcessEventFromNextAction(job: Job, nextAction: NextAction, timestamp: string): Job {
  const existingEvent = nextAction.sourceEventId
    ? job.timeline.find((event) => event.id === nextAction.sourceEventId)
    : undefined;
  const processEvent = processEventFromNextAction(job.id, nextAction, timestamp, existingEvent);
  const timeline = existingEvent
    ? job.timeline.map((event) => (event.id === existingEvent.id ? processEvent : event))
    : [...job.timeline, processEvent];

  return applyProcessDerivedFields(
    {
      ...job,
      timeline,
      updatedAt: timestamp,
    },
    job.createdAt ?? job.lastActivityAt,
  );
}

function completeProcessAction(job: Job, eventId: string, completedAt: string): Job {
  return applyProcessDerivedFields(
    {
      ...job,
      timeline: job.timeline.map((event) =>
        event.id === eventId
          ? {
              ...event,
              status: 'completed',
              completedAt,
              updatedAt: completedAt,
            }
          : event,
      ),
      nextAction: job.nextAction?.sourceEventId === eventId ? undefined : job.nextAction,
      updatedAt: completedAt,
    },
    job.createdAt ?? job.lastActivityAt,
  );
}

function cancelProcessAction(job: Job, eventId: string, timestamp: string): Job {
  return applyProcessDerivedFields(
    {
      ...job,
      timeline: job.timeline.map((event) =>
        event.id === eventId
          ? {
              ...event,
              status: 'cancelled',
              updatedAt: timestamp,
            }
          : event,
      ),
      updatedAt: timestamp,
    },
    job.createdAt ?? job.lastActivityAt,
  );
}

function processEventFromNextAction(
  jobId: string,
  nextAction: NextAction,
  timestamp: string,
  existingEvent?: ApplicationProcessEvent,
): ApplicationProcessEvent {
  const eventType = getProcessEventTypeFromNextAction(nextAction);
  const isInterview = nextAction.type === 'interview';
  const isDeadlineAction = nextAction.type === 'assessment' || nextAction.type === 'assignment';

  return {
    id: existingEvent?.id ?? nextAction.sourceEventId ?? createJobId(),
    jobId,
    type: eventType,
    title: nextAction.title,
    roundLabel: isInterview ? nextAction.title : existingEvent?.roundLabel,
    status: isInterview ? (nextAction.dueAt ? 'scheduled' : 'pending') : isDeadlineAction ? 'pending' : 'scheduled',
    occurredAt: existingEvent?.occurredAt ?? timestamp,
    scheduledAt: isInterview ? nextAction.dueAt : existingEvent?.scheduledAt,
    deadlineAt: isDeadlineAction ? nextAction.dueAt : existingEvent?.deadlineAt ?? (!isInterview ? nextAction.dueAt : undefined),
    completedAt: undefined,
    quickNote: existingEvent?.quickNote,
    isInterviewLike: existingEvent?.isInterviewLike,
    createdAt: existingEvent?.createdAt ?? timestamp,
    updatedAt: timestamp,
  };
}

function getProcessEventTypeFromNextAction(nextAction: NextAction): ApplicationProcessEvent['type'] {
  if (nextAction.type === 'interview') {
    return 'interview';
  }

  if (nextAction.type === 'assessment') {
    return 'assessment';
  }

  if (nextAction.type === 'assignment') {
    return 'assignment';
  }

  return 'custom';
}
