import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { JobDraft } from '../types/job';
import { validateJobDraft } from '../utils/jobDraft';

type CreateJobDialogProps = {
  initialValues?: JobDraft | null;
  isOpen: boolean;
  mode: 'create' | 'edit';
  onClose: () => void;
  onConfirm: (draft: JobDraft) => void;
  title?: string;
};

type FormState = {
  company: string;
  jobTitle: string;
  location: string;
  salaryRange: string;
  sourceUrl: string;
  sourceName: string;
  resumeName: string;
  originalJd: string;
};

type FormErrors = Partial<Record<keyof FormState, string>>;

const emptyForm: FormState = {
  company: '',
  jobTitle: '',
  location: '',
  salaryRange: '',
  sourceUrl: '',
  sourceName: '',
  resumeName: '',
  originalJd: '',
};

export function CreateJobDialog({ initialValues, isOpen, mode, onClose, onConfirm, title }: CreateJobDialogProps) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const sourceType = initialValues?.sourceType ?? 'manual';
  const isWebCapture = sourceType === 'web_capture';
  const isEditMode = mode === 'edit';

  useEffect(() => {
    if (isOpen) {
      setForm(toFormState(initialValues));
      setErrors({});
      setIsSubmitting(false);
    }
  }, [initialValues, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const characterCount = useMemo(() => form.originalJd.length, [form.originalJd]);

  if (!isOpen) {
    return null;
  }

  function updateField(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);

    const validation = validateJobDraft({
      sourceType,
      company: form.company,
      jobTitle: form.jobTitle,
      location: form.location,
      salaryRange: form.salaryRange,
      sourceUrl: form.sourceUrl,
      sourceName: form.sourceName,
      resumeName: form.resumeName,
      originalJd: form.originalJd,
    });

    if (!validation.normalizedDraft) {
      setErrors(validation.errors as FormErrors);
      setIsSubmitting(false);
      return;
    }

    // The dialog only confirms an editable draft. It never creates a formal Job by itself.
    onConfirm(validation.normalizedDraft);
    setIsSubmitting(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 px-6 py-8">
      <div
        aria-modal="true"
        className="max-h-full w-full max-w-3xl overflow-hidden rounded-md border border-slate-200 bg-white shadow-panel"
        role="dialog"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">岗位</p>
            <h2 className="text-xl font-semibold text-slate-950">
              {getDialogTitle({ isWebCapture, isEditMode, title })}
            </h2>
            {isWebCapture && !isEditMode ? (
              <p className="mt-1 text-sm text-slate-500">网页识别可能存在误差，所有字段均可修改。</p>
            ) : null}
          </div>
          <button
            aria-label="关闭新增岗位弹窗"
            className="rounded px-3 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-950"
            type="button"
            onClick={onClose}
          >
            取消
          </button>
        </div>

        <form className="max-h-[calc(100vh-180px)] overflow-y-auto px-6 py-5" onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-4">
            <TextField
              error={errors.company}
              label="公司名称"
              value={form.company}
              required
              onChange={(value) => updateField('company', value)}
            />
            <TextField
              error={errors.jobTitle}
              label="岗位名称"
              value={form.jobTitle}
              required
              onChange={(value) => updateField('jobTitle', value)}
            />
            <TextField
              label="工作地点"
              value={form.location}
              onChange={(value) => updateField('location', value)}
            />
            <TextField
              label="薪水范围"
              placeholder="$120k - $150k, 面议"
              value={form.salaryRange}
              onChange={(value) => updateField('salaryRange', value)}
            />
            <TextField
              error={errors.sourceUrl}
              label={isWebCapture ? '岗位链接（必填）' : '岗位链接（选填）'}
              value={form.sourceUrl}
              required={isWebCapture}
              onChange={(value) => updateField('sourceUrl', value)}
            />
            <TextField
              label="来源"
              placeholder="公司官网、LinkedIn、内推"
              value={form.sourceName}
              onChange={(value) => updateField('sourceName', value)}
            />
            <TextField
              label="使用的简历版本"
              placeholder="数据分析简历_v3.pdf"
              value={form.resumeName}
              onChange={(value) => updateField('resumeName', value)}
            />
          </div>

          <label className="mt-4 block">
            <span className="text-sm font-semibold text-slate-800">原始 JD *</span>
            <textarea
              className={`mt-2 max-h-72 min-h-[240px] w-full resize-y rounded-md border bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 ${
                errors.originalJd ? 'border-rose-300' : 'border-slate-200'
              }`}
              rows={10}
              value={form.originalJd}
              onChange={(event) => updateField('originalJd', event.target.value)}
            />
          </label>
          <div className="mt-1 flex items-center justify-between text-xs">
            <span className="text-rose-600">{errors.originalJd}</span>
            <span className="text-slate-500">{characterCount} 字符</span>
          </div>

          <div className="mt-6 flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              className="rounded-md border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              type="button"
              onClick={onClose}
            >
              取消
            </button>
            <button
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSubmitting}
              type="submit"
            >
              {isEditMode ? '保存' : '确认创建'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

type TextFieldProps = {
  error?: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
};

function TextField({ error, label, placeholder, required, value, onChange }: TextFieldProps) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-800">
        {label}
        {required ? ' *' : ''}
      </span>
      <input
        className={`mt-2 w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 ${
          error ? 'border-rose-300' : 'border-slate-200'
        }`}
        placeholder={placeholder}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : null}
    </label>
  );
}

function toFormState(initialValues?: JobDraft | null): FormState {
  if (!initialValues) {
    return emptyForm;
  }

  return {
    company: initialValues.company,
    jobTitle: initialValues.jobTitle,
    location: initialValues.location ?? '',
    salaryRange: initialValues.salaryRange ?? '',
    sourceUrl: initialValues.sourceUrl ?? '',
    sourceName: initialValues.sourceName ?? '',
    resumeName: initialValues.resumeName ?? '',
    originalJd: initialValues.originalJd,
  };
}

function getDialogTitle({
  isWebCapture,
  isEditMode,
  title,
}: {
  isWebCapture: boolean;
  isEditMode: boolean;
  title?: string;
}): string {
  if (isEditMode) {
    return title ? `编辑岗位：${title}` : '编辑岗位';
  }

  return isWebCapture ? '已从当前页面识别岗位信息，请检查后确认' : '手动新增岗位';
}
