"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface MobileSectionSheetProps {
  title: string;
  accentColor?: string;
  onClose: () => void;
  onApply: () => void;
  children: React.ReactNode;
}

export default function MobileSectionSheet({
  title,
  accentColor = "#0f8374",
  onClose,
  onApply,
  children,
}: MobileSectionSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => {
      const focusable = panelRef.current?.querySelector<HTMLElement>(
        "textarea, input, select, button:not([data-sheet-close])",
      );
      focusable?.focus();
      focusable?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 60);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = originalOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused.current?.focus?.();
    };
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[500] flex items-end bg-black/50 backdrop-blur-[2px]">
      <button
        type="button"
        aria-label="Close editor"
        className="absolute inset-0 h-full w-full cursor-default"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 flex max-h-[88dvh] w-full flex-col rounded-t-2xl border border-slate-200 bg-white shadow-2xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        onFocusCapture={(event) => {
          const target = event.target as HTMLElement;
          if (target.matches("textarea, input, select")) {
            window.setTimeout(
              () => target.scrollIntoView({ block: "center", behavior: "smooth" }),
              250,
            );
          }
        }}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Edit section
            </p>
            <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          </div>
          <button
            type="button"
            data-sheet-close
            onClick={onClose}
            aria-label="Close section editor"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{children}</div>

        <div className="flex gap-2 border-t border-slate-200 bg-white px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-10 flex-1 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onApply}
            style={{ backgroundColor: accentColor }}
            className="h-10 flex-[1.4] rounded-lg text-sm font-semibold text-white"
          >
            Apply changes
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
