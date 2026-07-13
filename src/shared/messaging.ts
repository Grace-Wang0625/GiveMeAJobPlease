import type { JobDraft } from '../types/job';
import type { ExtractedEmailPage } from '../types/recruitmentEmail';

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
  | { type: 'EXTRACT_CURRENT_EMAIL' }
  | { type: 'PARSE_CURRENT_JOB'; tabId: number }
  | { type: 'PARSE_CURRENT_EMAIL'; tabId: number }
  | { type: 'OPEN_DASHBOARD' }
  | { type: 'DETECTION_UPDATED'; detection: JobPageDetection };

export type ExtensionResponse =
  | { ok: true; detection: JobPageDetection }
  | { ok: true; draft: JobDraft }
  | { ok: true; pageContent: CapturedPageContent }
  | { ok: true; emailPage: ExtractedEmailPage }
  | { ok: true }
  | { ok: false; error: string };
