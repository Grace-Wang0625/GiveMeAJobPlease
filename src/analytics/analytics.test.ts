import { describe, expect, it } from 'vitest';
import { ANALYTICS_STAGE_COLORS } from './colors';
import { getAnalyticsRangeForPreset, getCurrentWeekRange } from './dateRange';
import { getAnalyticsMetrics, getWeeklyMetrics } from './metrics';
import { buildAnalyticsPath } from './paths';
import {
  ANALYTICS_RANGE_CONFIG,
  buildOverviewMetricItems,
  getAnalyticsOverviewDescription,
} from './rangeConfig';
import { buildSankeyData } from './sankey';
import { ANALYTICS_STAGE_ORDER } from './types';
import { getWeeklyActivityBoardMetrics } from './weeklyBoard';
import type { ApplicationProcessEvent, Job } from '../types/job';

describe('analytics paths', () => {
  it('maps a standard path from application to offer', () => {
    const job = makeJob([
      event('a', 'application_submitted', '已投递', '2026-07-06T10:00:00+08:00'),
      event('b', 'assessment', '在线测评', '2026-07-07T10:00:00+08:00'),
      event('c', 'interview', '一面', '2026-07-08T10:00:00+08:00', { roundLabel: '一面' }),
      event('d', 'interview', '二面', '2026-07-09T10:00:00+08:00', { roundLabel: '二面' }),
      event('e', 'offer', 'Offer', '2026-07-10T10:00:00+08:00'),
    ]);

    expect(buildAnalyticsPath(job).nodes.map((node) => node.stage)).toEqual([
      'application',
      'assessment',
      'interview_round_1',
      'interview_round_2',
      'offer',
    ]);
  });

  it('allows jumping directly to second round without auto-filling first round', () => {
    const job = makeJob([
      event('a', 'application_submitted', '已投递', '2026-07-06T10:00:00+08:00'),
      event('b', 'interview', '二面通知', '2026-07-08T10:00:00+08:00'),
      event('c', 'offer', 'Offer', '2026-07-10T10:00:00+08:00'),
    ]);

    expect(buildAnalyticsPath(job).nodes.map((node) => node.stage)).toEqual([
      'application',
      'interview_round_2',
      'offer',
    ]);
  });

  it('keeps HR interview as its own stage', () => {
    const job = makeJob([
      event('a', 'application_submitted', '已投递', '2026-07-06T10:00:00+08:00'),
      event('b', 'hr_interview', 'HR 面', '2026-07-08T10:00:00+08:00'),
    ]);

    expect(buildAnalyticsPath(job).nodes.map((node) => node.stage)).toEqual(['application', 'hr_interview']);
  });

  it('keeps rejected as a terminal business stage without using inactive', () => {
    const job = makeJob([
      event('a', 'application_submitted', '已投递', '2026-01-06T10:00:00+08:00'),
      event('b', 'rejected', 'Rejected', '2026-01-08T10:00:00+08:00'),
    ]);

    expect(buildAnalyticsPath(job).nodes.map((node) => node.stage)).toEqual(['application', 'rejected']);
  });

  it('deduplicates consecutive duplicate first-round stages', () => {
    const job = makeJob([
      event('a', 'application_submitted', '已投递', '2026-07-06T10:00:00+08:00'),
      event('b', 'interview', '一面邀请', '2026-07-08T10:00:00+08:00'),
      event('c', 'interview', '第一轮补充沟通', '2026-07-08T11:00:00+08:00'),
      event('d', 'interview', '二面', '2026-07-09T10:00:00+08:00'),
    ]);

    expect(buildAnalyticsPath(job).nodes.map((node) => node.stage)).toEqual([
      'application',
      'interview_round_1',
      'interview_round_2',
    ]);
  });

  it('maps third round and final interview separately', () => {
    const job = makeJob([
      event('a', 'interview', '三面', '2026-07-08T10:00:00+08:00'),
      event('b', 'interview', 'Final Interview', '2026-07-09T10:00:00+08:00'),
    ]);

    expect(buildAnalyticsPath(job).nodes.map((node) => node.stage)).toEqual([
      'interview_round_3_plus',
      'final_interview',
    ]);
  });

  it('maps an unknown technical interview to other interview', () => {
    const job = makeJob([event('a', 'interview', 'Technical Interview', '2026-07-08T10:00:00+08:00')]);

    expect(buildAnalyticsPath(job).nodes.map((node) => node.stage)).toEqual(['other_interview']);
  });

  it('counts weekly interview sessions and unique jobs separately', () => {
    const now = new Date('2026-07-13T12:00:00+08:00');
    const weekRange = getCurrentWeekRange(now);
    const job = makeJob([
      event('a', 'interview', '一面', '2026-07-13T09:00:00+08:00'),
      event('b', 'interview', '二面', '2026-07-13T10:00:00+08:00'),
    ]);

    expect(getWeeklyMetrics([job], weekRange)).toMatchObject({
      interviewJobCount: 1,
      interviewSessionCount: 2,
    });
  });

  it('does not turn inactive active jobs into rejected in analytics', () => {
    const job = makeJob([event('a', 'application_submitted', '已投递', '2026-01-06T10:00:00+08:00')], {
      lifecycleStatus: 'active',
      lastActivityAt: '2026-01-06T10:00:00+08:00',
    });

    expect(buildAnalyticsPath(job).nodes.map((node) => node.stage)).toEqual(['application']);
    expect(buildSankeyData([job]).links).toEqual([]);
  });

  it('ignores future deadline-only assessment for weekly metrics', () => {
    const now = new Date('2026-07-13T12:00:00+08:00');
    const weekRange = getCurrentWeekRange(now);
    const job = makeJob([
      {
        ...event('a', 'assessment', '在线测评', '2026-06-30T10:00:00+08:00'),
        deadlineAt: '2026-07-17T18:00:00+08:00',
      },
    ]);

    expect(getWeeklyMetrics([job], weekRange).assessmentCount).toBe(0);
  });

  it('filters paths by selected date range', () => {
    const now = new Date('2026-07-13T12:00:00+08:00');
    const weekRange = getAnalyticsRangeForPreset('week', now);
    const job = makeJob([
      event('a', 'application_submitted', '已投递', '2026-07-01T10:00:00+08:00'),
      event('b', 'interview', '一面', '2026-07-13T10:00:00+08:00'),
    ]);

    expect(buildAnalyticsPath(job, weekRange).nodes.map((node) => node.stage)).toEqual(['interview_round_1']);
  });

  it('uses all-record overview copy and metric labels without week text', () => {
    const metrics = getAnalyticsMetrics([
      makeJob([
        event('a', 'application_submitted', '已投递', '2026-01-01T10:00:00+08:00'),
        event('b', 'offer', 'Offer', '2026-07-01T10:00:00+08:00'),
      ]),
    ]);
    const labels = buildOverviewMetricItems(metrics, 'all').map((item) => item.label);

    expect(ANALYTICS_RANGE_CONFIG.all.sectionTitle).toBe('整体概览');
    expect(getAnalyticsOverviewDescription('all')).toBe('按全部招聘流程中的业务时间统计。');
    expect(labels).toContain('累计投递');
    expect(labels).toContain('累计 Offer');
    expect(labels).not.toContain('本周新增投递');
  });

  it('uses weekly overview copy and metric labels', () => {
    const labels = buildOverviewMetricItems(emptyMetrics(), 'week').map((item) => item.label);

    expect(ANALYTICS_RANGE_CONFIG.week.sectionTitle).toBe('本周概览');
    expect(getAnalyticsOverviewDescription('week')).toBe('按本周招聘流程中的业务时间统计。');
    expect(labels).toContain('本周新增投递');
    expect(labels).toContain('本周面试场次');
  });

  it('uses monthly overview copy and metric labels without weekly labels', () => {
    const labels = buildOverviewMetricItems(emptyMetrics(), 'month').map((item) => item.label);

    expect(ANALYTICS_RANGE_CONFIG.month.sectionTitle).toBe('本月概览');
    expect(getAnalyticsOverviewDescription('month')).toBe('按本月招聘流程中的业务时间统计。');
    expect(labels).toContain('本月新增投递');
    expect(labels).not.toContain('本周面试场次');
  });

  it('recalculates overview metrics for all, week, and month ranges', () => {
    const now = new Date('2026-07-13T12:00:00+08:00');
    const weekRange = getAnalyticsRangeForPreset('week', now);
    const monthRange = getAnalyticsRangeForPreset('month', now);
    const jobs = [
      makeJob([
        event('old-application', 'application_submitted', '已投递', '2026-06-20T10:00:00+08:00'),
        event('month-application', 'application_submitted', '已投递', '2026-07-02T10:00:00+08:00'),
        event('week-interview', 'interview', '一面', '2026-07-13T10:00:00+08:00'),
      ]),
    ];

    expect(getAnalyticsMetrics(jobs).applicationCount).toBe(1);
    expect(getAnalyticsMetrics(jobs, monthRange).applicationCount).toBe(1);
    expect(getAnalyticsMetrics(jobs, weekRange).applicationCount).toBe(0);
    expect(getAnalyticsMetrics(jobs, weekRange).interviewSessionCount).toBe(1);
  });

  it('builds weekly board metrics from this week business events', () => {
    const now = new Date('2026-07-15T12:00:00+08:00');
    const jobs = [
      makeJob(
        [
          event('a1', 'application_submitted', '已投递', '2026-07-14T10:00:00+08:00'),
          event('a2', 'assessment', 'OA', '2026-07-15T10:00:00+08:00'),
          event('a3', 'interview', '一面', '2026-07-15T11:00:00+08:00'),
        ],
        { company: '京东', id: 'job-a' },
      ),
      makeJob(
        [
          event('b1', 'application_submitted', '已投递', '2026-07-15T10:00:00+08:00'),
          event('b2', 'interview', '一面', '2026-07-15T11:00:00+08:00'),
        ],
        { company: '京东', id: 'job-b' },
      ),
      makeJob(
        [
          event('c1', 'application_submitted', '已投递', '2026-07-08T10:00:00+08:00'),
          event('c2', 'assessment', 'OA', '2026-07-15T10:00:00+08:00', { status: 'cancelled' }),
          event('c3', 'interview', '一面安排', '2026-07-15T11:00:00+08:00', {
            completedAt: undefined,
            occurredAt: undefined,
            scheduledAt: '2026-07-15T11:00:00+08:00',
            status: 'scheduled',
          }),
        ],
        { company: '阿里巴巴', id: 'job-c' },
      ),
    ];

    expect(getWeeklyActivityBoardMetrics(jobs, now)).toEqual({
      assessmentEventCount: 1,
      interviewCompanyCount: 1,
      newApplicationCompanyCount: 1,
      newApplicationJobCount: 2,
    });
  });

  it('defines stable semantic colors for every analytics stage', () => {
    ANALYTICS_STAGE_ORDER.forEach((stage) => {
      expect(ANALYTICS_STAGE_COLORS[stage].node).toMatch(/^#/);
      expect(ANALYTICS_STAGE_COLORS[stage].link).toMatch(/^#/);
      expect(ANALYTICS_STAGE_COLORS[stage].border).toMatch(/^#/);
    });

    expect(ANALYTICS_STAGE_COLORS.offer.node).not.toBe('#000000');
    expect(ANALYTICS_STAGE_COLORS.offer.link).not.toBe('#000000');
    expect(ANALYTICS_STAGE_COLORS.rejected.link.toLowerCase()).not.toBe('#ff0000');
  });

  it('keeps sankey color mapping stable when data changes', () => {
    const before = ANALYTICS_STAGE_COLORS.application.link;

    buildSankeyData([
      makeJob([
        event('a', 'application_submitted', '已投递', '2026-07-01T10:00:00+08:00'),
        event('b', 'assessment', '在线测评', '2026-07-02T10:00:00+08:00'),
      ]),
    ]);

    expect(ANALYTICS_STAGE_COLORS.application.link).toBe(before);
  });

  it('builds real sankey branches without forcing a single main path', () => {
    const data = buildSankeyData([
      makeJob(
        [
          event('a1', 'application_submitted', '已投递', '2026-07-01T10:00:00+08:00'),
          event('a2', 'assessment', 'OA', '2026-07-02T10:00:00+08:00'),
          event('a3', 'interview', '一面', '2026-07-03T10:00:00+08:00'),
        ],
        { id: 'job-a' },
      ),
      makeJob(
        [
          event('b1', 'application_submitted', '已投递', '2026-07-01T10:00:00+08:00'),
          event('b2', 'interview', '一面', '2026-07-03T10:00:00+08:00'),
        ],
        { id: 'job-b' },
      ),
    ]);

    expect(getLinkValue(data, 'application', 'assessment')).toBe(1);
    expect(getLinkValue(data, 'assessment', 'interview_round_1')).toBe(1);
    expect(getLinkValue(data, 'application', 'interview_round_1')).toBe(1);
  });

  it('keeps rejected links from different source stages', () => {
    const data = buildSankeyData([
      makeJob(
        [
          event('a1', 'application_submitted', '已投递', '2026-07-01T10:00:00+08:00'),
          event('a2', 'rejected', 'Rejected', '2026-07-02T10:00:00+08:00'),
        ],
        { id: 'job-a' },
      ),
      makeJob(
        [
          event('b1', 'assessment', 'OA', '2026-07-01T10:00:00+08:00'),
          event('b2', 'rejected', 'Rejected', '2026-07-02T10:00:00+08:00'),
        ],
        { id: 'job-b' },
      ),
      makeJob(
        [
          event('c1', 'interview', '一面', '2026-07-01T10:00:00+08:00'),
          event('c2', 'rejected', 'Rejected', '2026-07-02T10:00:00+08:00'),
        ],
        { id: 'job-c' },
      ),
    ]);

    expect(getLinkValue(data, 'application', 'rejected')).toBe(1);
    expect(getLinkValue(data, 'assessment', 'rejected')).toBe(1);
    expect(getLinkValue(data, 'interview_round_1', 'rejected')).toBe(1);
  });

  it('keeps offer links from different source stages', () => {
    const data = buildSankeyData([
      makeJob(
        [
          event('a1', 'interview', '一面', '2026-07-01T10:00:00+08:00'),
          event('a2', 'offer', 'Offer', '2026-07-02T10:00:00+08:00'),
        ],
        { id: 'job-a' },
      ),
      makeJob(
        [
          event('b1', 'interview', '二面', '2026-07-01T10:00:00+08:00'),
          event('b2', 'offer', 'Offer', '2026-07-02T10:00:00+08:00'),
        ],
        { id: 'job-b' },
      ),
      makeJob(
        [
          event('c1', 'hr_interview', 'HR 面', '2026-07-01T10:00:00+08:00'),
          event('c2', 'offer', 'Offer', '2026-07-02T10:00:00+08:00'),
        ],
        { id: 'job-c' },
      ),
    ]);

    expect(getLinkValue(data, 'interview_round_1', 'offer')).toBe(1);
    expect(getLinkValue(data, 'interview_round_2', 'offer')).toBe(1);
    expect(getLinkValue(data, 'hr_interview', 'offer')).toBe(1);
  });

  it('stores deduplicated job details on sankey nodes', () => {
    const data = buildSankeyData([
      makeJob([event('a1', 'interview', '一面', '2026-07-01T10:00:00+08:00')], { id: 'job-a' }),
      makeJob([event('b1', 'interview', '一面', '2026-07-01T10:00:00+08:00')], { id: 'job-b' }),
      makeJob([event('c1', 'interview', '一面', '2026-07-01T10:00:00+08:00')], { id: 'job-c' }),
    ]);
    const node = data.nodes.find((item) => item.id === 'interview_round_1');

    expect(node?.value).toBe(3);
    expect(node?.jobs).toHaveLength(3);
  });

  it('stores only jobs that pass through a specific sankey link', () => {
    const data = buildSankeyData([
      makeJob(
        [
          event('a1', 'interview', '一面', '2026-07-01T10:00:00+08:00'),
          event('a2', 'interview', '二面', '2026-07-02T10:00:00+08:00'),
        ],
        { id: 'job-a' },
      ),
      makeJob(
        [
          event('b1', 'interview', '一面', '2026-07-01T10:00:00+08:00'),
          event('b2', 'interview', '二面', '2026-07-02T10:00:00+08:00'),
        ],
        { id: 'job-b' },
      ),
      makeJob(
        [
          event('c1', 'interview', '一面', '2026-07-01T10:00:00+08:00'),
          event('c2', 'hr_interview', 'HR 面', '2026-07-02T10:00:00+08:00'),
        ],
        { id: 'job-c' },
      ),
    ]);
    const link = getLink(data, 'interview_round_1', 'interview_round_2');

    expect(link?.value).toBe(2);
    expect(link?.jobs.map((job) => job.jobId).sort()).toEqual(['job-a', 'job-b']);
  });

  it('deduplicates repeated first-round interviews on the same node', () => {
    const data = buildSankeyData([
      makeJob([
        event('a1', 'interview', '技术一面', '2026-07-01T10:00:00+08:00', { roundLabel: '一面' }),
        event('a2', 'interview', '业务一面', '2026-07-01T11:00:00+08:00', { roundLabel: '一面' }),
      ]),
    ]);
    const node = data.nodes.find((item) => item.id === 'interview_round_1');

    expect(node?.value).toBe(1);
    expect(node?.jobs).toHaveLength(1);
  });

  it('deduplicates the same job on the same edge', () => {
    const data = buildSankeyData([
      makeJob([
        event('a1', 'interview', '一面', '2026-07-01T10:00:00+08:00'),
        event('a2', 'interview', '二面', '2026-07-02T10:00:00+08:00'),
        event('a3', 'interview', '一面补充', '2026-07-03T10:00:00+08:00'),
        event('a4', 'interview', '二面补充', '2026-07-04T10:00:00+08:00'),
      ]),
    ]);
    const link = getLink(data, 'interview_round_1', 'interview_round_2');

    expect(link?.value).toBe(1);
    expect(link?.jobs).toHaveLength(1);
  });

  it('keeps original Chinese company and job title in sankey details', () => {
    const data = buildSankeyData([
      makeJob([event('a1', 'interview', '一面', '2026-07-01T10:00:00+08:00')], {
        company: '京东',
        id: 'job-cn',
        jobTitle: '数据分析师',
      }),
    ]);
    const node = data.nodes.find((item) => item.id === 'interview_round_1');

    expect(node?.jobs[0]).toMatchObject({ company: '京东', jobTitle: '数据分析师' });
  });

  it('filters sankey details by the selected date range', () => {
    const now = new Date('2026-07-13T12:00:00+08:00');
    const weekRange = getAnalyticsRangeForPreset('week', now);
    const data = buildSankeyData(
      [
        makeJob([event('old', 'interview', '一面', '2026-07-01T10:00:00+08:00')], { id: 'old-job' }),
        makeJob([event('week', 'interview', '一面', '2026-07-13T10:00:00+08:00')], { id: 'week-job' }),
      ],
      weekRange,
    );
    const node = data.nodes.find((item) => item.id === 'interview_round_1');

    expect(node?.jobIds).toEqual(['week-job']);
  });

  it('does not include scheduled-only sankey nodes in a selected date range', () => {
    const now = new Date('2026-07-13T12:00:00+08:00');
    const weekRange = getAnalyticsRangeForPreset('week', now);
    const data = buildSankeyData(
      [
        makeJob([
          {
            ...event('scheduled', 'interview', '一面', '2026-06-30T10:00:00+08:00'),
            completedAt: undefined,
            occurredAt: undefined,
            scheduledAt: '2026-07-13T10:00:00+08:00',
            status: 'scheduled',
          },
        ]),
      ],
      weekRange,
    );

    expect(data).toEqual({ links: [], nodes: [] });
  });

  it('returns empty sankey data safely when there are no paths', () => {
    expect(buildSankeyData([])).toEqual({ links: [], nodes: [] });
  });
});

function makeJob(events: ApplicationProcessEvent[], overrides: Partial<Job> = {}): Job {
  return {
    id: overrides.id ?? 'job-1',
    sourceType: 'manual',
    company: '京东',
    jobTitle: '数据分析师',
    location: '北京',
    lifecycleStatus: 'active',
    currentStage: '已投递',
    createdAt: '2026-07-01T10:00:00+08:00',
    updatedAt: '2026-07-01T10:00:00+08:00',
    lastActivityAt: '2026-07-01T10:00:00+08:00',
    descriptionOriginal: '',
    descriptionSummary: '',
    timeline: events,
    ...overrides,
  };
}

function event(
  id: string,
  type: ApplicationProcessEvent['type'],
  title: string,
  completedAt: string,
  overrides: Partial<ApplicationProcessEvent> = {},
): ApplicationProcessEvent {
  return {
    id,
    type,
    title,
    status: 'completed',
    completedAt,
    createdAt: completedAt,
    updatedAt: completedAt,
    ...overrides,
  };
}

function emptyMetrics() {
  return {
    applicationCount: 0,
    assessmentCount: 0,
    interviewJobCount: 0,
    interviewSessionCount: 0,
    offerCount: 0,
  };
}

function getLink(
  data: ReturnType<typeof buildSankeyData>,
  source: (typeof ANALYTICS_STAGE_ORDER)[number],
  target: (typeof ANALYTICS_STAGE_ORDER)[number],
) {
  return data.links.find((link) => link.source === source && link.target === target);
}

function getLinkValue(
  data: ReturnType<typeof buildSankeyData>,
  source: (typeof ANALYTICS_STAGE_ORDER)[number],
  target: (typeof ANALYTICS_STAGE_ORDER)[number],
) {
  return getLink(data, source, target)?.value ?? 0;
}
