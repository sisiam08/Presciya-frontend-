"use client";

import { useEffect, useRef } from "react";

interface EditableTextBlockProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  ariaLabel: string;
  className?: string;
  readOnly?: boolean;
  rows?: number;
}

export default function EditableTextBlock({
  value,
  onChange,
  onBlur,
  placeholder,
  ariaLabel,
  className = "",
  readOnly = false,
  rows = 1,
}: EditableTextBlockProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const focusValue = useRef(value);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  if (readOnly) {
    return (
      <p className={`whitespace-pre-wrap ${className}`}>{value || "—"}</p>
    );
  }

  return (
    <textarea
      ref={ref}
      rows={rows}
      value={value}
      aria-label={ariaLabel}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      onFocus={(event) => {
        focusValue.current = event.currentTarget.value;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onChange(focusValue.current);
          event.currentTarget.blur();
        }
      }}
      className={`w-full resize-none overflow-hidden whitespace-pre-wrap break-words rounded-[2px] border-0 bg-transparent p-0 leading-[inherit] text-[inherit] text-inherit outline-none transition-colors placeholder:text-slate-300 hover:bg-slate-50/80 focus:bg-slate-50 focus:ring-1 focus:ring-[var(--rx-accent)]/30 ${className}`}
    />
  );
}
