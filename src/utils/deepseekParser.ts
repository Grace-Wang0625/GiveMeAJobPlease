import type { JobDraft } from '../types/job';
import type { CapturedPageContent } from '../shared/messaging';
import type { ExtractedEmailPage, ParsedRecruitmentEmail, ParsedRecruitmentEvent } from '../types/recruitmentEmail';
import { RECRUITMENT_EMAIL_SYSTEM_PROMPT } from './recruitmentEmailPrompt';

const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';

export async function parseJobPageWithDeepSeek(pageContent: CapturedPageContent, apiKey: string): Promise<JobDraft> {
  const parsed = await requestDeepSeekJson(apiKey, [
    {
      role: 'system',
      content:
        '从招聘详情页提取岗位草稿，只返回JSON：company,jobTitle,location,salaryRange,sourceUrl,sourceName,originalJd。不确定留空。',
    },
    {
      role: 'user',
      content: JSON.stringify({
        url: pageContent.url,
        title: pageContent.title,
        text: pageContent.text.slice(0, 18000),
      }),
    },
  ]);

  return {
    sourceType: 'web_capture',
    company: stringValue(parsed.company),
    jobTitle: stringValue(parsed.jobTitle),
    location: stringValue(parsed.location),
    salaryRange: stringValue(parsed.salaryRange),
    sourceUrl: stringValue(parsed.sourceUrl) || pageContent.url,
    sourceName: stringValue(parsed.sourceName),
    resumeName: '',
    originalJd: stringValue(parsed.originalJd) || pageContent.text,
  };
}

export async function parseRecruitmentEmailWithDeepSeek(
  emailPage: ExtractedEmailPage,
  apiKey: string,
): Promise<ParsedRecruitmentEmail> {
  const currentDate = new Date();
  const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
  const input = {
    emailSubject: emailPage.subject,
    senderName: emailPage.senderName,
    senderEmail: emailPage.senderEmail,
    emailSentAt: emailPage.sentAt,
    emailBody: emailPage.bodyText,
    links: emailPage.links,
    provider: emailPage.provider,
    pageUrl: emailPage.pageUrl,
    currentDateTime: currentDate.toISOString(),
    userTimezone,
    currentYear: currentDate.getFullYear(),
  };

  const parsed = await requestDeepSeekJson(
    apiKey,
    [
      { role: 'system', content: RECRUITMENT_EMAIL_SYSTEM_PROMPT },
      { role: 'user', content: JSON.stringify(input) },
    ],
    true,
  );

  return normalizeParsedRecruitmentEmail(parsed);
}

function normalizeParsedRecruitmentEmail(value: unknown): ParsedRecruitmentEmail {
  const record = isRecord(value) ? value : {};
  const events = Array.isArray(record.events) ? record.events.map(normalizeParsedRecruitmentEvent) : [];
  const warnings = stringArray(record.warnings);
  const matchHints = normalizeMatchHints(record.matchHints);
  const company = normalizeDisplayCompany(record.company, matchHints.senderDomain, warnings);

  return {
    isRecruitmentEmail: Boolean(record.isRecruitmentEmail),
    company,
    normalizedCompany: nullableString(record.normalizedCompany),
    jobTitle: nullableString(record.jobTitle),
    normalizedJobTitle: nullableString(record.normalizedJobTitle),
    location: nullableString(record.location),
    normalizedLocation: nullableString(record.normalizedLocation),
    externalJobId: nullableString(record.externalJobId),
    matchHints,
    events,
    overallConfidence: clampConfidence(record.overallConfidence),
    warnings,
  };
}

function normalizeParsedRecruitmentEvent(value: unknown): ParsedRecruitmentEvent {
  const record = isRecord(value) ? value : {};
  const eventType = normalizeEventType(record.eventType);
  const warnings = stringArray(record.warnings);
  const actionUrl = normalizeUrl(record.actionUrl);
  const meetingUrl = normalizeUrl(record.meetingUrl);
  const occurredAt = normalizeIso(record.occurredAt);
  const scheduledAt = normalizeIso(record.scheduledAt);
  const completedAt = normalizeIso(record.completedAt);
  const deadlineAt = normalizeIso(record.deadlineAt);

  if (record.actionUrl && !actionUrl) {
    warnings.push('actionUrl 不是有效的 http/https 链接，已清空。');
  }

  if (record.meetingUrl && !meetingUrl) {
    warnings.push('meetingUrl 不是有效的 http/https 链接，已清空。');
  }

  if (record.occurredAt && !occurredAt) {
    warnings.push('occurredAt 不是有效 ISO 时间，已清空。');
  }

  if (record.scheduledAt && !scheduledAt) {
    warnings.push('scheduledAt 不是有效 ISO 时间，已清空。');
  }

  if (record.deadlineAt && !deadlineAt) {
    warnings.push('deadlineAt 不是有效 ISO 时间，已清空。');
  }

  return {
    eventType,
    title: nullableString(record.title) ?? defaultEventTitle(eventType),
    roundLabel: nullableString(record.roundLabel),
    occurredAt,
    scheduledAt,
    completedAt,
    deadlineAt,
    rawTimeText: nullableString(record.rawTimeText),
    timezone: nullableString(record.timezone),
    timeIsAmbiguous: Boolean(record.timeIsAmbiguous),
    assessment: normalizeAssessment(record.assessment),
    interview: normalizeInterview(record.interview),
    actionUrl,
    meetingUrl,
    summary: nullableString(record.summary),
    confidence: clampConfidence(record.confidence),
    warnings,
  };
}

