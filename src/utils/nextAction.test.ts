import { describe, expect, it } from 'vitest';
import type { Job } from '../types/job';
import {
  formatNextActionLabel,
  getNextActionUrgency,
  getPendingPriorityAction,
  sortJobsByAttentionPriority,
} from './nextAction';

const now = new Date('2026-07-12T09:00:00+08:00');

function makeJob(overrides: Partial<Job>): Job {
  return {
    id: 'test-job',
    sourceType: 'manual',
    company: 'Test Company',
    jobTitle: 'Product Designer',
    location: 'Remote',
    lifecycleStatus: 'active',
    currentStage: 'Applied',
    lastActivityAt: '2026-07-01T12:00:00Z',
    descriptionOriginal: 'Original description',
    descriptionSummary: 'Summary',
    timeline: [],
    ...overrides,
  };
}

describe('next action display and sorting', () => {
  it('formats next action labels in natural Chinese', () => {
    const label = formatNextActionLabel(
      {
        id: 'interview',
        title: '一面',
        type: 'interview',
        dueAt: '2026-07-13T10:30:00+08:00',
      },
      now,
    );

    expect(label).toBe('明天 10:30 一面');
  });

  it('shows assessment deadline time when the deadline has a concrete time', () => {
    expect(
      formatNextActionLabel(
        { id: 'today-oa', title: '笔试 / OA', type: 'assessment', dueAt: '2026-07-12T18:30:00+08:00' },
        now,
      ),
    ).toBe('笔试需在今天 18:30 前完成');

    expect(
      formatNextActionLabel(
        { id: 'tomorrow-oa', title: '笔试 / OA', type: 'assessment', dueAt: '2026-07-13T23:59:00+08:00' },
        now,
      ),
    ).toBe('笔试需在明天 23:59 前完成');

    expect(
      formatNextActionLabel(
        { id: 'after-tomorrow-oa', title: '笔试 / OA', type: 'assessment', dueAt: '2026-07-14T09:05:00+08:00' },
        now,
      ),
    ).toBe('笔试需在后天 09:05 前完成');

    expect(
      formatNextActionLabel(
        { id: 'future-oa', title: '笔试 / OA', type: 'assessment', dueAt: '2026-07-18T14:00:00+08:00' },
        now,
      ),
    ).toBe('笔试需在7月18日 14:00 前完成');
  });

  it('shows year for cross-year assessment deadlines', () => {
    const label = formatNextActionLabel(
      { id: 'cross-year-oa', title: '笔试 / OA', type: 'assessment', dueAt: '2027-01-03T10:00:00+08:00' },
      now,
    );

    expect(label).toBe('笔试需在2027年1月3日 10:00 前完成');
  });

  it('does not invent time for date-only assessment deadlines', () => {
    const label = formatNextActionLabel(
      { id: 'date-only-oa', title: '笔试 / OA', type: 'assessment', dueAt: '2026-07-18' },
      now,
    );

    expect(label).toBe('笔试需在7月18日前完成');
  });

  it('keeps concrete time in overdue assessment labels', () => {
    const label = formatNextActionLabel(
      { id: 'overdue-oa', title: '笔试 / OA', type: 'assessment', dueAt: '2026-07-12T08:30:00+08:00' },
      now,
    );

    expect(label).toBe('笔试已于今天 08:30截止');
  });

  it('detects overdue and near-due urgency', () => {
    expect(
      getNextActionUrgency(
        { id: 'overdue', title: 'Reply offer', type: 'offer_response', dueAt: '2026-07-11T18:00:00+08:00' },
        now,
      ),
    ).toBe('overdue');
    expect(
      getNextActionUrgency(
        { id: 'soon', title: 'Interview', type: 'interview', dueAt: '2026-07-13T08:00:00+08:00' },
        now,
      ),
    ).toBe('within24Hours');
  });

  it('pins incomplete interviews and assessments by deadline, then sorts other jobs by latest activity', () => {
    const sortedJobs = sortJobsByAttentionPriority(
      [
        makeJob({ id: 'empty-newer', lastActivityAt: '2026-07-11T12:00:00Z' }),
        makeJob({
          id: 'undated',
          lastActivityAt: '2026-07-09T12:00:00Z',
          timeline: [
            {
              id: 'undated-action',
              type: 'custom',
              title: '待预约面试时间',
              status: 'pending',
              createdAt: '2026-07-09T12:00:00Z',
              updatedAt: '2026-07-09T12:00:00Z',
            },
          ],
        }),
        makeJob({
          id: 'after-tomorrow-assessment',
          timeline: [
            {
              id: 'assessment',
              type: 'assessment',
              title: '完成 OA',
              status: 'pending',
              deadlineAt: '2026-07-14T18:00:00+08:00',
              createdAt: '2026-07-10T12:00:00Z',
              updatedAt: '2026-07-10T12:00:00Z',
            },
          ],
        }),
        makeJob({
          id: 'tomorrow-interview',
          timeline: [
            {
              id: 'interview',
              type: 'interview',
              title: '一面',
              roundLabel: '一面',
              status: 'scheduled',
              scheduledAt: '2026-07-13T10:30:00+08:00',
              createdAt: '2026-07-10T12:00:00Z',
              updatedAt: '2026-07-10T12:00:00Z',
            },
          ],
        }),
        makeJob({
          id: 'overdue',
          timeline: [
            {
              id: 'overdue-action',
              type: 'assessment',
              title: '完成 OA',
              status: 'pending',
              deadlineAt: '2026-07-10T18:00:00+08:00',
              createdAt: '2026-07-10T12:00:00Z',
              updatedAt: '2026-07-10T12:00:00Z',
            },
          ],
        }),
        makeJob({
          id: 'completed',
          lastActivityAt: '2026-07-10T12:00:00Z',
          timeline: [
            {
              id: 'completed-action',
              type: 'assessment',
              title: '完成 OA',
              status: 'completed',
              deadlineAt: '2026-07-12T18:00:00+08:00',
              completedAt: '2026-07-12T10:00:00+08:00',
              createdAt: '2026-07-10T12:00:00Z',
              updatedAt: '2026-07-12T10:00:00+08:00',
            },
          ],
        }),
      ],
    );

    expect(sortedJobs.map((job) => job.id)).toEqual([
      'overdue',
      'tomorrow-interview',
      'after-tomorrow-assessment',
      'empty-newer',
      'completed',
      'undated',
    ]);
  });

  it('only treats incomplete scheduled interviews and assessments as priority actions', () => {
    const interview = makeJob({
      timeline: [
        {
          id: 'interview',
          type: 'hr_interview',
          title: 'HR 面',
          status: 'scheduled',
          scheduledAt: '2026-07-13T10:00:00+08:00',
          createdAt: '2026-07-12T10:00:00+08:00',
          updatedAt: '2026-07-12T10:00:00+08:00',
        },
      ],
    });
    const completedAssessment = makeJob({
      timeline: [
        {
          id: 'assessment',
          type: 'assessment',
          title: 'OA',
          status: 'completed',
          deadlineAt: '2026-07-13T18:00:00+08:00',
          completedAt: '2026-07-12T18:00:00+08:00',
          createdAt: '2026-07-12T10:00:00+08:00',
          updatedAt: '2026-07-12T18:00:00+08:00',
        },
      ],
    });

    expect(getPendingPriorityAction(interview)?.type).toBe('interview');
    expect(getPendingPriorityAction(completedAssessment)).toBeUndefined();
  });
});
