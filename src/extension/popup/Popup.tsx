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
  const [isAiCapturing, setIsAiCapturing] = useState(false);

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

      if (!tab?.id || !isSupportedPage(tab.url)) {
        await saveCaptureDraft(createFallbackWebDraft(tab?.url));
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

  async function captureCurrentPageWithAi() {
    setIsAiCapturing(true);
    setError('');

    try {
      const trimmedKey = apiKey.trim();
      if (!trimmedKey) {
        setError('请先保存 DeepSeek API Key。');
        return;
      }

      await saveDeepSeekApiKey(trimmedKey);
      setIsApiKeySaved(true);

      const tab = activeTab ?? (await getActiveTab());
      if (!tab?.id || !isSupportedPage(tab.url)) {
        setError('当前页面不支持网页识别，你仍可以手动新增岗位。');
        return;
      }

      const response = await chrome.runtime.sendMessage({ type: 'CAPTURE_WITH_DEEPSEEK', tabId: tab.id });
      if (!response.ok) {
        setError(response.error);
        return;
      }

      setError('DeepSeek 已在后台识别，完成后会打开确认表单。');
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : 'DeepSeek 识别失败，请稍后重试。');
    } finally {
      setIsAiCapturing(false);
    }
  }

  async function handleSaveApiKey() {
    await saveDeepSeekApiKey(apiKey);
    setIsApiKeySaved(Boolean(apiKey.trim()));
    setError(apiKey.trim() ? 'DeepSeek API Key 已保存到本地浏览器。' : 'DeepSeek API Key 已清除。');
  }

  async function openManualCreate() {
    await saveCaptureDraft({
      sourceType: 'manual',
      company: '',
      jobTitle: '',
      location: '',
      salaryRange: '',
      sourceUrl: '',
      sourceName: '',
      resumeName: '',
      originalJd: '',
    });
    await openDashboard();
  }

  return (
    <main className="w-full bg-white p-4 text-slate-900">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">求职岗位管理</p>
        <h1 className="mt-1 text-lg font-semibold">记录当前岗位</h1>
        {error ? <p className="mt-2 text-xs leading-5 text-slate-500">{error}</p> : null}
      </div>

      {detection?.isLikelyJobPage ? <Preview detection={detection} /> : null}

      <section className="mt-3 rounded-md border border-slate-200 bg-white p-3">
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
          <span className="text-xs text-slate-500">{isApiKeySaved ? '已保存' : '未保存'}</span>
          <button
            className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            type="button"
            onClick={handleSaveApiKey}
          >
            保存 Key
          </button>
        </div>
      </section>

      <div className="mt-4 grid gap-2">
        <button
          className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          disabled={isAiCapturing}
          type="button"
          onClick={captureCurrentPageWithAi}
        >
          {isAiCapturing ? 'DeepSeek 识别中...' : '用 DeepSeek 识别并记录'}
        </button>
        <button
          className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          disabled={isCapturing}
          type="button"
          onClick={captureCurrentPage}
        >
          记录当前页面
        </button>
        {!detection?.isLikelyJobPage ? (
          <button
            className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            type="button"
            onClick={openManualCreate}
          >
            手动新增岗位
          </button>
        ) : null}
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

function Preview({ detection }: { detection: JobPageDetection }) {
  const rows = [
    ['公司', detection.preview?.company],
    ['岗位', detection.preview?.jobTitle],
    ['地点', detection.preview?.location],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  if (!rows.length) {
    return null;
  }

  return (
    <dl className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs">
      {rows.map(([label, value]) => (
        <div className="flex gap-2" key={label}>
          <dt className="shrink-0 text-slate-400">{label}</dt>
          <dd className="truncate font-medium text-slate-800">{value}</dd>
        </div>
      ))}
    </dl>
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
