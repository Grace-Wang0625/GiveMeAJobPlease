import type { CapturedPageContent } from '../shared/messaging';
import type { JobDraft } from '../types/job';
import { getSourceNameFromUrl } from './jobDraft';

type DeepSeekResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

type AiJobDraft = Partial<Pick<JobDraft, 'company' | 'jobTitle' | 'location' | 'sourceName' | 'originalJd'>>;

export async function identifyJobWithDeepSeek(pageContent: CapturedPageContent, apiKey: string): Promise<JobDraft> {
  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            '你是一个招聘岗位页面信息抽取器。只返回严格 JSON，不要 Markdown。字段包括 company, jobTitle, location, sourceName, originalJd。不要编造不存在的信息；如果地点只有城市，例如“青岛”，location 就返回“青岛”。originalJd 应保留岗位职责、任职资格、工作地点、招聘人数、发布时间等与岗位相关的正文，去掉导航、页脚、按钮和无关推荐。',
        },
        {
          role: 'user',
          content: JSON.stringify({
            url: pageContent.url,
            pageTitle: pageContent.title,
            pageText: pageContent.text,
          }),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`DeepSeek 识别失败：${response.status}`);
  }

  const data = (await response.json()) as DeepSeekResponse;
  const content = data.choices?.[0]?.message?.content;
  const parsed = parseAiDraft(content);

  return {
    sourceType: 'web_capture',
    company: parsed.company ?? '',
    jobTitle: parsed.jobTitle ?? '',
    location: parsed.location ?? '',
    salaryRange: '',
    sourceUrl: pageContent.url,
    sourceName: parsed.sourceName || getSourceNameFromUrl(pageContent.url),
    resumeName: '',
    originalJd: parsed.originalJd || pageContent.text,
  };
}

function parseAiDraft(content: string | undefined): AiJobDraft {
  if (!content) {
    return {};
  }

  const jsonText = content.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();

  try {
    const value = JSON.parse(jsonText) as unknown;

    if (!isRecord(value)) {
      return {};
    }

    return {
      company: getString(value.company),
      jobTitle: getString(value.jobTitle),
      location: getString(value.location),
      sourceName: getString(value.sourceName),
      originalJd: getString(value.originalJd),
    };
  } catch {
    return {};
  }
}

function getString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
