import type { TimelineEvent } from '../types/job';
import { formatDate } from '../utils/date';

type TimelineProps = {
  events: TimelineEvent[];
};

export function Timeline({ events }: TimelineProps) {
  const sortedEvents = [...events].sort(
    (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
  );

  return (
    <section className="border-t border-slate-200 pt-6">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Timeline</h3>
      <div className="mt-4 space-y-4">
        {sortedEvents.map((event) => (
          <article key={event.id} className="relative pl-6">
            <div className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-slate-900" />
            <div className="flex items-start justify-between gap-6">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-medium text-slate-900">{event.title}</p>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium uppercase text-slate-500">
                    {event.type}
                  </span>
                </div>
                {event.note ? <p className="mt-1 text-sm leading-6 text-slate-600">{event.note}</p> : null}
              </div>
              <time className="shrink-0 text-sm text-slate-500">{formatDate(event.occurredAt)}</time>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
