import type { WeeklyActivityBoardMetrics } from '../../analytics/weeklyBoard';

type WeeklyActivityBoardProps = {
  metrics: WeeklyActivityBoardMetrics;
};

const boardItems = [
  {
    description: '本周新增的正式投递记录',
    key: 'newApplicationJobCount',
    label: '新投岗位',
    suffix: '个',
  },
  {
    description: '本周新投递涉及的公司去重',
    key: 'newApplicationCompanyCount',
    label: '新投公司',
    suffix: '家',
  },
  {
    description: '本周完成或记录的笔试 / OA 次数',
    key: 'assessmentEventCount',
    label: '笔试 / OA',
    suffix: '次',
  },
  {
    description: '本周发生面试的公司去重',
    key: 'interviewCompanyCount',
    label: '面试公司',
    suffix: '家',
  },
] as const;

export function WeeklyActivityBoard({ metrics }: WeeklyActivityBoardProps) {
  return (
    <section className="rounded-md border border-slate-200 bg-white p-5 shadow-panel">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-950">本周求职看板</h2>
          <p className="mt-1 text-sm text-slate-500">按本周已经发生的招聘流程时间统计。</p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {boardItems.map((item) => (
          <article key={item.key} className="rounded-md border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-500">{item.label}</p>
            <p className="mt-3 flex items-end gap-1 text-slate-950">
              <span className="text-3xl font-semibold leading-none">{metrics[item.key]}</span>
              <span className="text-sm font-semibold text-slate-500">{item.suffix}</span>
            </p>
            <p className="mt-3 text-xs leading-5 text-slate-500">{item.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
