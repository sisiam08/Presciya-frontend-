"use client";

import {
  ArrowLeft,
  CheckCircle,
  Loader2,
  Printer,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  PRESCRIPTION_DESIGN_TEMPLATES,
  PRESCRIPTION_LANGUAGES,
} from "@/lib/constants";
import type {
  PrescriptionDesignTemplate,
  PrescriptionLanguage,
} from "@/types";

export type SaveState = "unsaved" | "saving" | "saved" | "error";

interface PrescriptionEditorToolbarProps {
  title: string;
  saveState: SaveState;
  saving: boolean;
  finalizing: boolean;
  template: PrescriptionDesignTemplate;
  language: PrescriptionLanguage;
  canTemplate: boolean;
  canLanguage: boolean;
  canPreview: boolean;
  readOnly?: boolean;
  onBack: () => void;
  onSaveDraft: () => void;
  onFinalize: () => void;
  onPreview: () => void;
  onTemplateChange: (value: PrescriptionDesignTemplate) => void;
  onLanguageChange: (value: PrescriptionLanguage) => void;
}

const statusCopy: Record<SaveState, string> = {
  unsaved: "Unsaved changes",
  saving: "Saving…",
  saved: "All changes saved",
  error: "Save failed — retry",
};

export default function PrescriptionEditorToolbar({
  title,
  saveState,
  saving,
  finalizing,
  template,
  language,
  canTemplate,
  canLanguage,
  canPreview,
  readOnly = false,
  onBack,
  onSaveDraft,
  onFinalize,
  onPreview,
  onTemplateChange,
  onLanguageChange,
}: PrescriptionEditorToolbarProps) {
  const busy = saving || finalizing;

  return (
    <div className="sticky top-0 z-40 flex flex-wrap items-center gap-2 border-b border-outline-variant bg-surface px-4 py-2.5 shadow-sm">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-on-surface-variant hover:bg-surface-container"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-sm font-bold text-on-surface">{title}</h1>
        <p
          className={`flex items-center gap-1 text-[11px] ${
            readOnly
              ? "font-semibold text-emerald-700"
              : saveState === "error"
              ? "font-semibold text-rose-600"
              : saveState === "saved"
                ? "text-emerald-600"
                : "text-on-surface-variant"
          }`}
          aria-live="polite"
        >
          {readOnly ? (
            "Finalized and locked — read only"
          ) : (
            <>
              {saveState === "saving" && (
                <Loader2 className="h-3 w-3 animate-spin" />
              )}
              {saveState === "saved" && <CheckCircle className="h-3 w-3" />}
              {statusCopy[saveState]}
            </>
          )}
        </p>
      </div>

      <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant">
        Design
        <select
          value={template}
          disabled={!canTemplate || readOnly}
          onChange={(event) =>
            onTemplateChange(event.target.value as PrescriptionDesignTemplate)
          }
          className="h-8 max-w-40 rounded border border-outline-variant bg-surface px-2 text-[11px] font-medium normal-case text-on-surface outline-none focus:border-primary disabled:opacity-50"
        >
          {PRESCRIPTION_DESIGN_TEMPLATES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.name}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant">
        Language
        <select
          value={language}
          disabled={!canLanguage || readOnly}
          onChange={(event) =>
            onLanguageChange(event.target.value as PrescriptionLanguage)
          }
          className="h-8 rounded border border-outline-variant bg-surface px-2 text-[11px] font-medium normal-case text-on-surface outline-none focus:border-primary disabled:opacity-50"
        >
          {PRESCRIPTION_LANGUAGES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onPreview}
        disabled={!canPreview || busy}
        title={canPreview ? "Preview the canonical print layout" : "Save the draft first"}
      >
        <Printer className="mr-1 h-3.5 w-3.5" /> Preview / Print
      </Button>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onSaveDraft}
        disabled={busy || readOnly}
      >
        {saving ? (
          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
        ) : (
          <Save className="mr-1 h-3.5 w-3.5" />
        )}
        Save Draft
      </Button>

      <Button
        type="button"
        size="sm"
        onClick={onFinalize}
        disabled={busy || readOnly}
      >
        {finalizing && (
          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
        )}
        Finalize Prescription
      </Button>
    </div>
  );
}
