import type { ExtensionMessage, ExtensionResponse } from '../shared/messaging';
import { loadDeepSeekApiKey } from '../utils/apiKeyStorage';
import { identifyJobWithDeepSeek } from '../utils/deepseek';
import { saveCaptureDraft } from '../utils/jobStorage';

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

  if (message.type === 'CAPTURE_WITH_DEEPSEEK') {
    void captureWithDeepSeek(message.tabId)
      .then(() => sendResponse({ ok: true }))
      .catch((error: unknown) => {
        sendResponse({ ok: false, error: error instanceof Error ? error.message : 'DeepSeek 识别失败' });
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

async function captureWithDeepSeek(tabId: number): Promise<void> {
  const apiKey = await loadDeepSeekApiKey();

  if (!apiKey) {
    throw new Error('请先在插件弹窗保存 DeepSeek API Key。');
  }

  const pageContentResponse = await sendTabMessage(tabId, { type: 'CAPTURE_PAGE_CONTENT' });
  if (!pageContentResponse.ok || !('pageContent' in pageContentResponse)) {
    throw new Error(pageContentResponse.ok ? '当前页面内容提取失败。' : pageContentResponse.error);
  }

  const draft = await identifyJobWithDeepSeek(pageContentResponse.pageContent, apiKey);
  await saveCaptureDraft(draft);
  await openDashboard();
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
