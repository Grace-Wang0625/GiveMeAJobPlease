import type { ExtensionMessage, ExtensionResponse } from '../shared/messaging';
import { loadDeepSeekApiKey } from '../utils/apiKeyStorage';
import { parseJobPageWithDeepSeek, parseRecruitmentEmailWithDeepSeek } from '../utils/deepseekParser';
import {
  loadJobs,
  saveCaptureDraft,
  saveEmailParseDebugRecord,
  savePendingRecruitmentImport,
} from '../utils/jobStorage';
import { matchParsedEmailToJobs } from '../utils/recruitmentMatcher';
import { createRecruitmentEventDrafts } from '../utils/recruitmentEmail';

declare const chrome: {
  action: {
    setBadgeBackgroundColor: (details: { color: string }) => Promise<void>;
    setBadgeText: (details: { tabId?: number; text: string }) => Promise<void>;
  };
  runtime: {
    getURL: (path: string) => string;
    onMessage: {
      addListener: (
        callback: (
          message: ExtensionMessage,
          sender: { tab?: { id?: number } },
          sendResponse: (response: ExtensionResponse) => void,
        ) => boolean | void,
      ) => void;
    };
  };
  tabs: {
    create: (properties: { url: string; active?: boolean }) => Promise<unknown>;
    query: (queryInfo: { url?: string }) => Promise<Array<{ id?: number; windowId?: number }>>;
    sendMessage: (tabId: number, message: ExtensionMessage) => Promise<ExtensionResponse>;
    update: (tabId: number, updateProperties: { active: boolean }) => Promise<unknown>;
    windows: never;
  };
  scripting: {
    executeScript: (injection: { target: { tabId: number }; files: string[] }) => Promise<unknown>;
  };
  windows: {
    update: (windowId: number, updateInfo: { focused: boolean }) => Promise<unknown>;
  };
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'DETECTION_UPDATED') {
    const tabId = sender.tab?.id;
    void chrome.action.setBadgeBackgroundColor({ color: '#0f172a' });
    void chrome.action.setBadgeText({ tabId, text: message.detection.isLikelyJobPage ? 'JD' : '' });
    sendResponse({ ok: true });
    return;
  }

  if (message.type === 'OPEN_DASHBOARD') {
    void openDashboard().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message.type === 'PARSE_CURRENT_EMAIL') {
    void parseCurrentEmail(message.tabId)
      .then(() => sendResponse({ ok: true }))
      .catch((error: unknown) => {
        sendResponse({ ok: false, error: error instanceof Error ? error.message : '邮件识别失败' });
      });
    return true;
  }

  if (message.type === 'PARSE_CURRENT_JOB') {
    void parseCurrentJob(message.tabId)
      .then(() => sendResponse({ ok: true }))
      .catch((error: unknown) => {
        sendResponse({ ok: false, error: error instanceof Error ? error.message : '岗位识别失败' });
      });
    return true;
  }
});

async function openDashboard(): Promise<void> {
  const dashboardUrl = chrome.runtime.getURL('index.html');
  const existingTabs = await chrome.tabs.query({ url: dashboardUrl });
  const existingTab = existingTabs[0];

  if (existingTab?.id) {
    await chrome.tabs.update(existingTab.id, { active: true });
    if (existingTab.windowId !== undefined) {
      await chrome.windows.update(existingTab.windowId, { focused: true });
    }
    return;
  }

  await chrome.tabs.create({ url: dashboardUrl, active: true });
}

