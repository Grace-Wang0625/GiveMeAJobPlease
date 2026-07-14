import { useEffect, useState, type FormEvent } from 'react';
import type { NextAction, NextActionType } from '../types/job';
import { formatNextActionLabel, getNextActionUrgency } from '../utils/nextAction';

type NextActionPanelProps = {
  nextAction?: NextAction;
  now: Date;
  onComplete: (completedAt?: string) => void;
  onDelete: () => void;
  onSave: (nextAction: NextAction) => void;
};

type FormState = {
  title: string;
  type: NextActionType;
  dueAt: string;
};

const actionTypes: { label: string; value: NextActionType }[] = [
  { label: '面试', value: 'interview' },
  { label: '笔试 / OA', value: 'assessment' },
  { label: '作业', value: 'assignment' },
  { label: 'Offer 回复', value: 'offer_response' },
  { label: '补交材料', value: 'document' },
  { label: '预约安排', value: 'scheduling' },
  { label: '其他', value: 'other' },
];

export function NextActionPanel({ nextAction, now, onComplete, onDelete, onSave }: NextActionPanelProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<FormState>(() => toFormState(nextAction));
  const [completionTime, setCompletionTime] = useState('');
  const urgency = getNextActionUrgency(nextAction, now);

  useEffect(() => {
    setForm(toFormState(nextAction));
    setIsEditing(false);
    setCompletionTime('');
  }, [nextAction]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.title.trim()) {
      return;
    }

    onSave({
      id: nextAction?.id ?? createNextActionId(),
      title: form.title.trim(),
      type: form.type,
      dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : undefined,
      completedAt: nextAction?.completedAt,
      sourceEventId: nextAction?.sourceEventId,
    });
    setIsEditing(false);
  }

  return (
    <section className="mt-8 border-t border-slate-200 pt-6">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">下一步</h3>
        {!isEditing ? (
          <button
            className="rounded-md border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            type="button"
            onClick={() => setIsEditing(true)}
          >
            {nextAction ? '编辑' : '添加'}
          </button>
        ) : null}
      </div>

      {!nextAction && !isEditing ? null : (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4">
          {!isEditing && nextAction ? (
            <div className="space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-950">{formatNextActionLabel(nextAction, now)}</p>
                {urgency === 'overdue' ? <p className="mt-1 text-sm font-medium text-rose-700">已逾期</p> : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="w-full max-w-xs">
                  <span className="text-xs font-semibold text-slate-500">完成时间</span>
                  <input
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                    type="datetime-local"
                    value={completionTime}
                    onChange={(event) => setCompletionTime(event.target.value)}
                  />
                </label>
                <button
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800"
                  type="button"
                  onClick={() => {
                    onComplete(completionTime ? new Date(completionTime).toISOString() : undefined);
                    setCompletionTime('');
                  }}
                >
                  标记完成
                </button>
                <button
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  type="button"
                  onClick={() => setIsEditing(true)}
                >
                  修改
                </button>
                <button
                  className="rounded-md border border-rose-200 bg-white px-3 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                  type="button"
                  onClick={onDelete}
                >
                  取消待办
                </button>
              </div>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={handleSubmit}>
              <label className="block">
                <span className="text-sm font-semibold text-slate-800">待办内容</span>
                <input
                  className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                  placeholder="例如：一面、补交材料、回复 Offer"
                  value={form.title}
                  onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">类型</span>
                  <select
                    className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                    value={form.type}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, type: event.target.value as NextActionType }))
                    }
                  >
                    {actionTypes.map((actionType) => (
                      <option key={actionType.value} value={actionType.value}>
                        {actionType.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">截止 / 安排时间</span>
                  <input
                    className="mt-2 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                    type="datetime-local"
                    value={form.dueAt}
                    onChange={(event) => setForm((current) => ({ ...current, dueAt: event.target.value }))}
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  type="button"
                  onClick={() => {
                    setForm(toFormState(nextAction));
                    setIsEditing(false);
                  }}
                >
                  取消
                </button>
                <button
                  className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  type="submit"
                >
                  保存
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}

function toFormState(nextAction?: NextAction): FormState {
  return {
    title: nextAction?.title ?? '',
    type: nextAction?.type ?? 'other',
    dueAt: nextAction?.dueAt ? toDateTimeLocalValue(nextAction.dueAt) : '',
  };
}

function toDateTimeLocalValue(value: string): string {
  const date = new Date(value);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000);

  return localDate.toISOString().slice(0, 16);
}

function createNextActionId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `next-action-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
