type ToastProps = {
  actionLabel?: string;
  message: string;
  onAction?: () => void;
};

export function Toast({ actionLabel, message, onAction }: ToastProps) {
  return (
    <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-panel">
      <span className="font-medium text-slate-900">{message}</span>
      {actionLabel && onAction ? (
        <button className="font-semibold text-slate-950 hover:text-slate-600" type="button" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
