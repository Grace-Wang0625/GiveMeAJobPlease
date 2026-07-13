import { captureJobDraft, capturePageContent, detectJobPage } from '../shared/capture/jobPage';
import { extractEmailPage } from '../shared/email/extractEmailPage';
import type { ExtensionMessage, ExtensionResponse } from '../shared/messaging';

declare const chrome: {
  runtime: {
    onMessage: {
      addListener: (
        callback: (
          message: ExtensionMessage,
          sender: unknown,
          sendResponse: (response: ExtensionResponse) => void,
        ) => boolean | void,
      ) => void;
    };
    sendMessage: (message: ExtensionMessage) => void;
  };
};

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'DETECT_JOB_PAGE') {
    sendResponse({ ok: true, detection: detectJobPage(document) });
    return;
  }

  if (message.type === 'CAPTURE_CURRENT_JOB') {
    sendResponse({ ok: true, draft: captureJobDraft(document) });
    return;
  }

  if (message.type === 'CAPTURE_PAGE_CONTENT') {
    sendResponse({ ok: true, pageContent: capturePageContent(document) });
    return;
  }

  if (message.type === 'EXTRACT_CURRENT_EMAIL') {
    sendResponse({ ok: true, emailPage: extractEmailPage(document) });
    return;
  }
});

try {
  chrome.runtime.sendMessage({ type: 'DETECTION_UPDATED', detection: detectJobPage(document) });
} catch {
  // Badge updates are a convenience only; capture still works through popup messages.
}
