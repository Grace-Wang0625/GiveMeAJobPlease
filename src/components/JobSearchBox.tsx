type JobSearchBoxProps = {
  value: string;
  onChange: (value: string) => void;
};

export function JobSearchBox({ value, onChange }: JobSearchBoxProps) {
  return (
    <div className="relative">
      <input
        className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 pr-9 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
        placeholder="搜索公司或岗位"
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value ? (
        <button
          aria-label="清空搜索"
          className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-sm font-semibold text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          type="button"
          onClick={() => onChange('')}
        >
          ×
        </button>
      ) : null}
    </div>
  );
}
