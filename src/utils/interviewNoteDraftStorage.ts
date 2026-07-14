const INTERVIEW_NOTE_DRAFT_PREFIX = 'job-tracker.interviewNoteDraft.v1';

export function getInterviewNoteDraftKey(applicationId: string, stageId: string): string {
  return `${INTERVIEW_NOTE_DRAFT_PREFIX}.${applicationId}.${stageId}`;
}

export function loadInterviewNoteDraft(applicationId: string, stageId: string): string | undefined {
  const storage = getLocalStorage();
  if (!storage) {
    return undefined;
  }

  return storage.getItem(getInterviewNoteDraftKey(applicationId, stageId)) ?? undefined;
}

export function saveInterviewNoteDraft(applicationId: string, stageId: string, draft: string): void {
  const storage = getLocalStorage();
  if (!storage) {
    return;
  }

  storage.setItem(getInterviewNoteDraftKey(applicationId, stageId), draft);
}

export function clearInterviewNoteDraft(applicationId: string, stageId: string): void {
  const storage = getLocalStorage();
  if (!storage) {
    return;
  }

  storage.removeItem(getInterviewNoteDraftKey(applicationId, stageId));
}

function getLocalStorage(): Storage | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }

  return window.localStorage;
}
