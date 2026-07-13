import { useEffect, useState } from 'react';
import type { JobDraft } from '../../types/job';
import { loadDeepSeekApiKey, saveDeepSeekApiKey } from '../../utils/apiKeyStorage';
import { saveCaptureDraft } from '../../utils/jobStorage';
import type { ExtensionMessage, ExtensionResponse, JobPageDetection } from '../../shared/messaging';

type TabInfo = {
  id?: number;
  url?: string;
};

declare const chrome: {
  runtime: {
    sendMessage: (message: ExtensionMessage) => Promise<ExtensionResponse>;
    lastError?: { message?: string };
  };
  tabs: {
    query: (queryInfo: { active: boolean; currentWindow: boolean }) => Promise<TabInfo[]>;
    sendMessage: (tabId: number, message: ExtensionMessage) => Promise<ExtensionResponse>;
  };
  scripting: {
    executeScript: (injection: { target: { tabId: number }; files: string[] }) => Promise<unknown>;
  };
};

export function Popup() {
  const [activeTab, setActiveTab] = useState<TabInfo | null>(null);
  const [detection, setDetection] = useState<JobPageDetection | null>(null);
  const [error, setError] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [isApiKeySaved, setIsApiKeySaved] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isJobParsing, setIsJobParsing] = useState(false);
  const [isEmailParsing, setIsEmailParsing] = useState(false);

  useEffect(() => {
    void detectCurrentTab();
    void loadDeepSeekApiKey().then((storedKey) => {
      setApiKey(storedKey);
      setIsApiKeySaved(Boolean(storedKey));
    });
  }, []);

  async function detectCurrentTab() {
    setError('');

    const tab = await getActiveTab();
    setActiveTab(tab);

    if (!tab?.id || !isSupportedPage(tab.url)) {
      setDetection(null);
      setError('当前页面不支持网页识别，你仍可以手动新增岗位。');
      return;
    }

    const response = await sendTabMessage(tab.id, { type: 'DETECT_JOB_PAGE' });
    if (!response.ok || !('detection' in response)) {
      setDetection(null);
      setError(response.ok ? '当前页面不支持网页识别，你仍可以手动新增岗位。' : response.error);
      return;
    }

    setDetection(response.detection);
  }

  async function captureCurrentPage() {
    setIsCapturing(true);
    setError('');

    try {
      const tab = activeTab ?? (await getActiveTab());

      if (!tab?.id || !isSupportedPage(tab.url) || !detection?.isLikelyJobPage) {
        await saveCaptureDraft(createManualDraft());
        await openDashboard();
        return;
      }

      const response = await sendTabMessage(tab.id, { type: 'CAPTURE_CURRENT_JOB' });

      if (!response.ok || !('draft' in response)) {
        await saveCaptureDraft(createFallbackWebDraft(tab.url));
        await openDashboard();
        return;
      }

      await saveCaptureDraft(response.draft);
      await openDashboard();
    } finally {
      setIsCapturing(false);
    }
  }

  async function parseCurrentEmail() {
    setIsEmailParsing(true);
    setError('正在识别邮件，通常需要 10-30 秒，请先不要关闭弹窗。');

    try {
      const tab = activeTab ?? (await getActiveTab());
      if (!tab?.id || !isSupportedPage(tab.url)) {
        setError('当前页面不支持邮件识别，请打开一封邮件后再试。');
        return;
      }

      const response = await chrome.runtime.sendMessage({ type: 'PARSE_CURRENT_EMAIL', tabId: tab.id });
      if (!response.ok) {
        setError(response.error);
        return;
      }

      setError('已识别当前邮件，请在岗位管理里确认后再加入流程。');
      await openDashboard();
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : '邮件识别失败，请稍后重试。');
    } finally {
      setIsEmailParsing(false);
    }
  }

  async function parseCurrentJob() {
    setIsJobParsing(true);
    setError('正在识别岗位，通常需要 10-30 秒，请先不要关闭弹窗。');

    try {
      const tab = activeTab ?? (await getActiveTab());
      if (!tab?.id || !isSupportedPage(tab.url)) {
        setError('当前页面不支持岗位识别，请打开招聘详情页后再试。');
        return;
      }

      const response = await chrome.runtime.sendMessage({ type: 'PARSE_CURRENT_JOB', tabId: tab.id });
      if (!response.ok) {
        setError(response.error);
        return;
      }

      setError('已识别当前岗位，请在岗位管理里确认后保存。');
      await openDashboard();
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : '岗位识别失败，请稍后重试。');
    } finally {
      setIsJobParsing(false);
    }
  }

  async function handleSaveApiKey() {
    await saveDeepSeekApiKey(apiKey);
    const hasKey = Boolean(apiKey.trim());
    setIsApiKeySaved(hasKey);
    setError(hasKey ? 'DeepSeek API Key 已保存到本地浏览器，可随时覆盖更新。' : 'DeepSeek API Key 已清除。');
  }

  return (
    <main className="w-full bg-white p-4 text-slate-900">
      <section className="rounded-md border border-slate-200 bg-white p-3">
        <label className="block">
          <span className="text-xs font-semibold text-slate-600">DeepSeek API Key（只保存在本地）</span>
          <input
            className="mt-2 w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
            placeholder="sk-..."
            type="password"
            value={apiKey}
            onChange={(event) => {
              setApiKey(event.target.value);
              setIsApiKeySaved(false);
            }}
          />
        </label>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500">{isApiKeySaved ? '已保存' : apiKey.trim() ? '未保存修改' : '未保存'}</span>
          <button
            className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            type="button"
            onClick={handleSaveApiKey}
          >
            {isApiKeySaved ? '更新 Key' : '保存 Key'}
          </button>
        </div>
      </section>

      {error ? <p className="mt-3 text-xs leading-5 text-slate-500">{error}</p> : null}

      <div className="mt-4 grid gap-2">
        <button
          className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          disabled={isJobParsing || isEmailParsing}
          type="button"
          onClick={parseCurrentJob}
        >
          {isJobParsing ? '岗位识别中...' : '识别岗位'}
        </button>
        <button
          className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          disabled={isEmailParsing || isJobParsing}
          type="button"
          onClick={parseCurrentEmail}
        >
          {isEmailParsing ? '邮件识别中...' : '识别当前邮件'}
        </button>
        <button
          className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          disabled={isCapturing}
          type="button"
          onClick={captureCurrentPage}
        >
          本地新增岗位
        </button>
        <button
          className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          type="button"
          onClick={openDashboard}
        >
          打开岗位管理
        </button>
      </div>

    </main>
  );
}

async function getActiveTab(): Promise<TabInfo | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] ?? null;
}

async function sendTabMessage(tabId: number, message: ExtensionMessage): Promise<ExtensionResponse> {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['assets/content.js'],
      });

      return await chrome.tabs.sendMessage(tabId, message);
    } catch {
      return { ok: false, error: '当前页面不支持网页识别，你仍可以手动新增岗位。' };
    }
  }
}

async function openDashboard() {
  await chrome.runtime.sendMessage({ type: 'OPEN_DASHBOARD' });
}

function isSupportedPage(url?: string): boolean {
  return Boolean(url && /^https?:\/\//i.test(url));
}

function createFallbackWebDraft(url?: string): JobDraft {
  return {
    sourceType: 'web_capture',
    company: '',
    jobTitle: '',
    location: '',
    salaryRange: '',
    sourceUrl: url && isSupportedPage(url) ? url : '',
    sourceName: '',
    resumeName: '',
    originalJd: '',
  };
}

function createManualDraft(): JobDraft {
  return {
    sourceType: 'manual',
    company: '',
    jobTitle: '',
    location: '',
    salaryRange: '',
    sourceUrl: '',
    sourceName: '',
    resumeName: '',
    originalJd: '',
  };
}
