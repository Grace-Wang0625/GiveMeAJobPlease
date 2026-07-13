import { describe, expect, it } from 'vitest';
import type { ApplicationProcessEvent } from '../types/job';
import {
  deriveCurrentStage,
  deriveLastActivityAt,
  deriveLifecycleStatusFromEvents,
  isInterviewProcessEvent,
  mapLegacyEventType,
} from './processEvents';

describe('application process events', () => {
  it('filters system-log style legacy events from process migration', () => {
    expect(mapLegacyEventType('details-updated', 'Job details updated')).toBeUndefined();
    expect(mapLegacyEventType('created', 'Job added')).toBeUndefined();
    expect(mapLegacyEventType('application', 'Applied through LinkedIn')).toBe('application_submitted');
    expect(mapLegacyEventType('technical interview', 'Technical interview scheduled')).toBe('interview');
  });

  it('derives current stage from the latest business process event', () => {
    const events: ApplicationProcessEvent[] = [
      {
        id: 'applied',
        type: 'application_submitted',
        title: '已投递',
        status: 'completed',
        occurredAt: '2026-07-01T10:00:00Z',
        completedAt: '2026-07-01T10:00:00Z',
        createdAt: '2026-07-01T10:00:00Z',
        updatedAt: '2026-07-01T10:00:00Z',
      },
      {
        id: 'first-round',
        type: 'interview',
        title: 'Technical Interview',
        roundLabel: '一面',
        status: 'completed',
        occurredAt: '2026-07-09T10:00:00Z',
        completedAt: '2026-07-11T10:00:00Z',
        createdAt: '2026-07-09T10:00:00Z',
        updatedAt: '2026-07-11T10:00:00Z',
        quickNote: '只是一段速记，不改变节点顺序。',
      },
      {
        id: 'second-round',
        type: 'interview',
        title: 'Hiring Manager Interview',
        roundLabel: '二面',
        status: 'scheduled',
        occurredAt: '2026-07-12T10:00:00Z',
        scheduledAt: '2026-07-15T10:00:00Z',
        createdAt: '2026-07-12T10:00:00Z',
        updatedAt: '2026-07-12T10:00:00Z',
      },
    ];

    expect(deriveCurrentStage(events)).toBe('二面');
  });

  it('recognizes interview-like custom events', () => {
    expect(isInterviewProcessEvent({ type: 'custom', isInterviewLike: true })).toBe(true);
    expect(isInterviewProcessEvent({ type: 'assessment' })).toBe(false);
  });

  it('returns active after terminal process events are removed', () => {
    const events: ApplicationProcessEvent[] = [
      {
        id: 'applied',
        type: 'application_submitted',
        title: '已投递',
        status: 'completed',
        occurredAt: '2026-07-01T10:00:00Z',
        completedAt: '2026-07-01T10:00:00Z',
        createdAt: '2026-07-01T10:00:00Z',
        updatedAt: '2026-07-01T10:00:00Z',
      },
    ];

    expect(deriveLifecycleStatusFromEvents(events, 'offer')).toBe('active');
  });

  it('derives last activity from business time, not edit time', () => {
    const events: ApplicationProcessEvent[] = [
      {
        id: 'applied',
        type: 'application_submitted',
        title: '已投递',
        status: 'completed',
        occurredAt: '2026-07-01T10:00:00Z',
        completedAt: '2026-07-01T10:00:00Z',
        createdAt: '2026-07-01T10:00:00Z',
        updatedAt: '2026-07-20T10:00:00Z',
      },
      {
        id: 'interview',
        type: 'interview',
        title: '面试',
        roundLabel: '一面',
        status: 'completed',
        occurredAt: '2026-07-08T10:00:00Z',
        completedAt: '2026-07-10T10:00:00Z',
        createdAt: '2026-07-08T10:00:00Z',
        updatedAt: '2026-07-12T10:00:00Z',
      },
    ];

    expect(deriveLastActivityAt(events, '2026-06-01T10:00:00Z')).toBe('2026-07-10T10:00:00.000Z');
  });

  it('does not use future assessment deadlines as last activity', () => {
    const events: ApplicationProcessEvent[] = [
      {
        id: 'oa',
        type: 'assessment',
        title: '笔试 / OA',
        status: 'pending',
        occurredAt: '2026-07-12T10:00:00+08:00',
        deadlineAt: '2026-07-17T23:59:00+08:00',
        createdAt: '2026-07-12T10:00:00+08:00',
        updatedAt: '2026-07-12T10:00:00+08:00',
      },
    ];

    expect(deriveLastActivityAt(events, '2026-07-01T00:00:00Z')).toBe('2026-07-12T02:00:00.000Z');
  });

  it('uses completedAt over occurredAt and ignores deadlineAt', () => {
    const events: ApplicationProcessEvent[] = [
      {
        id: 'oa',
        type: 'assessment',
        title: '笔试 / OA',
        status: 'completed',
        occurredAt: '2026-07-12T10:00:00+08:00',
        completedAt: '2026-07-15T16:00:00+08:00',
        deadlineAt: '2026-07-17T23:59:00+08:00',
        createdAt: '2026-07-12T10:00:00+08:00',
        updatedAt: '2026-07-15T16:00:00+08:00',
      },
    ];

    expect(deriveLastActivityAt(events, '2026-07-01T00:00:00Z')).toBe('2026-07-15T08:00:00.000Z');
  });

  it('does not use future interview scheduledAt as last activity', () => {
    const events: ApplicationProcessEvent[] = [
      {
        id: 'interview',
        type: 'interview',
        title: '面试',
        roundLabel: '一面',
        status: 'scheduled',
        occurredAt: '2026-07-13T09:00:00+08:00',
        scheduledAt: '2026-07-16T14:00:00+08:00',
        createdAt: '2026-07-13T09:00:00+08:00',
        updatedAt: '2026-07-13T09:00:00+08:00',
      },
    ];

    expect(deriveLastActivityAt(events, '2026-07-01T00:00:00Z')).toBe('2026-07-13T01:00:00.000Z');
  });

  it('uses the latest completed event when OA deadline is later', () => {
    const events: ApplicationProcessEvent[] = [
      {
        id: 'oa',
        type: 'assessment',
        title: '笔试 / OA',
        status: 'completed',
        occurredAt: '2026-07-12T10:00:00+08:00',
        completedAt: '2026-07-15T16:00:00+08:00',
        deadlineAt: '2026-07-17T23:59:00+08:00',
        createdAt: '2026-07-12T10:00:00+08:00',
        updatedAt: '2026-07-15T16:00:00+08:00',
      },
      {
        id: 'interview',
        type: 'interview',
        title: '面试',
        roundLabel: '一面',
        status: 'completed',
        occurredAt: '2026-07-13T09:00:00+08:00',
        scheduledAt: '2026-07-16T14:00:00+08:00',
        completedAt: '2026-07-16T15:00:00+08:00',
        createdAt: '2026-07-13T09:00:00+08:00',
        updatedAt: '2026-07-16T15:00:00+08:00',
      },
    ];

    expect(deriveLastActivityAt(events, '2026-07-01T00:00:00Z')).toBe('2026-07-16T07:00:00.000Z');
  });
});
