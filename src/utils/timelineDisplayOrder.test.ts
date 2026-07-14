import { describe, expect, it } from 'vitest';
import type { ApplicationProcessEvent } from '../types/job';
import { sortTimelineEventsForDisplay } from './timelineDisplayOrder';

describe('timeline display order', () => {
  it('puts an unfinished current stage first and completed stages newest to oldest', () => {
    const events = [
      completedEvent('application', 'application_submitted', '投递', '2026-07-01T10:00:00+08:00'),
      completedEvent('oa', 'assessment', 'OA', '2026-07-05T10:00:00+08:00'),
      incompleteEvent('second-round', 'interview', '二面', '2026-07-12T10:00:00+08:00'),
      completedEvent('first-round', 'interview', '一面', '2026-07-10T10:00:00+08:00'),
    ];

    expect(sortTimelineEventsForDisplay(events).map((event) => event.id)).toEqual([
      'second-round',
      'first-round',
      'oa',
      'application',
    ]);
  });

  it('orders all completed stages by completedAt descending', () => {
    const events = [
      completedEvent('application', 'application_submitted', '投递', '2026-07-01T10:00:00+08:00'),
      completedEvent('hr', 'hr_interview', 'HR 面', '2026-07-13T10:00:00+08:00'),
      completedEvent('oa', 'assessment', 'OA', '2026-07-05T10:00:00+08:00'),
    ];

    expect(sortTimelineEventsForDisplay(events).map((event) => event.id)).toEqual(['hr', 'oa', 'application']);
  });

  it('uses existing valid time fields as fallback when a completed stage has no completedAt', () => {
    const events = [
      completedEvent('application', 'application_submitted', '投递', '2026-07-01T10:00:00+08:00'),
      {
        ...completedEvent('first-round', 'interview', '一面', '2026-07-10T10:00:00+08:00'),
        completedAt: undefined,
        occurredAt: '2026-07-09T10:00:00+08:00',
      },
      completedEvent('oa', 'assessment', 'OA', '2026-07-05T10:00:00+08:00'),
    ];

    expect(sortTimelineEventsForDisplay(events).map((event) => event.id)).toEqual([
      'first-round',
      'oa',
      'application',
    ]);
  });

  it('uses interview scheduled time before occurredAt when completedAt is missing', () => {
    const events = [
      completedEvent('application', 'application_submitted', '已投递', '2026-07-13T16:31:00+08:00'),
      {
        ...completedEvent('second-round', 'interview', '二面', '2026-07-13T10:00:00+08:00'),
        completedAt: undefined,
        occurredAt: '2026-07-13T10:00:00+08:00',
        scheduledAt: '2026-07-14T10:00:00+08:00',
      },
    ];

    expect(sortTimelineEventsForDisplay(events).map((event) => event.id)).toEqual([
      'second-round',
      'application',
    ]);
  });

  it('supports legacy interviewTime as a display sorting fallback', () => {
    const events = [
      completedEvent('application', 'application_submitted', '已投递', '2026-07-13T16:31:00+08:00'),
      {
        ...completedEvent('second-round', 'interview', '二面', '2026-07-13T10:00:00+08:00'),
        completedAt: undefined,
        occurredAt: '2026-07-13T10:00:00+08:00',
        interviewTime: '2026-07-14T10:00:00+08:00',
      } as ApplicationProcessEvent,
    ];

    expect(sortTimelineEventsForDisplay(events).map((event) => event.id)).toEqual([
      'second-round',
      'application',
    ]);
  });
});

function completedEvent(
  id: string,
  type: ApplicationProcessEvent['type'],
  title: string,
  completedAt: string,
): ApplicationProcessEvent {
  return {
    id,
    type,
    title,
    status: 'completed',
    completedAt,
    createdAt: completedAt,
    updatedAt: completedAt,
  };
}

function incompleteEvent(
  id: string,
  type: ApplicationProcessEvent['type'],
  title: string,
  occurredAt: string,
): ApplicationProcessEvent {
  return {
    id,
    type,
    title,
    status: 'scheduled',
    occurredAt,
    scheduledAt: occurredAt,
    createdAt: occurredAt,
    updatedAt: occurredAt,
  };
}
