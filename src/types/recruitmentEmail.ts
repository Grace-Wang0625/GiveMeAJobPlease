import type { ApplicationProcessEventStatus, ApplicationProcessEventType } from './job';

export type EmailProvider = 'gmail' | 'outlook' | 'qq' | '163' | 'unknown';

export type ExtractedEmailPage = {
  subject: string | null;
  senderName: string | null;
  senderEmail: string | null;
  sentAt: string | null;
  bodyText: string;
  links: Array<{
    text: string | null;
    url: string;
  }>;
  pageUrl: string;
  provider: EmailProvider;
};

export type RecruitmentMatchHints = {
  company: string | null;
  jobTitle: string | null;
  externalJobId: string | null;
  senderDomain: string | null;
  mentionedDomains: string[];
};

export type ParsedRecruitmentEventType = 'assessment' | 'interview' | 'hr_interview' | 'offer' | 'rejected' | 'other';

export type ParsedRecruitmentEvent = {
  eventType: ParsedRecruitmentEventType;
  title: string;
  roundLabel: string | null;
  occurredAt: string | null;
  scheduledAt: string | null;
  completedAt: string | null;
  deadlineAt: string | null;
  rawTimeText: string | null;
  timezone: string | null;
  timeIsAmbiguous: boolean;
  assessment: {
    name: string | null;
    content: string | null;
    platform: string | null;
    candidateId: string | null;
    accessCode: string | null;
  } | null;
  interview: {
    format: 'online' | 'offline' | 'unknown';
    content: string | null;
    platform: string | null;
    address: string | null;
    meetingId: string | null;
    meetingPassword: string | null;
  } | null;
  actionUrl: string | null;
  meetingUrl: string | null;
  summary: string | null;
  confidence: number;
  warnings: string[];
};

export type ParsedRecruitmentEmail = {
  isRecruitmentEmail: boolean;
  company: string | null;
  normalizedCompany: string | null;
  jobTitle: string | null;
  normalizedJobTitle: string | null;
  location: string | null;
  normalizedLocation: string | null;
  externalJobId: string | null;
  matchHints: RecruitmentMatchHints;
  events: ParsedRecruitmentEvent[];
  overallConfidence: number;
  warnings: string[];
};

export type RecruitmentEventDraft = {
  id: string;
  selected: boolean;
  type: ApplicationProcessEventType;
  title?: string;
  roundLabel?: string;
  status?: ApplicationProcessEventStatus;
  occurredAt?: string;
  scheduledAt?: string;
  completedAt?: string;
  deadlineAt?: string;
  rawDeadlineText?: string;
  actionUrl?: string;
  meetingUrl?: string;
  quickNote?: string;
  note?: string;
  confidence?: number;
  warnings?: string[];
  assessmentName?: string;
  assessmentContent?: string;
  assessmentPlatform?: string;
  candidateId?: string;
  accessCode?: string;
  interviewFormat?: 'online' | 'offline' | 'unknown';
  interviewContent?: string;
  interviewPlatform?: string;
  interviewAddress?: string;
  meetingId?: string;
  meetingPassword?: string;
  timezone?: string;
  timeIsAmbiguous?: boolean;
};

export type JobMatchConfidence = 'high' | 'medium' | 'low';

export type JobMatchCandidate = {
  jobId: string;
  score: number;
  confidence: JobMatchConfidence;
  reasons: string[];
};

export type PendingRecruitmentImport = {
  id: string;
  emailPage: Pick<ExtractedEmailPage, 'provider' | 'pageUrl' | 'subject' | 'senderName' | 'senderEmail' | 'sentAt'> & {
    bodyTextLength: number;
    linksCount: number;
  };
  parsed: ParsedRecruitmentEmail;
  eventDrafts: RecruitmentEventDraft[];
  matchCandidates: JobMatchCandidate[];
  matchedJobId?: string;
  createdAt: string;
};

export type PendingEmailDraft = {
  id: string;
  subject?: string;
  sender?: string;
  company?: string;
  jobTitle?: string;
  eventCount: number;
  createdAt: string;
};

export type EmailParseDebugRecord = {
  id: string;
  createdAt: string;
  status: 'started' | 'parsed' | 'failed';
  message?: string;
  provider?: EmailProvider;
  subjectCaptured?: boolean;
  sentAtCaptured?: boolean;
  bodyTextLength?: number;
  linksCount?: number;
  deepSeekSucceeded?: boolean;
  eventCount?: number;
  companyMissing?: boolean;
  jobTitleMissing?: boolean;
  schemaErrors?: string[];
  candidateCount?: number;
  parsed?: ParsedRecruitmentEmail;
};
