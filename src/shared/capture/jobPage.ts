import type { JobDraft } from '../../types/job';
import type { CapturedPageContent, JobPageDetection } from '../messaging';

type JobPostingSchema = {
  title?: string;
  hiringOrganization?: { name?: string } | Array<{ name?: string }>;
  jobLocation?: unknown;
  description?: string;
};

const positivePatterns = [
  /job description/i,
  /responsibilities/i,
  /requirements/i,
  /qualifications/i,
  /what you will do/i,
  /apply now/i,
  /工作职责/,
  /岗位职责/,
  /任职要求/,
  /任职资格/,
  /招聘人数/,
  /发布时间/,
  /岗位要求/,
  /职位要求/,
  /职位描述/,
  /申请职位/,
  /招聘岗位/,
  /校园招聘/,
];

const negativePatterns = [
  /登录|注册|sign in|log in|register/i,
  /申请成功|application submitted|thank you for applying/i,
  /search results|搜索结果|job alerts|职位列表/i,
  /career home|招聘首页|公司招聘/i,
  /news|article|攻略|blog/i,
];

export function detectJobPage(doc: Document = document): JobPageDetection {
  const schema = findJobPostingSchema(doc);
  const text = getVisibleText(doc).slice(0, 20000);
  const title = extractJobTitle(doc, schema);
  const company = extractCompany(doc, schema);
  const location = extractLocation(doc, schema);
  const reasons: string[] = [];
  let score = 0;

  if (schema) {
    score += 45;
    reasons.push('页面包含 JobPosting 结构化数据');
  }

  const positiveMatches = positivePatterns.filter((pattern) => pattern.test(text)).length;
  if (positiveMatches > 0) {
    score += Math.min(30, positiveMatches * 8);
    reasons.push('页面包含岗位描述、职责、要求或申请按钮等关键词');
  }

  if (title) {
    score += 12;
    reasons.push('识别到疑似岗位名称');
  }

  if (company) {
    score += 8;
    reasons.push('识别到疑似公司名称');
  }

  if (text.length > 1500) {
    score += 10;
    reasons.push('页面正文较长，像单个岗位详情');
  }

  const negativeMatches = negativePatterns.filter((pattern) => pattern.test(`${doc.title}\n${text}`)).length;
  if (negativeMatches > 0) {
    score -= Math.min(40, negativeMatches * 18);
    reasons.push('页面也包含登录、列表页或文章类信号');
  }

  const confidence = Math.max(0, Math.min(100, score));

  return {
    isLikelyJobPage: confidence >= 45,
    confidence,
    reasons,
    preview: {
      company,
      jobTitle: title,
      location,
    },
  };
}

export function captureJobDraft(doc: Document = document): JobDraft {
  const schema = findJobPostingSchema(doc);
  const sourceUrl = window.location.href;
  const sourceName = getSourceNameFromUrl(sourceUrl);

  return {
    sourceType: 'web_capture',
    company: extractCompany(doc, schema) ?? '',
    jobTitle: extractJobTitle(doc, schema) ?? '',
    location: extractLocation(doc, schema) ?? '',
    salaryRange: '',
    sourceUrl,
    sourceName,
    resumeName: '',
    originalJd: extractDescription(doc, schema),
  };
}

export function capturePageContent(doc: Document = document): CapturedPageContent {
  return {
    title: doc.title,
    url: window.location.href,
    text: getVisibleText(doc).slice(0, 30000),
  };
}

function findJobPostingSchema(doc: Document): JobPostingSchema | undefined {
  const scripts = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));

  for (const script of scripts) {
    const rawText = script.textContent?.trim();
    if (!rawText) {
      continue;
    }

    try {
      const parsed = JSON.parse(rawText) as unknown;
      const posting = findJobPosting(parsed);
      if (posting) {
        return posting;
      }
    } catch {
      continue;
    }
  }

  return undefined;
}

