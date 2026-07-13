export type JobStatusFilter = 'all' | 'active' | 'offer' | 'rejected' | 'inactive';

export type JobLifecycleStatus = 'active' | 'offer' | 'rejected';

export type DisplayLifecycleStatus = 'Active' | 'Offer' | 'Rejected' | 'Inactive';

export type JobDraftSource = 'manual' | 'web_capture' | 'email_page';

export type JobStage = string;

export type NextActionType =
  | 'assessment'
  | 'interview'
  | 'assignment'
  | 'offer_response'
  | 'document'
  | 'scheduling'
  | 'other';

export type NextAction = {
  id: string;
  title: string;
  type: NextActionType;
  dueAt?: string;
  completedAt?: string;
  sourceEventId?: string;
};

export type ApplicationProcessEventType =
  | 'application_submitted'
  | 'assessment'
  | 'phone_screen'
  | 'interview'
  | 'hr_interview'
  | 'assignment'
  | 'offer'
  | 'rejected'
  | 'withdrawn'
  | 'custom';

export type ApplicationProcessEventStatus = 'pending' | 'scheduled' | 'completed' | 'cancelled';

export type ApplicationProcessEvent = {
  id: string;
  jobId?: string;
  type: ApplicationProcessEventType;
  title: string;
  roundLabel?: string;
  status?: ApplicationProcessEventStatus;
  scheduledAt?: string;
  completedAt?: string;
  deadlineAt?: string;
  rawDeadlineText?: string;
  actionUrl?: string;
  meetingUrl?: string;
  sourceEmailId?: string;
  quickNote?: string;
  isInterviewLike?: boolean;
  createdAt: string;
  updatedAt: string;
  occurredAt?: string;
  note?: string;
};

export type JobEvent = ApplicationProcessEvent;

export type TimelineEvent = JobEvent;

export type Job = {
  id: string;
  sourceType: JobDraftSource;
  company: string;
  jobTitle: string;
  location: string;
  sourceUrl?: string;
  sourceName?: string;
  resumeName?: string;
  originalJd?: string;
  aiSummary?: string | null;
  lifecycleStatus: JobLifecycleStatus;
  currentStage: JobStage;
  createdAt?: string;
  updatedAt?: string;
  lastActivityAt: string;
  deletedAt?: string;
  nextAction?: NextAction;
  descriptionOriginal: string;
  descriptionSummary: string;
  salaryRange?: string;
  source?: string;
  contact?: string;
  timeline: ApplicationProcessEvent[];
};

export type JobDraft = {
  sourceType: JobDraftSource;
  company: string;
  jobTitle: string;
  location?: string;
  salaryRange?: string;
  sourceUrl?: string;
  sourceName?: string;
  resumeName?: string;
  originalJd: string;
};
