import type { JobDraft } from '../types/job';

export type JobPageDetection = {
  isLikelyJobPage: boolean;
  confidence: number;
  reasons: string[];
  preview?: {
    company?: string;
    jobTitle?: string;
    location?: string;
  };
};

export type CapturedPageContent = {
  title: string;
  url: string;
  text: string;
};

export type ExtensionMessage =
  | { type: 'DETECT_JOB_PAGE' }
  | { type: 'CAPTURE_CURRENT_JOB' }
  | { type: 'CAPTURE_PAGE_CONTENT' }
  | { type: 'CAPTURE_WITH_DEEPSEEK'; tabId: number }
  | { type: 'OPEN_DASHBOARD' }
  | { type: 'DETECTION_UPDATED'; detection: JobPageDetection };

export type ExtensionResponse =
  | { ok: true; detection: JobPageDetection }
  | { ok: true; draft: JobDraft }
  | { ok: true; pageContent: CapturedPageContent }
  | { ok: true }
  | { ok: false; error: string };