function normalizeMatchHints(value: unknown): ParsedRecruitmentEmail['matchHints'] {
  const record = isRecord(value) ? value : {};

  return {
    company: nullableString(record.company),
    jobTitle: nullableString(record.jobTitle),
    externalJobId: nullableString(record.externalJobId),
    senderDomain: normalizeDomain(nullableString(record.senderDomain)),
    mentionedDomains: stringArray(record.mentionedDomains).map(normalizeDomain).filter((domain): domain is string => Boolean(domain)),
  };
}

function normalizeAssessment(value: unknown): ParsedRecruitmentEvent['assessment'] {
  if (!isRecord(value)) {
    return null;
  }

  return {
    name: nullableString(value.name),
    content: nullableString(value.content),
    platform: nullableString(value.platform),
    candidateId: nullableString(value.candidateId),
    accessCode: nullableString(value.accessCode),
  };
}

function normalizeInterview(value: unknown): ParsedRecruitmentEvent['interview'] {
  if (!isRecord(value)) {
    return null;
  }

  const format = value.format === 'online' || value.format === 'offline' || value.format === 'unknown' ? value.format : 'unknown';

  return {
    format,
    content: nullableString(value.content),
    platform: nullableString(value.platform),
    address: nullableString(value.address),
    meetingId: nullableString(value.meetingId),
    meetingPassword: nullableString(value.meetingPassword),
  };
}

async function requestDeepSeekJson(
  apiKey: string,
  messages: Array<{ role: 'system' | 'user'; content: string }>,
  allowRepair = false,
): Promise<Record<string, unknown>> {
  const content = await requestDeepSeekContent(apiKey, messages);

  try {
    return JSON.parse(content) as Record<string, unknown>;
  } catch {
    if (!allowRepair) {
      throw new Error('DeepSeek 返回了非法 JSON。');
    }

    const repaired = await requestDeepSeekContent(apiKey, [
      {
        role: 'system',
        content: '你只负责把用户提供的内容修复为合法 JSON。只能输出 JSON，不要解释。',
      },
      {
        role: 'user',
        content,
      },
    ]);

    try {
      return JSON.parse(repaired) as Record<string, unknown>;
    } catch {
      throw new Error('DeepSeek 返回了非法 JSON，自动修复失败。');
    }
  }
}

async function requestDeepSeekContent(apiKey: string, messages: Array<{ role: 'system' | 'user'; content: string }>): Promise<string> {
  const response = await fetch(DEEPSEEK_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages,
    }),
  });

  if (!response.ok) {
    throw new Error(`DeepSeek 请求失败（${response.status}）`);
  }

  const result = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = result.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error('DeepSeek 没有返回内容。');
  }

  return content;
}

function normalizeEventType(value: unknown): ParsedRecruitmentEvent['eventType'] {
  if (
    value === 'assessment' ||
    value === 'interview' ||
    value === 'hr_interview' ||
    value === 'offer' ||
    value === 'rejected' ||
    value === 'other'
  ) {
    return value;
  }

  return 'other';
}

function defaultEventTitle(eventType: ParsedRecruitmentEvent['eventType']): string {
  const labels: Record<ParsedRecruitmentEvent['eventType'], string> = {
    assessment: '笔试 / OA',
    interview: '面试',
    hr_interview: 'HR 面',
    offer: 'Offer',
    rejected: 'Rejected',
    other: '其他',
  };

  return labels[eventType];
}

function normalizeIso(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) {
    return null;
  }

  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

function normalizeUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) {
    return null;
  }

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function normalizeDomain(value: string | null): string | null {
  if (!value) {
    return null;
  }

  try {
    const withProtocol = value.includes('://') ? value : `https://${value}`;
    return new URL(withProtocol).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return value.replace(/^www\./, '').toLowerCase();
  }
}

function normalizeDisplayCompany(value: unknown, senderDomain: string | null, warnings: string[]): string | null {
  const company = nullableString(value);

  if (!company) {
    return null;
  }

  const normalizedCompany = normalizeDomain(company);
  if (normalizedCompany && (company.includes('.') || normalizedCompany === senderDomain)) {
    warnings.push('company 看起来是域名，已清空展示公司，请用户确认。');
    return null;
  }

  return company;
}

function clampConfidence(value: unknown): number {
  const numberValue = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(numberValue)) {
    return 0;
  }

  return Math.max(0, Math.min(1, numberValue));
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())).map((item) => item.trim());
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
