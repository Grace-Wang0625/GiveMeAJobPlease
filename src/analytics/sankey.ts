import type { Job } from '../types/job';
import { buildAnalyticsPath } from './paths';
import {
  ANALYTICS_STAGE_ORDER,
  analyticsStageLabels,
  type AnalyticsDateRange,
  type AnalyticsStage,
  type SankeyJobDetail,
  type SankeyData,
  type SankeyLink,
  type SankeyNode,
} from './types';

export function buildSankeyData(jobs: Job[], range?: AnalyticsDateRange): SankeyData {
  const nodeJobs = new Map<AnalyticsStage, Map<string, SankeyJobDetail>>();
  const linkJobs = new Map<string, { jobs: Map<string, SankeyJobDetail>; source: AnalyticsStage; target: AnalyticsStage }>();

  jobs.forEach((job) => {
    const path = buildAnalyticsPath(job, range);
    const jobDetail = getSankeyJobDetail(job);

    path.nodes.forEach((node) => {
      const jobsForStage = nodeJobs.get(node.stage) ?? new Map<string, SankeyJobDetail>();
      jobsForStage.set(job.id, jobDetail);
      nodeJobs.set(node.stage, jobsForStage);
    });

    path.nodes.slice(0, -1).forEach((node, index) => {
      const nextNode = path.nodes[index + 1];
      const id = `${node.stage}->${nextNode.stage}`;
      const currentLink = linkJobs.get(id) ?? {
        jobs: new Map<string, SankeyJobDetail>(),
        source: node.stage,
        target: nextNode.stage,
      };

      currentLink.jobs.set(job.id, jobDetail);
      linkJobs.set(id, currentLink);
    });
  });

  const nodes: SankeyNode[] = ANALYTICS_STAGE_ORDER.filter((stage) => nodeJobs.has(stage)).map((stage) => {
    const jobsForStage = getSortedJobDetails(nodeJobs.get(stage));

    return {
      id: stage,
      jobIds: jobsForStage.map((job) => job.jobId),
      jobs: jobsForStage,
      label: analyticsStageLabels[stage],
      value: jobsForStage.length,
    };
  });

  const links: SankeyLink[] = [...linkJobs.entries()].map(([id, link]) => {
    const jobsForLink = getSortedJobDetails(link.jobs);

    return {
      id,
      jobIds: jobsForLink.map((job) => job.jobId),
      jobs: jobsForLink,
      source: link.source,
      target: link.target,
      value: jobsForLink.length,
    };
  }).sort(
    (a, b) =>
      ANALYTICS_STAGE_ORDER.indexOf(a.source) - ANALYTICS_STAGE_ORDER.indexOf(b.source) ||
      ANALYTICS_STAGE_ORDER.indexOf(a.target) - ANALYTICS_STAGE_ORDER.indexOf(b.target),
  );

  return { links, nodes };
}

function getSankeyJobDetail(job: Job): SankeyJobDetail {
  return {
    company: job.company,
    jobId: job.id,
    jobTitle: job.jobTitle,
    lastActivityAt: job.lastActivityAt,
  };
}

function getSortedJobDetails(jobs?: Map<string, SankeyJobDetail>): SankeyJobDetail[] {
  return [...(jobs?.values() ?? [])].sort((a, b) => {
    const timeDiff = new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime();

    if (timeDiff !== 0) {
      return timeDiff;
    }

    return `${a.company} ${a.jobTitle}`.localeCompare(`${b.company} ${b.jobTitle}`);
  });
}
