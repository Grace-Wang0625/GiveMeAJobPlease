import type { ApplicationProcessEvent } from '../types/job';
import type { AnalyticsStage } from './types';

export function mapProcessEventToAnalyticsStage(event: ApplicationProcessEvent): AnalyticsStage | null {
  const text = normalizeEventText(event);

  if (event.type === 'application_submitted') {
    return 'application';
  }

  if (event.type === 'assessment' || event.type === 'assignment') {
    return 'assessment';
  }

  if (event.type === 'offer') {
    return 'offer';
  }

  if (event.type === 'rejected') {
    return 'rejected';
  }

  if (event.type === 'withdrawn') {
    return 'withdrawn';
  }

  if (event.type === 'hr_interview') {
    return 'hr_interview';
  }

  if (event.type === 'phone_screen' || event.type === 'interview' || event.isInterviewLike) {
    return mapInterviewTextToStage(text);
  }

  if (event.type === 'custom') {
    if (/offer|录用|收到\s*offer/.test(text)) {
      return 'offer';
    }

    if (/reject|rejected|拒绝|未通过|不通过|淘汰/.test(text)) {
      return 'rejected';
    }

    if (/withdraw|放弃|撤回/.test(text)) {
      return 'withdrawn';
    }

    if (/assessment|oa|笔试|测评|测试|作业|assignment|take-?home/.test(text)) {
      return 'assessment';
    }

    if (/投递|已申请|申请|applied|application|submitted/.test(text)) {
      return 'application';
    }

    if (/interview|面试|面|终面|hr|hiring manager|technical/.test(text)) {
      return mapInterviewTextToStage(text);
    }
  }

  return null;
}

function mapInterviewTextToStage(text: string): AnalyticsStage {
  if (/(hr|人力|hr\s*面|hrbp|薪资|谈薪|recruiter)/.test(text)) {
    return 'hr_interview';
  }

  if (/(final|终面|最终面|末轮|last round|leadership|bar raiser)/.test(text)) {
    return 'final_interview';
  }

  if (/(三面|第\s*3\s*轮|第三轮|third|3rd|round\s*3|四面|五面|第\s*[4-9]\s*轮|[4-9](st|nd|rd|th)?\s*round)/.test(text)) {
    return 'interview_round_3_plus';
  }

  if (/(二面|第\s*2\s*轮|第二轮|second|2nd|round\s*2)/.test(text)) {
    return 'interview_round_2';
  }

  if (/(一面|第\s*1\s*轮|第一轮|first|1st|round\s*1|初面|首轮)/.test(text)) {
    return 'interview_round_1';
  }

  return 'other_interview';
}

function normalizeEventText(event: ApplicationProcessEvent): string {
  return [event.type, event.title, event.roundLabel, event.note]
    .filter(Boolean)
    .join(' ')
    .trim()
    .toLowerCase();
}
