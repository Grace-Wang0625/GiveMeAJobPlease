import type { Job } from '../types/job';
import type { JobMatchCandidate, ParsedRecruitmentEmail } from '../types/recruitmentEmail';

const JOB_TITLE_ALIASES: Record<string, string> = {
  数据分析师: 'data analyst',
  数据分析: 'data analyst',
  商业分析师: 'business analyst',
  业务分析师: 'business analyst',
  数据科学家: 'data scientist',
  产品分析师: 'product analyst',
};

const COMPANY_ALIASES: Record<string, string[]> = {
  京东: ['jd', 'jd com', 'jingdong'],
  阿里巴巴: ['alibaba', 'alibaba group'],
  字节跳动: ['bytedance', 'byte dance'],
  抖音: ['bytedance', 'douyin'],
  腾讯: ['tencent'],
  美团: ['meituan'],
  拼多多: ['pdd', 'pinduoduo'],
  拼多多集团: ['pdd', 'pinduoduo'],
};

export function matchParsedEmailToJobs(parsedEmail: ParsedRecruitmentEmail, jobs: Job[]): JobMatchCandidate[] {
  return jobs
    .filter((job) => !job.deletedAt)
    .map((job) => scoreJobMatch(parsedEmail, job))
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

function scoreJobMatch(parsedEmail: ParsedRecruitmentEmail, job: Job): JobMatchCandidate {
  const reasons: string[] = [];
  let score = 0;
  const emailCompany = normalizeCompanyForMatching(parsedEmail.normalizedCompany ?? parsedEmail.company ?? parsedEmail.matchHints.company);
  const emailTitle = normalizeTitleForMatching(parsedEmail.normalizedJobTitle ?? parsedEmail.jobTitle ?? parsedEmail.matchHints.jobTitle);
  const jobCompany = normalizeCompanyForMatching(job.company);
  const jobTitle = normalizeTitleForMatching(job.jobTitle);
  const senderDomain = parsedEmail.matchHints.senderDomain;
  const mentionedDomains = parsedEmail.matchHints.mentionedDomains;
  const jobDomain = getHostname(job.sourceUrl);

  if (emailCompany && jobCompany && emailCompany === jobCompany) {
    score += 45;
    reasons.push('公司名称一致');
  } else if (emailCompany && jobCompany && hasMeaningfulOverlap(emailCompany, jobCompany)) {
    score += 30;
    reasons.push('公司名称相近');
  }

  if (emailTitle && jobTitle && emailTitle === jobTitle) {
    score += 35;
    reasons.push('岗位名称一致');
  } else if (emailTitle && jobTitle && hasMeaningfulOverlap(emailTitle, jobTitle)) {
    score += 22;
    reasons.push('岗位关键词相近');
  }

  if (jobDomain && senderDomain && sameDomain(senderDomain, jobDomain)) {
    score += 12;
    reasons.push('发件域名与岗位来源一致');
  }

  if (senderDomain && companyMatchesDomain(job.company, senderDomain)) {
    score += 12;
    reasons.push(`发件人域名与${job.company}匹配`);
  }

  if (jobDomain && mentionedDomains.some((domain) => sameDomain(domain, jobDomain))) {
    score += 10;
    reasons.push('邮件提及域名与岗位来源一致');
  }

  if (emailCompany && jobCompany && !hasMeaningfulOverlap(emailCompany, jobCompany)) {
    score -= 35;
    reasons.push('公司名称不一致');
  }

  if (emailTitle && jobTitle && !hasMeaningfulOverlap(emailTitle, jobTitle)) {
    score -= 15;
    reasons.push('岗位名称不一致');
  }

  const boundedScore = Math.max(0, Math.min(100, score));

  return {
    jobId: job.id,
    score: boundedScore,
    confidence: boundedScore >= 70 ? 'high' : boundedScore >= 45 ? 'medium' : 'low',
    reasons,
  };
}

export function normalizeTitleForMatching(value: string | null | undefined): string {
  const normalized = normalizeBasicText(value);
  return JOB_TITLE_ALIASES[normalized] ?? normalized;
}

export function normalizeCompanyForMatching(value: string | null | undefined): string {
  const normalized = normalizeBasicText(value);
  return getPrimaryCompanyAlias(normalized) ?? normalized;
}

export function getCompanyHintFromDomain(domain: string | null | undefined): string | null {
  const normalizedDomain = normalizeBasicText(domain);

  if (!normalizedDomain) {
    return null;
  }

  for (const [displayName, aliases] of Object.entries(COMPANY_ALIASES)) {
    const normalizedAliases = aliases.map(normalizeBasicText);
    if (normalizedAliases.some((alias) => normalizedDomain === alias || normalizedDomain.includes(alias))) {
      return displayName;
    }
  }

  return null;
}

function normalizeBasicText(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ');
}

function getPrimaryCompanyAlias(normalized: string): string | null {
  for (const [displayName, aliases] of Object.entries(COMPANY_ALIASES)) {
    const normalizedDisplayName = normalizeBasicText(displayName);
    const normalizedAliases = aliases.map(normalizeBasicText);
    if (normalized === normalizedDisplayName || normalizedAliases.includes(normalized)) {
      return normalizedAliases[0] ?? normalizedDisplayName;
    }
  }

  return null;
}

function companyMatchesDomain(company: string, domain: string): boolean {
  const companyAlias = normalizeCompanyForMatching(company);
  const normalizedDomain = normalizeBasicText(domain);

  return Boolean(companyAlias && normalizedDomain && (normalizedDomain === companyAlias || normalizedDomain.includes(companyAlias)));
}

function hasMeaningfulOverlap(left: string, right: string): boolean {
  if (!left || !right) {
    return false;
  }

  if (left.includes(right) || right.includes(left)) {
    return true;
  }

  const leftTokens = left.match(/[\p{L}\p{N}]{2,}/gu) ?? [];
  const rightTokens = right.match(/[\p{L}\p{N}]{2,}/gu) ?? [];

  return leftTokens.some((token) => rightTokens.some((otherToken) => token.includes(otherToken) || otherToken.includes(token)));
}

function getHostname(value: string | undefined): string | null {
  if (!value) {
    return null;
  }

  try {
    return new URL(value).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

function sameDomain(left: string, right: string): boolean {
  const normalizedLeft = left.replace(/^www\./, '').toLowerCase();
  const normalizedRight = right.replace(/^www\./, '').toLowerCase();

  return normalizedLeft === normalizedRight || normalizedLeft.endsWith(`.${normalizedRight}`) || normalizedRight.endsWith(`.${normalizedLeft}`);
}
