import type { AnalyticsStage } from './types';

export type AnalyticsStageColor = {
  border: string;
  link: string;
  node: string;
  text: string;
};

export const ANALYTICS_STAGE_COLORS: Record<AnalyticsStage, AnalyticsStageColor> = {
  application: {
    border: '#9fb3c8',
    link: '#7390ad',
    node: '#eef4f8',
    text: '#243447',
  },
  assessment: {
    border: '#e7c77b',
    link: '#c99d3d',
    node: '#fff7df',
    text: '#4a3820',
  },
  interview_round_1: {
    border: '#9cc7e8',
    link: '#6fa8d8',
    node: '#edf7ff',
    text: '#213a56',
  },
  interview_round_2: {
    border: '#b9b7e8',
    link: '#8d8bd0',
    node: '#f2f1ff',
    text: '#312e5f',
  },
  interview_round_3_plus: {
    border: '#c6a8df',
    link: '#9f79bd',
    node: '#f7effc',
    text: '#3e2c4f',
  },
  final_interview: {
    border: '#9ba6d7',
    link: '#727ebd',
    node: '#eff2ff',
    text: '#2f365f',
  },
  hr_interview: {
    border: '#8fcfbd',
    link: '#5fae9a',
    node: '#ecfbf6',
    text: '#21473f',
  },
  offer: {
    border: '#9bd6a7',
    link: '#62b777',
    node: '#eefbf1',
    text: '#214b2b',
  },
  rejected: {
    border: '#d9aca8',
    link: '#b9847f',
    node: '#fbf1ef',
    text: '#52312e',
  },
  withdrawn: {
    border: '#c7cbd1',
    link: '#9aa1aa',
    node: '#f3f4f6',
    text: '#374151',
  },
  other_interview: {
    border: '#b9c7d8',
    link: '#8ca0b8',
    node: '#f1f6fb',
    text: '#334155',
  },
};

export const ANALYTICS_METRIC_COLORS = {
  application: ANALYTICS_STAGE_COLORS.application,
  assessment: ANALYTICS_STAGE_COLORS.assessment,
  interview: ANALYTICS_STAGE_COLORS.interview_round_1,
  offer: ANALYTICS_STAGE_COLORS.offer,
};
