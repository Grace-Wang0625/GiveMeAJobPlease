import type { Job } from '../types/job';

export const jobs: Job[] = [
  {
    id: 'northstar-product-designer',
    company: 'Northstar Labs',
    jobTitle: 'Product Designer, Growth',
    location: 'San Francisco, CA / Hybrid',
    lifecycleStatus: 'active',
    currentStage: 'Interview',
    lastActivityAt: '2026-07-10T17:30:00Z',
    nextAction: 'Prepare portfolio walkthrough for design manager interview',
    salaryRange: '$145k - $175k',
    source: 'LinkedIn',
    contact: 'Maya Chen, Design Manager',
    descriptionOriginal:
      'Northstar Labs is looking for a Product Designer to improve onboarding, activation, and collaborative workflows for small business teams. The role involves user research, prototyping, experiment design, and close partnership with product and engineering.',
    descriptionSummary:
      'Growth-focused product design role with strong ownership over onboarding and activation. Best fit if you want research, fast prototyping, and measurable product impact.',
    timeline: [
      {
        id: 'northstar-1',
        type: 'application',
        title: 'Applied through LinkedIn',
        occurredAt: '2026-07-02T09:15:00Z',
      },
      {
        id: 'northstar-2',
        type: 'email',
        title: 'Recruiter asked for availability',
        occurredAt: '2026-07-05T16:10:00Z',
        note: 'Shared times for the following week.',
      },
      {
        id: 'northstar-3',
        type: 'interview',
        title: 'Recruiter screen completed',
        occurredAt: '2026-07-10T17:30:00Z',
        note: 'Good conversation about growth design metrics and team rituals.',
      },
    ],
  },
  {
    id: 'luma-senior-product-designer',
    company: 'Luma Health',
    jobTitle: 'Senior Product Designer',
    location: 'Remote, US',
    lifecycleStatus: 'offer',
    currentStage: 'HR Interview',
    lastActivityAt: '2026-03-13T20:45:00Z',
    nextAction: 'Review offer details and prepare negotiation notes',
    salaryRange: '$155k - $185k',
    source: 'Referral',
    contact: 'Andre Patel, Recruiter',
    descriptionOriginal:
      'Luma Health builds patient communication tools for clinics. This designer will lead complex workflow design across scheduling, reminders, patient intake, and analytics surfaces.',
    descriptionSummary:
      'Workflow-heavy healthcare SaaS design role. Strong match for systems thinking, complex states, and cross-functional product leadership.',
    timeline: [
      {
        id: 'luma-1',
        type: 'referral',
        title: 'Referred by former teammate',
        occurredAt: '2026-06-18T12:00:00Z',
      },
      {
        id: 'luma-2',
        type: 'portfolio',
        title: 'Portfolio review',
        occurredAt: '2026-06-28T18:00:00Z',
      },
      {
        id: 'luma-3',
        type: 'offer',
        title: 'Verbal offer received',
        occurredAt: '2026-03-13T20:45:00Z',
      },
    ],
  },
  {
    id: 'atlas-design-systems',
    company: 'Atlas Cloud',
    jobTitle: 'Design Systems Designer',
    location: 'New York, NY',
    lifecycleStatus: 'active',
    currentStage: 'Take-home',
    lastActivityAt: '2026-07-08T14:20:00Z',
    nextAction: 'Submit component audit by Friday',
    salaryRange: '$130k - $160k',
    source: 'Company careers page',
    descriptionOriginal:
      'Atlas Cloud seeks a designer to evolve its multi-product design system. Responsibilities include component patterns, accessibility guidance, Figma library governance, documentation, and partnering with frontend platform teams.',
    descriptionSummary:
      'Design systems role with a balance of component craft, accessibility, documentation, and platform collaboration.',
    timeline: [
      {
        id: 'atlas-1',
        type: 'application',
        title: 'Applied on company site',
        occurredAt: '2026-06-30T11:35:00Z',
      },
      {
        id: 'atlas-2',
        type: 'assignment',
        title: 'Received component audit exercise',
        occurredAt: '2026-07-08T14:20:00Z',
        note: 'Prompt is intentionally open-ended. Keep scope tight.',
      },
    ],
  },
  {
    id: 'brightline-mobile',
    company: 'Brightline Finance',
    jobTitle: 'Mobile Product Designer',
    location: 'Chicago, IL / Hybrid',
    lifecycleStatus: 'rejected',
    currentStage: 'Recruiter Screen',
    lastActivityAt: '2026-03-13T19:05:00Z',
    nextAction: 'Save recruiter feedback for future targeting',
    salaryRange: '$125k - $150k',
    source: 'Wellfound',
    descriptionOriginal:
      'Brightline Finance is hiring a Mobile Product Designer to improve budgeting, transaction review, and financial planning experiences across iOS and Android.',
    descriptionSummary:
      'Consumer finance mobile role. Interesting product area, but process ended after recruiter screen.',
    timeline: [
      {
        id: 'brightline-1',
        type: 'application',
        title: 'Submitted application',
        occurredAt: '2026-06-25T08:30:00Z',
      },
      {
        id: 'brightline-2',
        type: 'call',
        title: 'Recruiter screen',
        occurredAt: '2026-07-01T21:00:00Z',
      },
      {
        id: 'brightline-3',
        type: 'decision',
        title: 'Rejected',
        occurredAt: '2026-03-13T19:05:00Z',
        note: 'They are prioritizing candidates with deeper fintech compliance experience.',
      },
    ],
  },
  {
    id: 'monarch-research',
    company: 'Monarch AI',
    jobTitle: 'Product Designer, Research Tools',
    location: 'Seattle, WA',
    lifecycleStatus: 'active',
    currentStage: 'Applied',
    lastActivityAt: '2026-07-04T10:00:00Z',
    nextAction: 'Follow up if no response by July 15',
    salaryRange: '$150k - $190k',
    source: 'Hiring manager post',
    descriptionOriginal:
      'Monarch AI builds tools for research teams to organize notes, synthesize interviews, and share findings. The designer will own end-to-end workflows for qualitative research operations.',
    descriptionSummary:
      'Research tooling role with strong overlap with product discovery, synthesis, and knowledge management.',
    timeline: [
      {
        id: 'monarch-1',
        type: 'saved',
        title: 'Saved role from hiring manager post',
        occurredAt: '2026-07-03T22:20:00Z',
      },
      {
        id: 'monarch-2',
        type: 'application',
        title: 'Applied with tailored cover note',
        occurredAt: '2026-07-04T10:00:00Z',
      },
    ],
  },
  {
    id: 'papertrail-inactive',
    company: 'Papertrail Studio',
    jobTitle: 'UX Designer',
    location: 'Austin, TX',
    lifecycleStatus: 'active',
    currentStage: 'Applied',
    lastActivityAt: '2026-03-20T15:10:00Z',
    nextAction: 'Decide whether to send a lightweight follow-up',
    salaryRange: '$95k - $115k',
    source: 'Design newsletter',
    descriptionOriginal:
      'Papertrail Studio works with early-stage startups on UX audits, prototypes, and brand-adjacent product design projects. The role is client-facing and requires frequent context switching.',
    descriptionSummary:
      'Agency-style UX role. Keep as a low-priority lead unless the team reopens a better aligned position.',
    timeline: [
      {
        id: 'papertrail-1',
        type: 'saved',
        title: 'Saved from newsletter',
        occurredAt: '2026-03-18T07:40:00Z',
      },
      {
        id: 'papertrail-2',
        type: 'note',
        title: 'Paused after reviewing expectations',
        occurredAt: '2026-03-20T15:10:00Z',
        note: 'Frequent client travel may not fit current search criteria.',
      },
    ],
  },
];
