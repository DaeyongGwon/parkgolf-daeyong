import type { ReactNode } from "react";

interface Props {
  label: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  children: ReactNode;
}

export default function Field({ label, hint, required, children }: Props) {
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-700 mb-1">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
    </div>
  );
}
