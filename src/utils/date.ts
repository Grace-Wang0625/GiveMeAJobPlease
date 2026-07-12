const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value));
}

export function differenceInDays(from: string | Date, to: string | Date): number {
  const fromTime = new Date(from).getTime();
  const toTime = new Date(to).getTime();

  return Math.max(0, Math.floor((toTime - fromTime) / MS_PER_DAY));
}