function findJobPosting(value: unknown): JobPostingSchema | undefined {
  if (Array.isArray(value)) {
    return value.map(findJobPosting).find(Boolean);
  }

  if (!isRecord(value)) {
    return undefined;
  }

  const type = value['@type'];
  if (type === 'JobPosting' || (Array.isArray(type) && type.includes('JobPosting'))) {
    return value as JobPostingSchema;
  }

  const graph = value['@graph'];
  if (Array.isArray(graph)) {
    return graph.map(findJobPosting).find(Boolean);
  }

  return undefined;
}

function extractJobTitle(doc: Document, schema?: JobPostingSchema): string | undefined {
  return cleanText(
    schema?.title ??
      doc.querySelector('h1')?.textContent ??
      getMetaContent(doc, 'og:title') ??
      doc.title.split('|')[0]?.split('-')[0],
  );
}

function extractCompany(doc: Document, schema?: JobPostingSchema): string | undefined {
  const organization = Array.isArray(schema?.hiringOrganization)
    ? schema?.hiringOrganization[0]
    : schema?.hiringOrganization;

  const metaSiteName = getMetaContent(doc, 'og:site_name');
  const domainName = getSourceNameFromUrl(window.location.href).replace(/\s+Website$/, '');

  return cleanText(organization?.name ?? metaSiteName ?? domainName);
}

function extractLocation(_doc: Document, schema?: JobPostingSchema): string | undefined {
  const location = schema?.jobLocation;

  if (Array.isArray(location)) {
    return cleanText(location.map(getLocationText).filter(Boolean).join(' / '));
  }

  return cleanText(getLocationText(location));
}

function extractDescription(doc: Document, schema?: JobPostingSchema): string {
  const schemaDescription = cleanHtml(schema?.description);
  if (schemaDescription && schemaDescription.length > 100) {
    return schemaDescription;
  }

  const candidate =
    doc.querySelector('[class*="job-description" i], [id*="job-description" i], [class*="description" i], main, article') ??
    doc.body;

  return cleanText(candidate?.textContent ?? '') ?? '';
}

function getVisibleText(doc: Document): string {
  const clone = doc.body?.cloneNode(true) as HTMLElement | undefined;
  if (!clone) {
    return '';
  }

  clone.querySelectorAll('script, style, noscript, nav, footer, form, input, textarea, select, button').forEach((node) => {
    node.remove();
  });

  return cleanText(clone.textContent ?? '') ?? '';
}

function getMetaContent(doc: Document, property: string): string | undefined {
  return doc.querySelector(`meta[property="${property}"], meta[name="${property}"]`)?.getAttribute('content') ?? undefined;
}

function getLocationText(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value;
  }

  if (!isRecord(value)) {
    return undefined;
  }

  const address = value.address;
  if (typeof address === 'string') {
    return address;
  }

  if (isRecord(address)) {
    return [address.addressLocality, address.addressRegion, address.addressCountry].filter(Boolean).join(', ');
  }

  return undefined;
}

function cleanHtml(value?: string): string | undefined {
  if (!value) {
    return undefined;
  }

  const container = document.createElement('div');
  container.innerHTML = value;
  container.querySelectorAll('script, style, form, input, textarea, select').forEach((node) => node.remove());

  return cleanText(container.textContent ?? '');
}

function cleanText(value?: string): string | undefined {
  const text = value
    ?.replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  return text || undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getSourceNameFromUrl(value: string): string {
  const hostname = new URL(value).hostname.replace(/^www\./, '');

  if (/linkedin\.com$/i.test(hostname) || hostname === 'linkedin.com') {
    return 'LinkedIn';
  }

  const parts = hostname.split('.');
  const candidate = parts.length > 2 && parts[0] === 'careers' ? parts[1] : parts[0];

  return candidate ? `${candidate[0].toUpperCase()}${candidate.slice(1)} Website` : '公司官网';
}
