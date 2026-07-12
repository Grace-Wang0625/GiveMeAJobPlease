import { describe, expect, it } from 'vitest';
import type { Job } from '../types/job';
import { formatNextActionLabel, getNextActionUrgency, sortJobsByAttentionPriority } from './nextAction';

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

  it('sorts overdue, dated, undated, and empty jobs by attention priority', () => {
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
      now,
    );

    expect(sortedJobs.map((job) => job.id)).toEqual([
      'overdue',
      'tomorrow-interview',
      'after-tomorrow-assessment',
      'undated',
      'empty-newer',
      'completed',
    ]);
  });
});
