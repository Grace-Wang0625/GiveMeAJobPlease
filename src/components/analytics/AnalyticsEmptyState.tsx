export function AnalyticsEmptyState() {
  return (
    <div className="rounded-md border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm">
      <p className="text-base font-semibold text-slate-900">还没有可分析的招聘流程</p>
      <p className="mt-2 text-sm text-slate-500">添加投递、笔试或面试记录后，这里会自动生成流转概览。</p>
    </div>
  );
}
