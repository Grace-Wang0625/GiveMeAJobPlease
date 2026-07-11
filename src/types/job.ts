export type JobStatusFilter = 'all' | 'active' | 'offer' | 'rejected' | 'inactive';

export type JobLifecycleStatus = 'active' | 'offer' | 'rejected';

export type DisplayLifecycleStatus = 'Active' | 'Offer' | 'Rejected' | 'Inactive';

export type JobStage =
  | 'Saved'
  | 'Applied'
  | 'OA'
  | 'Recruiter Screen'
  | 'Interview'
  | 'HR Interview'
  | 'Take-home';

export type JobEvent = {
  id: string;
  type: string;
  title: string;
  occurredAt: string;
  note?: string;
};

export type TimelineEvent = JobEvent;

export type Job = {
  id: string;
  company: string;
  jobTitle: string;
  location: string;
  lifecycleStatus: JobLifecycleStatus;
  currentStage: JobStage;
  lastActivityAt: string;
  nextAction: string;
  descriptionOriginal: string;
  descriptionSummary: string;
  salaryRange?: string;
  source?: string;
  contact?: string;
  timeline: JobEvent[];
};
