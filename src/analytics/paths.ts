import type { ApplicationProcessEvent, Job } from '../types/job';
import { mapProcessEventToAnalyticsStage } from './stageMapping';
import type { AnalyticsDateRange, AnalyticsPath, AnalyticsPathNode, JobAnalyticsPath } from './types';

export function buildAnalyticsPath(job: Job, range?: AnalyticsDateRange): AnalyticsPath {
  const nodes = job.timeline
    .filter((event) => event.status !== 'cancelled')
    .filter((event) => isEventInRange(event, range))
    .map((event) => eventToPathNode(job.id, event))
    .filter((node): node is AnalyticsPathNode => Boolean(node))
    .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())
    .filter((node, index, allNodes) => index === 0 || allNodes[index - 1].stage !== node.stage);

  return { job, nodes };
}

export function buildJobAnalyticsPath(job: Job, range?: AnalyticsDateRange): JobAnalyticsPath {
  const path = buildAnalyticsPath(job, range);

  return {
    company: job.company,
    jobId: job.id,
    jobTitle: job.jobTitle,
    stages: path.nodes.map((node) => node.stage),
  };
}

export function getAnalyticsEventTime(event: ApplicationProcessEvent): string | undefined {
  return event.completedAt ?? event.occurredAt ?? event.scheduledAt ?? event.createdAt;
}

function eventToPathNode(jobId: string, event: ApplicationProcessEvent): AnalyticsPathNode | null {
  const stage = mapProcessEventToAnalyticsStage(event);
  const time = getAnalyticsEventTime(event);

  if (!stage || !time) {
    return null;
  }

  return {
    eventId: event.id,
    jobId,
    stage,
    time,
  };
}

function isEventInRange(event: ApplicationProcessEvent, range?: AnalyticsDateRange): boolean {
  if (!range) {
    return true;
  }

  // Range-filtered analytics represent events that actually happened in the selected range.
  // scheduledAt/deadlineAt may position pending nodes in the all-time path, but they are not treated as progress time.
  const businessTime = event.completedAt ?? event.occurredAt;

  if (!businessTime) {
    return false;
  }

  const time = new Date(businessTime).getTime();
  return time >= range.start.getTime() && time <= range.end.getTime();
}