async function parseCurrentEmail(tabId: number): Promise<void> {
  const emailResponse = await sendTabMessage(tabId, { type: 'EXTRACT_CURRENT_EMAIL' });
  if (!emailResponse.ok || !('emailPage' in emailResponse)) {
    throw new Error(emailResponse.ok ? '当前邮件内容提取失败。' : emailResponse.error);
  }

  if (!emailResponse.emailPage.bodyText.trim()) {
    throw new Error('没有提取到当前邮件正文，请确认已经打开单封邮件。');
  }

  const apiKey = await requireDeepSeekApiKey();
  const jobs = await loadJobs();
  const debugId = `email-debug-${Date.now()}`;

  await saveEmailParseDebugRecord({
    id: debugId,
    createdAt: new Date().toISOString(),
    status: 'started',
    provider: emailResponse.emailPage.provider,
    subjectCaptured: Boolean(emailResponse.emailPage.subject),
    sentAtCaptured: Boolean(emailResponse.emailPage.sentAt),
    bodyTextLength: emailResponse.emailPage.bodyText.length,
    linksCount: emailResponse.emailPage.links.length,
    message: '已提取邮件正文，准备发送给 DeepSeek。',
  });

  let parsed: Awaited<ReturnType<typeof parseRecruitmentEmailWithDeepSeek>>;
  try {
    parsed = await parseRecruitmentEmailWithDeepSeek(emailResponse.emailPage, apiKey);
  } catch (error) {
    await saveEmailParseDebugRecord({
      id: debugId,
      createdAt: new Date().toISOString(),
      status: 'failed',
      provider: emailResponse.emailPage.provider,
      subjectCaptured: Boolean(emailResponse.emailPage.subject),
      sentAtCaptured: Boolean(emailResponse.emailPage.sentAt),
      bodyTextLength: emailResponse.emailPage.bodyText.length,
      linksCount: emailResponse.emailPage.links.length,
      deepSeekSucceeded: false,
      schemaErrors: [error instanceof Error ? error.message : 'DeepSeek 解析失败'],
      message: 'DeepSeek 解析失败。',
    });
    throw error;
  }
  const matchCandidates = matchParsedEmailToJobs(parsed, jobs);
  const matchedJobId = matchCandidates[0]?.confidence === 'high' ? matchCandidates[0].jobId : undefined;

  await saveEmailParseDebugRecord({
    id: debugId,
    createdAt: new Date().toISOString(),
    status: parsed.events.length > 0 ? 'parsed' : 'failed',
    provider: emailResponse.emailPage.provider,
    subjectCaptured: Boolean(emailResponse.emailPage.subject),
    sentAtCaptured: Boolean(emailResponse.emailPage.sentAt),
    bodyTextLength: emailResponse.emailPage.bodyText.length,
    linksCount: emailResponse.emailPage.links.length,
    deepSeekSucceeded: true,
    eventCount: parsed.events.length,
    companyMissing: !parsed.company,
    jobTitleMissing: !parsed.jobTitle,
    candidateCount: matchCandidates.length,
    parsed,
    message:
      parsed.events.length > 0
        ? `DeepSeek 返回了 ${parsed.events.length} 个流程事件。`
        : 'DeepSeek 返回了结果，但 events 为空，所以没有进入确认流程。',
  });

  if (parsed.events.length === 0) {
    throw new Error('没有识别到招聘流程信息。请确认这封邮件是否包含笔试、面试、Offer 或拒信等进展。');
  }

  const eventDrafts = createRecruitmentEventDrafts(parsed);

  await savePendingRecruitmentImport({
    id: `email-import-${Date.now()}`,
    emailPage: {
      provider: emailResponse.emailPage.provider,
      pageUrl: emailResponse.emailPage.pageUrl,
      subject: emailResponse.emailPage.subject,
      senderName: emailResponse.emailPage.senderName,
      senderEmail: emailResponse.emailPage.senderEmail,
      sentAt: emailResponse.emailPage.sentAt,
      bodyTextLength: emailResponse.emailPage.bodyText.length,
      linksCount: emailResponse.emailPage.links.length,
    },
    parsed,
    eventDrafts,
    matchCandidates,
    matchedJobId,
    createdAt: new Date().toISOString(),
  });
}

async function parseCurrentJob(tabId: number): Promise<void> {
  const pageContentResponse = await sendTabMessage(tabId, { type: 'CAPTURE_PAGE_CONTENT' });
  if (!pageContentResponse.ok || !('pageContent' in pageContentResponse)) {
    throw new Error(pageContentResponse.ok ? '当前页面内容提取失败。' : pageContentResponse.error);
  }

  if (!pageContentResponse.pageContent.text.trim()) {
    throw new Error('没有提取到当前页面正文，请确认已经打开岗位详情页。');
  }

  const apiKey = await requireDeepSeekApiKey();
  const draft = await parseJobPageWithDeepSeek(pageContentResponse.pageContent, apiKey);
  await saveCaptureDraft(draft);
}

async function requireDeepSeekApiKey(): Promise<string> {
  const apiKey = await loadDeepSeekApiKey();

  if (!apiKey.trim()) {
    throw new Error('请先在插件弹窗里保存 DeepSeek API Key。');
  }

  return apiKey.trim();
}

async function sendTabMessage(tabId: number, message: ExtensionMessage): Promise<ExtensionResponse> {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['assets/content.js'],
    });

    return chrome.tabs.sendMessage(tabId, message);
  }
}
