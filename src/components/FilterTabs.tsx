import type { JobStatusFilter } from '../types/job';

type FilterOption = {
  value: JobStatusFilter;
  label: string;
};

const filterOptions: FilterOption[] = [
  { value: 'all', label: '全部' },
  { value: 'active', label: '进行中' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'inactive', label: 'Inactive' },
];

type FilterTabsProps = {
  activeFilter: JobStatusFilter;
  counts: Record<JobStatusFilter, number>;
  onChange: (filter: JobStatusFilter) => void;
};

export function FilterTabs({ activeFilter, counts, onChange }: FilterTabsProps) {
  return (
    <div className="max-w-full overflow-x-auto rounded-md border border-slate-200 bg-white p-1 shadow-sm">
      <div className="flex w-max items-center gap-1">
        {filterOptions.map((option) => {
          const isActive = option.value === activeFilter;

          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              className={`inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-1.5 text-xs font-medium leading-none transition ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <span className="whitespace-nowrap">{option.label}</span>
              <span
                className={`inline-flex h-4 min-w-4 items-center justify-center rounded px-1 text-[11px] font-semibold leading-none ${
                  isActive ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {counts[option.value]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
