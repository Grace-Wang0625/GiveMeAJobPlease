import type { Job } from '../types/job';

export type AnalyticsStage =
  | 'application'
  | 'assessment'
  | 'interview_round_1'
  | 'interview_round_2'
  | 'interview_round_3_plus'
  | 'final_interview'
  | 'hr_interview'
  | 'offer'
  | 'rejected'
  | 'withdrawn'
  | 'other_interview';

export type AnalyticsDateRange = {
  end: Date;
  start: Date;
};

export type AnalyticsRangePreset = 'all' | 'week' | 'month';

export type AnalyticsPathNode = {
  eventId: string;
  jobId: string;
  stage: AnalyticsStage;
  time: string;
};

export type AnalyticsPath = {
  job: Job;
  nodes: AnalyticsPathNode[];
};

export type JobAnalyticsPath = {
  company: string;
  jobId: string;
  jobTitle: string;
  stages: AnalyticsStage[];
};

export type SankeyJobDetail = {
  company: string;
  jobId: string;
  jobTitle: string;
  lastActivityAt: string;
};

export type SankeyNode = {
  id: AnalyticsStage;
  jobIds: string[];
  jobs: SankeyJobDetail[];
  label: string;
  value: number;
};

export type SankeyLink = {
  id: string;
  jobIds: string[];
  jobs: SankeyJobDetail[];
  source: AnalyticsStage;
  target: AnalyticsStage;
  value: number;
};

export type SankeyData = {
  links: SankeyLink[];
  nodes: SankeyNode[];
};

export type AnalyticsMetrics = {
  applicationCount: number;
  assessmentCount: number;
  interviewJobCount: number;
  interviewSessionCount: number;
  offerCount: number;
};

export type WeeklyMetrics = AnalyticsMetrics;

export const ANALYTICS_STAGE_ORDER: AnalyticsStage[] = [
  'application',
  'assessment',
  'interview_round_1',
  'interview_round_2',
  'interview_round_3_plus',
  'final_interview',
  'hr_interview',
  'offer',
  'rejected',
  'withdrawn',
  'other_interview',
];

export const analyticsStageLabels: Record<AnalyticsStage, string> = {
  application: '已投递',
  assessment: '笔试 / OA',
  interview_round_1: '一面',
  interview_round_2: '二面',
  interview_round_3_plus: '三面及以后',
  final_interview: '终面',
  hr_interview: 'HR 面',
  offer: 'Offer',
  rejected: 'Rejected',
  withdrawn: '已放弃',
  other_interview: '其他面试',
};

export const interviewAnalyticsStages: AnalyticsStage[] = [
  'interview_round_1',
  'interview_round_2',
  'interview_round_3_plus',
  'final_interview',
  'hr_interview',
  'other_interview',
];
