"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown, UserRound } from "lucide-react";
import type { Chamber, Patient } from "@/types";
import type { EditorDraft } from "./editor-types";
import PatientCombobox from "@/components/patient/PatientCombobox";
import AppointmentVisitPicker from "@/components/appointment/AppointmentVisitPicker";

interface PrescriptionContextBarProps {
  mode: "PERSONAL" | "CHAMBER";
  workspaceId: string;
  patient: Patient | null;
  draft: EditorDraft;
  chambers: Chamber[];
  visitEligible: boolean;
  onChange: (patch: Partial<EditorDraft>) => void;
  onVisitEligibleChange: (eligible: boolean) => void;
  onNewPatient: () => void;
  readOnly?: boolean;
}

export default function PrescriptionContextBar({
  mode,
  workspaceId,
  patient,
  draft,
  chambers,
  visitEligible,
  onChange,
  onVisitEligibleChange,
  onNewPatient,
  readOnly = false,
}: PrescriptionContextBarProps) {
  const [visitOpen, setVisitOpen] = useState(mode === "CHAMBER" && !draft.patientId);
  const appointmentLabel = draft.appointmentId
    ? visitEligible
      ? "Paid/free visit selected"
      : "Payment pending — finalization is blocked"
    : "No visit selected";

  if (mode === "PERSONAL") {
    return (
      <div className="flex flex-wrap items-end gap-3 border-b border-outline-variant bg-surface px-4 py-2.5">
        <div
          className={`min-w-[240px] flex-1 max-w-md ${
            readOnly ? "pointer-events-none opacity-70" : ""
          }`}
        >
          <PatientCombobox
            value={draft.patientId}
            selectedLabel={patient?.name || ""}
            onChange={(id) => onChange({ patientId: id })}
            onNewPatient={readOnly ? undefined : onNewPatient}
          />
        </div>
        <div className="flex items-center gap-1.5 pb-2 text-[11px] text-on-surface-variant">
          <UserRound className="h-3.5 w-3.5" />
          {patient
            ? [
                patient.age ? `${patient.age} yrs` : "",
                patient.gender,
                patient.phone,
                patient.height != null ? `Height ${patient.height} cm` : "",
                patient.weight != null ? `Weight ${patient.weight} kg` : "",
              ]
                .filter(Boolean)
                .join(" · ")
            : "Select a patient to populate the document"}
        </div>
      </div>
    );
  }

  return (
    <div className="border-b border-outline-variant bg-surface px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-[220px] flex-1 items-center gap-2 text-xs text-on-surface">
          <CalendarDays className="h-4 w-4 text-primary" />
          <span className="font-semibold">
            {patient?.name || "Select a visit / patient"}
          </span>
          {patient && (
            <span className="text-on-surface-variant">
              {[patient.age ? `${patient.age} yrs` : "", patient.gender, patient.phone, patient.height != null ? `Height ${patient.height} cm` : "", patient.weight != null ? `Weight ${patient.weight} kg` : ""]
                .filter(Boolean)
                .join(" · ")}
            </span>
          )}
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
            draft.appointmentId && visitEligible
              ? "bg-emerald-50 text-emerald-700"
              : "bg-amber-50 text-amber-700"
          }`}
        >
          {appointmentLabel}
        </span>
        <label className="flex items-center gap-2 text-[11px] font-semibold text-on-surface-variant">
          Chamber
          <span className="relative">
            <select
              value={draft.chamberId}
              disabled={readOnly}
              onChange={(event) => {
                onChange({ chamberId: event.target.value, appointmentId: "" });
                onVisitEligibleChange(false);
              }}
              className="h-8 min-w-40 appearance-none rounded border border-outline-variant bg-surface px-2 pr-7 text-xs font-medium text-on-surface outline-none focus:border-primary disabled:opacity-50"
            >
              <option value="">Select chamber</option>
              {chambers.map((chamber) => (
                <option key={chamber.id} value={chamber.id}>
                  {chamber.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-variant" />
          </span>
        </label>
        <button
          type="button"
          disabled={readOnly}
          onClick={() => setVisitOpen((open) => !open)}
          className="rounded border border-outline-variant px-2.5 py-1.5 text-[11px] font-semibold text-on-surface hover:bg-surface-container disabled:opacity-50"
        >
          {visitOpen ? "Hide visit picker" : "Choose visit"}
        </button>
      </div>

      {visitOpen && (
        <div className="mt-3 max-w-2xl rounded-lg border border-outline-variant bg-surface-container/20 p-3">
          <AppointmentVisitPicker
            workspaceId={workspaceId}
            patientId={draft.patientId}
            appointmentId={draft.appointmentId}
            required
            onSelect={({ patientId, appointmentId, eligible }) => {
              onChange({ patientId, appointmentId });
              onVisitEligibleChange(eligible);
              setVisitOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
