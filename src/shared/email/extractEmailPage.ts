import type { EmailProvider, ExtractedEmailPage } from '../../types/recruitmentEmail';

const MAX_BODY_LENGTH = 24000;
const MAX_LINKS = 80;

export function extractEmailPage(documentRef: Document = document): ExtractedEmailPage {
  const provider = detectEmailProvider(documentRef.location.hostname);
  const root = getEmailRoot(documentRef, provider);
  const sender = getSender(root, provider);

  return {
    subject: getSubject(documentRef, root, provider),
    senderName: sender.name,
    senderEmail: sender.email,
    sentAt: getSentAt(root, provider),
    bodyText: normalizeBodyText(extractVisibleText(root)).slice(0, MAX_BODY_LENGTH),
    links: extractLinks(root),
    pageUrl: documentRef.location.href,
    provider,
  };
}

function detectEmailProvider(hostname: string): EmailProvider {
  const host = hostname.toLowerCase();

  if (host.includes('mail.google.com')) {
    return 'gmail';
  }

  if (host.includes('outlook.') || host.includes('office.com') || host.includes('live.com')) {
    return 'outlook';
  }

  if (host.includes('mail.qq.com')) {
    return 'qq';
  }

  if (host.includes('mail.163.com') || host.includes('mail.126.com')) {
    return '163';
  }

  return 'unknown';
}

function getEmailRoot(documentRef: Document, provider: EmailProvider): HTMLElement {
  const selectorsByProvider: Record<EmailProvider, string[]> = {
    gmail: ['div[role="main"] .adn.ads', 'div[role="main"] .ii.gt', 'div[role="main"]'],
    outlook: ['div[role="main"]', '[aria-label*="Reading Pane"]', '[data-app-section="MailReadCompose"]'],
    qq: ['#mainFrame', '.mailContent', '#contentDiv', 'body'],
    163: ['.mail-content', '.js-component-readmail', '#content', 'body'],
    unknown: ['article', 'main', '[role="main"]', 'body'],
  };

  for (const selector of selectorsByProvider[provider]) {
    const element = documentRef.querySelector<HTMLElement>(selector);
    if (element) {
      return element;
    }
  }

  return documentRef.body;
}

function getSubject(documentRef: Document, root: HTMLElement, provider: EmailProvider): string | null {
  const providerSelectors: Record<EmailProvider, string[]> = {
    gmail: ['h2.hP', '[data-thread-perm-id] h2', 'h1'],
    outlook: ['[role="heading"]', 'h1', 'h2'],
    qq: ['.subject', '#subject', 'h1', 'h2'],
    163: ['.subject', 'h1', 'h2'],
    unknown: ['h1', 'h2', '[role="heading"]'],
  };

  return firstText(root, providerSelectors[provider]) ?? normalizeInlineText(documentRef.title.replace(/\s+-\s+.*$/, '')) ?? null;
}

function getSender(root: HTMLElement, provider: EmailProvider): { name: string | null; email: string | null } {
  const providerSelectors: Record<EmailProvider, string[]> = {
    gmail: ['span[email]', '.gD[email]', '.go'],
    outlook: ['[data-testid="message-header"] [title*="@"]', '[aria-label*="@"]', '[title*="@"]'],
    qq: ['.addrtitle', '.sender', '[title*="@"]'],
    163: ['.js-component-email-address', '.sender', '[title*="@"]'],
    unknown: ['[title*="@"]', 'address', '.sender', '.from'],
  };

  const element = firstElement(root, providerSelectors[provider]);
  const emailAttr = element?.getAttribute('email') || element?.getAttribute('title') || element?.getAttribute('aria-label') || '';
  const text = normalizeInlineText(element?.textContent || '') ?? '';
  const combined = `${text} ${emailAttr}`;
  const email = combined.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? null;
  const name = normalizeInlineText(text.replace(email ?? '', '').replace(/[<>]/g, '')) ?? null;

  return {
    name,
    email,
  };
}

function getSentAt(root: HTMLElement, provider: EmailProvider): string | null {
  const providerSelectors: Record<EmailProvider, string[]> = {
    gmail: ['span.g3[title]', '[data-tooltip*=":"]'],
    outlook: ['time[datetime]', '[title*=":"]'],
    qq: ['.time', '[title*=":"]'],
    163: ['.time', '[title*=":"]'],
    unknown: ['time[datetime]', '.date', '.time'],
  };

  const element = firstElement(root, providerSelectors[provider]);
  const raw = normalizeInlineText(element?.getAttribute('datetime') || element?.getAttribute('title') || element?.textContent || '');
  const parsed = raw ? new Date(raw).getTime() : Number.NaN;

  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

function extractVisibleText(root: HTMLElement): string {
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('script, style, noscript, iframe, svg, nav, aside, form, button, input, textarea').forEach((node) => node.remove());
  return clone.innerText || clone.textContent || '';
}

function extractLinks(root: HTMLElement): ExtractedEmailPage['links'] {
  return Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href]'))
    .map((anchor) => ({
      text: normalizeInlineText(anchor.innerText || anchor.textContent || '') ?? null,
      url: anchor.href,
    }))
    .filter((link) => /^https?:\/\//i.test(link.url))
    .slice(0, MAX_LINKS);
}

function firstText(root: HTMLElement, selectors: string[]): string | null {
  const element = firstElement(root, selectors);
  return normalizeInlineText(element?.textContent || '');
}

function firstElement(root: HTMLElement, selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    const element = root.querySelector<HTMLElement>(selector);
    if (element) {
      return element;
    }
  }

  return null;
}

function normalizeBodyText(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeInlineText(value: string): string | null {
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized || null;
}
