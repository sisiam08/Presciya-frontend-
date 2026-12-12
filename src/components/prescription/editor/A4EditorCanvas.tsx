"use client";

import { useEffect, useRef, useState, createContext, useContext } from "react";
import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import type {
  Chamber,
  DoctorProfile,
  Patient,
  PrescriptionDesignTemplate,
} from "@/types";
import EditableTextBlock from "./EditableTextBlock";
import MedicineList from "./MedicineList";
import MobileSectionSheet from "./MobileSectionSheet";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  estimateTextHeight,
  paginateByHeight,
  splitClinicalText,
} from "./clinical-pagination";
import {
  EditorDraft,
  EditorExam,
  EditorVitals,
  EXAM_KEYS,
  emptyMedicine,
} from "./editor-types";

export interface EditorBranding {
  footerText: string;
  watermarkEnabled: boolean;
  watermarkText: string;
  watermarkUrl: string;
  colorTheme: string;
  showLogo: boolean;
}

interface A4EditorCanvasProps {
  draft: EditorDraft;
  onChange: (next: EditorDraft) => void;
  patient: Patient | null;
  doctor: DoctorProfile | null;
  chamber: Chamber | null;
  mode: "PERSONAL" | "CHAMBER";
  template: PrescriptionDesignTemplate;
  branding: EditorBranding;
  dateLabel: string;
  serialNumber?: string;
  readOnly?: boolean;
}

type MobileEditKey =
  | "examination"
  | "complaints"
  | "history"
  | "diagnosis"
  | "investigations"
  | "instructions"
  | "nextVisit";

interface MobileEditContextValue {
  isMobile: boolean;
  open: (key: MobileEditKey) => void;
}

const MobileEditContext = createContext<MobileEditContextValue>({
  isMobile: false,
  open: () => undefined,
});

const EXAM_LABELS: Record<keyof EditorExam, string> = {
  examHeart: "Heart",
  examLungs: "Lungs",
  examBowel: "Bowel",
  examBladder: "Bladder",
  examSpo2: "SpO₂",
  examSystemic: "Systemic",
  examOthers: "Others",
};

const VITAL_FIELDS: Array<{
  key: keyof EditorVitals;
  label: string;
  placeholder: string;
  short?: boolean;
}> = [
  { key: "bloodPressure", label: "BP", placeholder: "120/80", short: true },
  { key: "pulse", label: "Pulse", placeholder: "/min", short: true },
  { key: "temperature", label: "Temp", placeholder: "°F", short: true },
  { key: "respiratoryRate", label: "R/R", placeholder: "/min", short: true },
];

function DoctorName(name?: string | null) {
  const raw = (name || "").trim();
  if (!raw) return "";
  return /^dr\.?\s/i.test(raw) ? raw : `Dr. ${raw}`;
}

function Header({
  doctor,
  chamber,
  mode,
  branding,
  template,
}: {
  doctor: DoctorProfile | null;
  chamber: Chamber | null;
  mode: "PERSONAL" | "CHAMBER";
  branding: EditorBranding;
  template: PrescriptionDesignTemplate;
}) {
  const color = branding.colorTheme || "#0f8374";
  const showChamber = mode === "CHAMBER" && chamber;
  const phone =
    chamber?.contactNumbers?.map((c) => c.phone).join(", ") ||
    chamber?.phone ||
    "";

  if (template === "MODERN_MEDICAL") {
    return (
      <div
        className="flex items-start justify-between gap-4 rounded-lg px-4 py-3 text-white"
        style={{ backgroundColor: color }}
      >
        <div className="flex items-center gap-3">
          {branding.showLogo && chamber?.logo && (
            <Image
              src={chamber.logo}
              alt=""
              width={56}
              height={56}
              unoptimized
              className="h-12 w-12 rounded bg-white object-contain p-1"
            />
          )}
          <div>
            <p className="text-[18px] font-bold leading-tight">
              {DoctorName(doctor?.user?.name || doctor?.name)}
            </p>
            <p className="text-[11px] opacity-90">
              {[doctor?.qualifications, doctor?.specialization]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        {showChamber && (
          <div className="text-right">
            <p className="text-[14px] font-bold">{chamber.name}</p>
            <p className="text-[10px] opacity-90">
              {[chamber.address, phone].filter(Boolean).join(" · ")}
            </p>
            {chamber.email && (
              <p className="text-[10px] opacity-90">{chamber.email}</p>
            )}
          </div>
        )}
      </div>
    );
  }

  if (template === "MODERN_CLINICAL") {
    return (
      <div className="flex items-center gap-4 border-b-2 pb-3" style={{ borderColor: color }}>
        {branding.showLogo && chamber?.logo && (
          <Image
            src={chamber.logo}
            alt=""
            width={56}
            height={56}
            unoptimized
            className="h-14 w-14 object-contain"
          />
        )}
        <div className="flex-1">
          <p className="text-[21px] font-bold leading-tight text-slate-900">
            {DoctorName(doctor?.user?.name || doctor?.name)}
          </p>
          <p className="text-[12px] font-semibold text-slate-700">
            {doctor?.qualifications}
          </p>
          <p className="text-[11px] text-slate-500">{doctor?.specialization}</p>
        </div>
        {showChamber && (
          <div className="text-right">
            <p className="text-[15px] font-bold" style={{ color }}>
              {chamber.name}
            </p>
            <p className="text-[10px] text-slate-500">{chamber.address}</p>
            <p className="text-[10px] text-slate-500">{phone}</p>
            {chamber.footerText && (
              <p className="text-[10px] text-slate-500">{chamber.footerText}</p>
            )}
            {chamber.email && (
              <p className="text-[10px] text-slate-500">{chamber.email}</p>
            )}
            {doctor?.bmdcNumber &&
              doctor?.verificationStatus === "APPROVED" && (
                <span className="mt-1 inline-block rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[9px] font-semibold text-slate-700">
                  BMDC Reg No: {doctor.bmdcNumber}
                </span>
              )}
          </div>
        )}
      </div>
    );
  }

  if (template === "MINIMAL_PROFESSIONAL") {
    return (
      <div className="flex items-end justify-between border-b border-slate-300 pb-3">
        <div>
          {branding.showLogo && chamber?.logo && (
            <Image
              src={chamber.logo}
              alt=""
              width={110}
              height={42}
              unoptimized
              className="mb-1 h-10 max-w-[110px] object-contain"
            />
          )}
          <p className="text-[20px] font-semibold text-slate-900">
            {DoctorName(doctor?.user?.name || doctor?.name)}
          </p>
          <p className="text-[11px] text-slate-600">{doctor?.qualifications}</p>
          <p className="text-[11px] text-slate-600">
            {doctor?.specialization}
          </p>
        </div>
        {showChamber && (
          <div className="text-right text-[10px] text-slate-600">
            <p className="text-[13px] font-semibold text-slate-800">
              {chamber.name}
            </p>
            <p>{chamber.address}</p>
            <p>{phone}</p>
            {chamber.email && <p>{chamber.email}</p>}
            {chamber.footerText && <p>{chamber.footerText}</p>}
            {doctor?.bmdcNumber &&
              doctor?.verificationStatus === "APPROVED" && (
                <p>BMDC: {doctor.bmdcNumber}</p>
              )}
          </div>
        )}
      </div>
    );
  }

  if (template === "ELEGANT_COMPACT") {
    return (
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div>
          <p className="text-[17px] font-bold text-slate-900">
            {DoctorName(doctor?.user?.name || doctor?.name)}
          </p>
          <p className="text-[10px] text-slate-600">
            {[doctor?.qualifications, doctor?.specialization]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {showChamber && (
          <div className="text-right text-[10px] text-slate-600">
            <p className="text-[12px] font-semibold text-slate-800">
              {chamber.name}
            </p>
            <p>{[chamber.address, phone].filter(Boolean).join(" · ")}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex justify-between border-b-[3px] pb-3" style={{ borderColor: color }}>
      <div className="flex-1 pr-4">
        <p className="text-[22px] font-bold leading-tight" style={{ color }}>
          {DoctorName(doctor?.user?.name || doctor?.name)}
        </p>
        <p className="text-[12px] font-semibold text-slate-800">
          {doctor?.qualifications}
        </p>
        <p className="text-[11px] text-slate-500">{doctor?.specialization}</p>
        {doctor?.bmdcNumber &&
          doctor?.verificationStatus === "APPROVED" && (
            <span className="mt-1 inline-block rounded bg-slate-50 px-1.5 py-0.5 text-[9px] font-semibold text-slate-700">
              BMDC Reg No: {doctor.bmdcNumber}
            </span>
          )}
      </div>
      {showChamber && (
        <div className="flex-1 text-right">
          {branding.showLogo && chamber.logo && (
            <Image
              src={chamber.logo}
              alt=""
              width={120}
              height={48}
              unoptimized
              className="mb-1 ml-auto h-10 max-w-[130px] object-contain"
            />
          )}
          <p className="text-[17px] font-bold text-slate-800">{chamber.name}</p>
          {chamber.footerText && (
            <p className="text-[10px] text-slate-500">{chamber.footerText}</p>
          )}
          <p className="text-[10px] text-slate-500">{chamber.address}</p>
          <p className="text-[10px] text-slate-500">{phone}</p>
          <p className="text-[10px] text-slate-500">{chamber.email}</p>
        </div>
      )}
    </div>
  );
}

function PatientBanner({
  patient,
  draft,
  template,
  dateLabel,
  serialNumber,
}: {
  patient: Patient | null;
  draft: EditorDraft;
  template: PrescriptionDesignTemplate;
  dateLabel: string;
  serialNumber?: string;
}) {
  const patientWeight = patient?.weight ?? draft.vitals.weight;
  const patientHeight = patient?.height ?? draft.vitals.height;
  const fields = [
    { label: "Patient", value: patient?.name || "Select a patient" },
    { label: "Age", value: patient?.age ? `${patient.age} Yrs` : "-" },
    { label: "Gender", value: patient?.gender || "-" },
    { label: "Height", value: patientHeight ? `${patientHeight} cm` : "" },
    { label: "Weight", value: patientWeight ? `${patientWeight} kg` : "" },
    { label: "Date", value: dateLabel },
    serialNumber ? { label: "Rx No", value: serialNumber } : null,
    draft.appointmentId ? { label: "Visit", value: "Appointment linked" } : null,
  ].filter(Boolean) as Array<{ label: string; value: string }>;

  if (template === "MODERN_CLINICAL") {
    return (
      <div className="my-3 grid grid-cols-4 gap-x-4 gap-y-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        {fields.map((field) => (
          <div key={field.label}>
            <p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">
              {field.label}
            </p>
            <p className="text-[12px] font-semibold text-slate-900">
              {field.value || "–"}
            </p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="my-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-l-4 bg-slate-50 px-3 py-2 text-[11px]" style={{ borderColor: "var(--rx-accent)" }}>
      {fields.map((field) => (
        <span key={field.label} className="text-slate-700">
          <strong className="text-slate-500">{field.label}:</strong>{" "}
          {field.value || "–"}
        </span>
      ))}
    </div>
  );
}

function Section({
  title,
  children,
  empty,
  readOnly,
  mobileKey,
  mobilePreview,
}: {
  title: string;
  children: ReactNode;
  empty?: boolean;
  readOnly?: boolean;
  mobileKey?: MobileEditKey;
  mobilePreview?: string;
}) {
  const mobile = useContext(MobileEditContext);
  if (readOnly && empty) return null;

  if (mobile.isMobile && mobileKey && !readOnly) {
    return (
      <button
        type="button"
        onClick={() => mobile.open(mobileKey)}
        className="mb-2 block w-full rounded border border-dashed border-slate-200 bg-white px-2 py-1.5 text-left hover:border-[var(--rx-accent)]/50 hover:bg-slate-50"
        aria-label={`Edit ${title}`}
      >
        <span className="block border-b border-slate-100 pb-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--rx-accent)]">
          {title}
        </span>
        <span className="mt-0.5 block truncate text-[11px] text-slate-600">
          {mobilePreview || "Tap to edit"}
        </span>
      </button>
    );
  }

  return (
    <div className="mb-2">
      <p className="mb-0.5 border-b border-slate-100 pb-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--rx-accent)]">
        {title}
      </p>
      <div className="text-[11px] leading-snug text-slate-700">{children}</div>
    </div>
  );
}

function DocumentInput({
  value,
  onChange,
  label,
  placeholder,
  readOnly,
  type = "text",
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  readOnly?: boolean;
  type?: string;
  className?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      readOnly={readOnly}
      aria-label={label}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className={`w-full rounded-[2px] border-0 bg-transparent px-0.5 py-0 text-[11px] text-slate-700 outline-none placeholder:text-slate-300 hover:bg-slate-50 focus:bg-slate-50 focus:ring-1 focus:ring-[var(--rx-accent)]/30 ${className}`}
    />
  );
}

function ExaminationBlock({
  draft,
  onChange,
  readOnly,
}: {
  draft: EditorDraft;
  onChange: (next: EditorDraft) => void;
  readOnly?: boolean;
}) {
  const hasExam =
    Object.values(draft.vitals).some(Boolean) ||
    Object.values(draft.exam).some(Boolean);
  if (readOnly && !hasExam) return null;

  return (
    <Section title="On Examination" empty={!hasExam} readOnly={readOnly} mobileKey="examination" mobilePreview={[
      draft.vitals.bloodPressure && `BP ${draft.vitals.bloodPressure}`,
      draft.vitals.pulse && `Pulse ${draft.vitals.pulse}`,
    ].filter(Boolean).join(" · ")}>
      <div className="grid grid-cols-3 gap-x-2 gap-y-1">
        {VITAL_FIELDS.map((field) => (
          <label key={field.key} className="flex items-baseline gap-1">
            <span className="shrink-0 text-[9px] font-semibold uppercase text-slate-400">
              {field.label}
            </span>
            <DocumentInput
              value={draft.vitals[field.key]}
              onChange={(value) =>
                onChange({
                  ...draft,
                  vitals: { ...draft.vitals, [field.key]: value },
                })
              }
              label={field.label}
              placeholder={field.placeholder}
              readOnly={readOnly}
            />
          </label>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-4 gap-x-2 gap-y-1">
        {EXAM_KEYS.filter((key) => key !== "examOthers").map((key) => (
          <label key={key} className="flex items-baseline gap-1">
            <span className="shrink-0 text-[9px] font-semibold uppercase text-slate-400">
              {EXAM_LABELS[key]}
            </span>
            <DocumentInput
              value={draft.exam[key]}
              onChange={(value) =>
                onChange({ ...draft, exam: { ...draft.exam, [key]: value } })
              }
              label={EXAM_LABELS[key]}
              readOnly={readOnly}
            />
          </label>
        ))}
      </div>
      <div className="mt-1">
        <span className="text-[9px] font-semibold uppercase text-slate-400">
          Others
        </span>
        <EditableTextBlock
          value={draft.exam.examOthers}
          onChange={(value) =>
            onChange({ ...draft, exam: { ...draft.exam, examOthers: value } })
          }
          ariaLabel="Other examination findings"
          placeholder="Other examination findings"
          readOnly={readOnly}
        />
      </div>
    </Section>
  );
}

function ClinicalTextFields({
  draft,
  onChange,
  readOnly,
}: {
  draft: EditorDraft;
  onChange: (next: EditorDraft) => void;
  readOnly?: boolean;
}) {
  return (
    <>
      <Section title="Chief Complaints" empty={!draft.complaints} readOnly={readOnly} mobileKey="complaints" mobilePreview={draft.complaints}>
        <EditableTextBlock
          value={draft.complaints}
          onChange={(value) => onChange({ ...draft, complaints: value })}
          ariaLabel="Chief complaints"
          placeholder="Chief complaints"
          readOnly={readOnly}
        />
      </Section>
      <Section title="History" empty={!draft.history} readOnly={readOnly} mobileKey="history" mobilePreview={draft.history}>
        <EditableTextBlock
          value={draft.history}
          onChange={(value) => onChange({ ...draft, history: value })}
          ariaLabel="History"
          placeholder="Relevant history"
          readOnly={readOnly}
        />
      </Section>
      <ExaminationBlock draft={draft} onChange={onChange} readOnly={readOnly} />
      <Section title="Diagnosis" empty={!draft.diagnosis} readOnly={readOnly} mobileKey="diagnosis" mobilePreview={draft.diagnosis}>
        <EditableTextBlock
          value={draft.diagnosis}
          onChange={(value) => onChange({ ...draft, diagnosis: value })}
          ariaLabel="Diagnosis"
          placeholder="Diagnosis"
          readOnly={readOnly}
        />
      </Section>
      <InvestigationBlock draft={draft} onChange={onChange} readOnly={readOnly} />
      <Section
        title="Instruction"
        empty={!draft.clinicalNotes}
        readOnly={readOnly}
        mobileKey="instructions"
        mobilePreview={draft.clinicalNotes}
      >
        <EditableTextBlock
          value={draft.clinicalNotes}
          onChange={(value) => onChange({ ...draft, clinicalNotes: value })}
          ariaLabel="Clinical instruction"
          placeholder="Instruction"
          readOnly={readOnly}
        />
      </Section>
      <Section title="Next Visit" mobileKey="nextVisit" mobilePreview={draft.nextVisitDate}>
        <DocumentInput
          type="date"
          value={draft.nextVisitDate}
          onChange={(value) => onChange({ ...draft, nextVisitDate: value })}
          label="Next visit date"
          readOnly={readOnly}
        />
      </Section>
    </>
  );
}

function InvestigationBlock({
  draft,
  onChange,
  readOnly,
}: {
  draft: EditorDraft;
  onChange: (next: EditorDraft) => void;
  readOnly?: boolean;
}) {
  if (readOnly && draft.investigations.length === 0) return null;
  return (
    <Section
      title="Investigation"
      empty={draft.investigations.length === 0}
      readOnly={readOnly}
      mobileKey="investigations"
      mobilePreview={draft.investigations.map((inv) => inv.testName).filter(Boolean).join(", ")}
    >
      <div className="space-y-1">
        {draft.investigations.map((inv, index) => (
          <div key={inv._key} className="flex items-baseline gap-1">
            <span className="w-3 text-[9px] text-slate-400">{index + 1}.</span>
            <DocumentInput
              value={inv.testName}
              onChange={(value) =>
                onChange({
                  ...draft,
                  investigations: draft.investigations.map((row, i) =>
                    i === index ? { ...row, testName: value } : row,
                  ),
                })
              }
              label={`Investigation ${index + 1} test name`}
              placeholder="Test name"
              readOnly={readOnly}
            />
            <DocumentInput
              value={inv.note}
              onChange={(value) =>
                onChange({
                  ...draft,
                  investigations: draft.investigations.map((row, i) =>
                    i === index ? { ...row, note: value } : row,
                  ),
                })
              }
              label={`Investigation ${index + 1} note`}
              placeholder="Note"
              readOnly={readOnly}
            />
            {!readOnly && (
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...draft,
                    investigations: draft.investigations.filter(
                      (_, i) => i !== index,
                    ),
                  })
                }
                aria-label={`Remove investigation ${index + 1}`}
                className="shrink-0 rounded px-1 text-[10px] text-rose-500 hover:bg-rose-50"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}
        {!readOnly && (
          <button
            type="button"
            onClick={() =>
              onChange({
                ...draft,
                investigations: [
                  ...draft.investigations,
                  {
                    _key: Date.now(),
                    testName: "",
                    note: "",
                  },
                ],
              })
            }
            className="text-[10px] font-semibold text-[var(--rx-accent)] hover:underline"
          >
            + Add investigation
          </button>
        )}
      </div>
    </Section>
  );
}


function Footer({
  doctor,
  branding,
  readOnly,
}: {
  doctor: DoctorProfile | null;
  branding: EditorBranding;
  readOnly?: boolean;
}) {
  return (
    <div className="mt-auto border-t border-slate-200 pt-2">
      <div className="flex items-end justify-between gap-4">
        <div className="max-w-[280px]">
          {!readOnly && (
            <p className="text-[8px] text-slate-400">
              Verification QR is generated on the finalized print.
            </p>
          )}
          {branding.footerText && (
            <p className="mt-1 whitespace-pre-line text-center text-[9px] text-slate-500">
              {branding.footerText}
            </p>
          )}
        </div>
        <div className="text-right">
          {doctor?.signatureUrl && (
            <Image
              src={doctor.signatureUrl}
              alt="Doctor signature"
              width={120}
              height={48}
              unoptimized
              className="mb-1 ml-auto h-10 max-w-[120px] object-contain"
            />
          )}
          <p className="border-t border-slate-400 pt-1 text-[11px] font-semibold text-slate-800">
            {DoctorName(doctor?.user?.name || doctor?.name)}
          </p>
          <p className="text-[8px] text-slate-500">
            {doctor?.designation || "Registered Physician"}
          </p>
        </div>
      </div>
    </div>
  );
}

function MedicineSection({
  draft,
  onChange,
  readOnly,
  medicines = draft.medicines,
  startIndex = 0,
  showAdd = true,
}: {
  draft: EditorDraft;
  onChange: (next: EditorDraft) => void;
  readOnly?: boolean;
  medicines?: EditorDraft["medicines"];
  startIndex?: number;
  showAdd?: boolean;
}) {
  return (
    <div>
      <p className="mb-1 text-[26px] font-bold italic leading-none text-[var(--rx-accent)]">
        Rx
      </p>
      <MedicineList
        medicines={medicines}
        startIndex={startIndex}
        showAdd={showAdd}
        onChange={(index, patch) => {
          const absolute = startIndex + index;
          onChange({
            ...draft,
            medicines: draft.medicines.map((med, i) =>
              i === absolute ? { ...med, ...patch } : med,
            ),
          });
        }}
        onRemove={(index) => {
          const absolute = startIndex + index;
          onChange({
            ...draft,
            medicines: draft.medicines.filter((_, i) => i !== absolute),
          });
        }}
        onAdd={() =>
          onChange({
            ...draft,
            medicines: [
              ...draft.medicines,
              emptyMedicine(
                (draft.medicines[draft.medicines.length - 1]?._key ?? 0) + 1,
              ),
            ],
          })
        }
        onMove={(index, direction) => {
          const absolute = startIndex + index;
          const target = absolute + direction;
          if (target < 0 || target >= draft.medicines.length) return;
          const next = [...draft.medicines];
          [next[absolute], next[target]] = [next[target], next[absolute]];
          onChange({ ...draft, medicines: next });
        }}
        readOnly={readOnly}
      />
    </div>
  );
}

function estimateLines(text: string, charsPerLine: number) {
  if (!text.trim()) return 0;
  return text
    .split(/\r?\n/)
    .reduce(
      (total, line) => total + Math.max(1, Math.ceil(line.length / charsPerLine)),
      0,
    );
}

function estimateClinicalHeight(draft: EditorDraft) {
  let height = 0;
  const hasExam = Boolean(
    draft.vitals.bloodPressure ||
      draft.vitals.pulse ||
      draft.vitals.temperature ||
      draft.vitals.respiratoryRate ||
      Object.values(draft.exam).some(Boolean),
  );
  if (hasExam) height += 74;
  const clinicalTexts = [
    draft.complaints,
    draft.history,
    draft.diagnosis,
    draft.clinicalNotes,
  ];
  height += clinicalTexts.reduce(
    (total, text) => total + (text.trim() ? 24 + estimateLines(text, 60) * 14 : 0),
    0,
  );
  if (draft.investigations.length) {
    height += 24 + draft.investigations.length * 16;
  }
  height += 34;
  return height;
}

function estimateMedicineHeight(
  medicine: EditorDraft["medicines"][number],
  template: PrescriptionDesignTemplate,
) {
  const compact = template === "ELEGANT_COMPACT";
  const spacious = template === "MODERN_MEDICAL";
  const base = compact ? 32 : spacious ? 58 : template === "MINIMAL_PROFESSIONAL" ? 40 : 48;
  const details =
    estimateLines(
      [
        medicine.generic,
        medicine.strength,
        medicine.instruction,
        medicine.notes,
      ]
        .filter(Boolean)
        .join(" "),
      compact ? 58 : 50,
    ) * (compact ? 11 : 13);
  return base + details + 8;
}

function paginateMedicines(
  medicines: EditorDraft["medicines"],
  firstCapacity: number,
  nextCapacity: number,
  template: PrescriptionDesignTemplate,
) {
  const chunks: Array<{ items: EditorDraft["medicines"]; start: number }> = [];
  let index = 0;
  let capacity = firstCapacity;
  while (index < medicines.length) {
    const items: EditorDraft["medicines"] = [];
    let used = 0;
    while (index < medicines.length) {
      const rowHeight = estimateMedicineHeight(medicines[index]!, template);
      if (items.length > 0 && used + rowHeight > capacity) break;
      items.push(medicines[index]!);
      used += rowHeight;
      index += 1;
    }
    chunks.push({ items, start: index - items.length });
    capacity = nextCapacity;
  }
  return chunks.length ? chunks : [{ items: [], start: 0 }];
}

function ClinicalTextChunk({
  value,
  start,
  end,
  onCommit,
  ariaLabel,
  placeholder,
  readOnly,
}: {
  value: string;
  start: number;
  end: number;
  onCommit: (next: string) => void;
  ariaLabel: string;
  placeholder?: string;
  readOnly?: boolean;
}) {
  const slice = value.slice(start, end);
  const [local, setLocal] = useState(slice);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setLocal(slice);
  }, [slice]);

  return (
    <EditableTextBlock
      value={local}
      onChange={setLocal}
      onBlur={() => {
        focused.current = false;
        if (local !== slice) {
          onCommit(value.slice(0, start) + local + value.slice(end));
        }
      }}
      ariaLabel={ariaLabel}
      placeholder={placeholder}
      readOnly={readOnly}
    />
  );
}

function InvestigationChunk({
  draft,
  onChange,
  start,
  count,
  readOnly,
  showAdd,
  title,
}: {
  draft: EditorDraft;
  onChange: (next: EditorDraft) => void;
  start: number;
  count: number;
  readOnly?: boolean;
  showAdd?: boolean;
  title: string;
}) {
  const rows = draft.investigations.slice(start, start + count);
  return (
    <Section title={title} readOnly={readOnly} mobileKey="investigations">
      <div className="space-y-1">
        {rows.map((inv, localIndex) => {
          const index = start + localIndex;
          return (
            <div key={inv._key} className="flex items-baseline gap-1">
              <span className="w-3 text-[9px] text-slate-400">{index + 1}.</span>
              <DocumentInput
                value={inv.testName}
                onChange={(value) =>
                  onChange({
                    ...draft,
                    investigations: draft.investigations.map((row, i) =>
                      i === index ? { ...row, testName: value } : row,
                    ),
                  })
                }
                label={`Investigation ${index + 1} test name`}
                placeholder="Test name"
                readOnly={readOnly}
              />
              <DocumentInput
                value={inv.note}
                onChange={(value) =>
                  onChange({
                    ...draft,
                    investigations: draft.investigations.map((row, i) =>
                      i === index ? { ...row, note: value } : row,
                    ),
                  })
                }
                label={`Investigation ${index + 1} note`}
                placeholder="Note"
                readOnly={readOnly}
              />
              {!readOnly && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...draft,
                      investigations: draft.investigations.filter(
                        (_, i) => i !== index,
                      ),
                    })
                  }
                  aria-label={`Remove investigation ${index + 1}`}
                  className="shrink-0 rounded px-1 text-[10px] text-rose-500 hover:bg-rose-50"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
        {!readOnly && showAdd && (
          <button
            type="button"
            onClick={() =>
              onChange({
                ...draft,
                investigations: [
                  ...draft.investigations,
                  { _key: Date.now(), testName: "", note: "" },
                ],
              })
            }
            className="text-[10px] font-semibold text-[var(--rx-accent)] hover:underline"
          >
            + Add investigation
          </button>
        )}
      </div>
    </Section>
  );
}

type ClinicalBlock = {
  key: string;
  height: number;
  node: ReactNode;
};

function MobileSectionEditor({
  section,
  draft,
  onChange,
}: {
  section: MobileEditKey;
  draft: EditorDraft;
  onChange: (next: EditorDraft) => void;
}) {
  if (section === "examination") {
    return (
      <div className="space-y-3">
        <div>
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Vitals
          </p>
          <div className="grid grid-cols-2 gap-2">
            {VITAL_FIELDS.map((field) => (
              <label key={field.key} className="text-[11px] font-medium text-slate-600">
                {field.label}
                <input
                  value={draft.vitals[field.key]}
                  onChange={(event) =>
                    onChange({
                      ...draft,
                      vitals: { ...draft.vitals, [field.key]: event.target.value },
                    })
                  }
                  placeholder={field.placeholder}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-[var(--rx-accent)]"
                />
              </label>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            On Examination
          </p>
          <div className="grid grid-cols-2 gap-2">
            {EXAM_KEYS.map((key) => (
              <label key={key} className="text-[11px] font-medium text-slate-600">
                {EXAM_LABELS[key]}
                <input
                  value={draft.exam[key]}
                  onChange={(event) =>
                    onChange({
                      ...draft,
                      exam: { ...draft.exam, [key]: event.target.value },
                    })
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-[var(--rx-accent)]"
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section === "investigations") {
    return (
      <div className="space-y-2">
        {draft.investigations.map((inv, index) => (
          <div key={inv._key} className="rounded-lg border border-slate-200 p-2">
            <label className="block text-[10px] font-semibold uppercase text-slate-500">
              Test {index + 1}
              <input
                value={inv.testName}
                onChange={(event) =>
                  onChange({
                    ...draft,
                    investigations: draft.investigations.map((row, i) =>
                      i === index ? { ...row, testName: event.target.value } : row,
                    ),
                  })
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[var(--rx-accent)]"
              />
            </label>
            <label className="mt-2 block text-[10px] font-semibold uppercase text-slate-500">
              Note
              <input
                value={inv.note}
                onChange={(event) =>
                  onChange({
                    ...draft,
                    investigations: draft.investigations.map((row, i) =>
                      i === index ? { ...row, note: event.target.value } : row,
                    ),
                  })
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[var(--rx-accent)]"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...draft,
                  investigations: draft.investigations.filter(
                    (_, i) => i !== index,
                  ),
                })
              }
              className="mt-2 text-xs font-semibold text-rose-600"
            >
              Remove investigation
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            onChange({
              ...draft,
              investigations: [
                ...draft.investigations,
                { _key: Date.now(), testName: "", note: "" },
              ],
            })
          }
          className="h-10 w-full rounded-lg border border-dashed border-slate-300 text-sm font-semibold text-[var(--rx-accent)]"
        >
          Add investigation
        </button>
      </div>
    );
  }

  if (section === "nextVisit") {
    return (
      <label className="block text-[11px] font-medium text-slate-600">
        Next visit date
        <input
          type="date"
          value={draft.nextVisitDate}
          onChange={(event) =>
            onChange({ ...draft, nextVisitDate: event.target.value })
          }
          className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[var(--rx-accent)]"
        />
      </label>
    );
  }

  const fieldMap: Record<
    Exclude<MobileEditKey, "examination" | "investigations" | "nextVisit">,
    { key: keyof EditorDraft; label: string; placeholder: string }
  > = {
    complaints: {
      key: "complaints",
      label: "Chief Complaints",
      placeholder: "Chief complaints",
    },
    history: { key: "history", label: "History", placeholder: "Relevant history" },
    diagnosis: { key: "diagnosis", label: "Diagnosis", placeholder: "Diagnosis" },
    instructions: {
      key: "clinicalNotes",
      label: "Instruction",
      placeholder: "Clinical instruction",
    },
  };
  const field = fieldMap[section];
  const value = String(draft[field.key] ?? "");
  return (
    <label className="block text-[11px] font-medium text-slate-600">
      {field.label}
      <textarea
        value={value}
        onChange={(event) =>
          onChange({ ...draft, [field.key]: event.target.value } as EditorDraft)
        }
        placeholder={field.placeholder}
        rows={7}
        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm leading-relaxed text-slate-900 outline-none focus:border-[var(--rx-accent)]"
      />
    </label>
  );
}

export default function A4EditorCanvas({
  draft,
  onChange,
  patient,
  doctor,
  chamber,
  mode,
  template,
  branding,
  dateLabel,
  serialNumber,
  readOnly = false,
}: A4EditorCanvasProps) {
  const isMobile = useIsMobile();
  const [mobileSection, setMobileSection] = useState<MobileEditKey | null>(null);
  const [mobileDraft, setMobileDraft] = useState<EditorDraft | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [scaledHeight, setScaledHeight] = useState<number | null>(null);
  const [capacityState, setCapacityState] = useState({
    key: "",
    factor: 1,
  });

  const openMobileSection = (key: MobileEditKey) => {
    setMobileDraft(JSON.parse(JSON.stringify(draft)) as EditorDraft);
    setMobileSection(key);
  };

  const capacityKey = `${template}:${draft.medicines.length}`;
  const capacityFactor =
    capacityState.key === capacityKey ? capacityState.factor : 1;

  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const update = () => {
      if (isMobile && viewportRef.current) {
        const available = viewportRef.current.clientWidth - 24;
        const nextScale = Math.min(1, Math.max(0.32, available / 794));
        setScale(nextScale);
        setScaledHeight(el.scrollHeight * nextScale + 16);
      } else {
        setScale(1);
        setScaledHeight(null);
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (viewportRef.current) observer.observe(viewportRef.current);
    return () => observer.disconnect();
  }, [isMobile]);

  const clinicalSections = {
    clinical: (
      <ClinicalTextFields draft={draft} onChange={onChange} readOnly={readOnly} />
    ),
  };

  const header = (
    <Header
      doctor={doctor}
      chamber={chamber}
      mode={mode}
      branding={branding}
      template={template}
    />
  );
  const patientBanner = (
    <PatientBanner
      patient={patient}
      draft={draft}
      template={template}
      dateLabel={dateLabel}
      serialNumber={serialNumber}
    />
  );
  const footer = <Footer doctor={doctor} branding={branding} readOnly={readOnly} />;

  const clinicalBlocks: ClinicalBlock[] = [];
  const hasExam = Boolean(
    draft.vitals.bloodPressure ||
      draft.vitals.pulse ||
      draft.vitals.temperature ||
      draft.vitals.respiratoryRate ||
      Object.values(draft.exam).some(Boolean),
  );

  const addTextBlocks = (
    field:
      | "complaints"
      | "history"
      | "diagnosis"
      | "clinicalNotes",
    title: string,
    placeholder: string,
    mobileKey: MobileEditKey,
    ariaLabel: string = title,
  ) => {
    const value = draft[field];
    const chunks = splitClinicalText(value);
    chunks.forEach((chunk, index) => {
      clinicalBlocks.push({
        key: `${field}-${index}`,
        height: 30 + estimateTextHeight(chunk.text, 58),
        node: (
          <Section
            title={index > 0 ? `${title} (continued)` : title}
            empty={!value}
            readOnly={readOnly}
            mobileKey={mobileKey}
            mobilePreview={value}
          >
            <ClinicalTextChunk
              value={value}
              start={chunk.start}
              end={chunk.end}
              onCommit={(next) => onChange({ ...draft, [field]: next })}
              ariaLabel={index > 0 ? `${ariaLabel} (continued)` : ariaLabel}
              placeholder={placeholder}
              readOnly={readOnly}
            />
          </Section>
        ),
      });
    });
  };

  addTextBlocks(
    "complaints",
    "Chief Complaints",
    "Chief complaints",
    "complaints",
    "Chief complaints",
  );
  addTextBlocks("history", "History", "Relevant history", "history");
  if (hasExam || !readOnly) {
    clinicalBlocks.push({
      key: "examination",
      height: 120,
      node: (
        <ExaminationBlock
          draft={draft}
          onChange={onChange}
          readOnly={readOnly}
        />
      ),
    });
  }
  addTextBlocks("diagnosis", "Diagnosis", "Diagnosis", "diagnosis");

  const investigationGroups =
    draft.investigations.length > 0
      ? Array.from(
          { length: Math.ceil(draft.investigations.length / 6) },
          (_, index) => ({
            start: index * 6,
            count: Math.min(
              6,
              draft.investigations.length - index * 6,
            ),
          }),
        )
      : [{ start: 0, count: 0 }];
  investigationGroups.forEach((group, index) => {
    clinicalBlocks.push({
      key: `investigations-${index}`,
      height: 34 + group.count * 20,
      node: (
        <InvestigationChunk
          draft={draft}
          onChange={onChange}
          start={group.start}
          count={group.count}
          readOnly={readOnly}
          showAdd={index === investigationGroups.length - 1}
          title={
            index > 0 ? "Investigation (continued)" : "Investigation"
          }
        />
      ),
    });
  });

  addTextBlocks(
    "clinicalNotes",
    "Instruction",
    "Instruction",
    "instructions",
    "Clinical instruction",
  );

  clinicalBlocks.push({
    key: "next-visit",
    height: 40,
    node: (
      <Section title="Next Visit" mobileKey="nextVisit">
        <DocumentInput
          type="date"
          value={draft.nextVisitDate}
          onChange={(value) => onChange({ ...draft, nextVisitDate: value })}
          label="Next visit date"
          readOnly={readOnly}
        />
      </Section>
    ),
  });

  const sideBySide =
    template === "DEFAULT" || template === "ELEGANT_COMPACT";
  const clinicalHeight = estimateClinicalHeight(draft);
  const pageCapacity = Math.max(280, Math.round(700 * capacityFactor));
  const firstCapacity = sideBySide
    ? pageCapacity
    : Math.max(180, pageCapacity - clinicalHeight);
  const chunks = paginateMedicines(
    draft.medicines,
    firstCapacity,
    pageCapacity,
    template,
  );
  const clinicalPages = paginateByHeight(clinicalBlocks, 760);
  const clinicalTotalHeight = clinicalBlocks.reduce(
    (total, block) => total + block.height,
    0,
  );
  const longClinical = clinicalTotalHeight > 760;
  const longMedicineChunks = longClinical
    ? paginateMedicines(draft.medicines, 760, 760, template)
    : [];
  const totalPageCount = longClinical
    ? clinicalPages.length + longMedicineChunks.length
    : chunks.length;

  useEffect(() => {
    const pages = pageRef.current?.querySelectorAll<HTMLElement>(
      "[data-a4-page]",
    );
    if (!pages) return;
    const overflowing = Array.from(pages).some(
      (page) => page.scrollHeight > 1128,
    );
    if (overflowing && capacityFactor > 0.35) {
      const timer = window.setTimeout(() => {
        setCapacityState((previous) => {
          const current =
            previous.key === capacityKey ? previous.factor : 1;
          return {
            key: capacityKey,
            factor: Math.max(
              0.35,
              Math.round((current - 0.07) * 100) / 100,
            ),
          };
        });
      }, 40);
      return () => window.clearTimeout(timer);
    }
  }, [capacityFactor, capacityKey, chunks, draft, template]);

  const renderMedicines = (
    items: EditorDraft["medicines"],
    start: number,
    showAdd: boolean,
  ) => (
    <MedicineSection
      draft={draft}
      onChange={onChange}
      readOnly={readOnly}
      medicines={items}
      startIndex={start}
      showAdd={showAdd}
    />
  );

  const renderBody = (
    items: EditorDraft["medicines"],
    start: number,
    pageIndex: number,
    totalPages: number,
  ) => {
    const includeClinical = pageIndex === 0;
    const includeFooter = pageIndex === totalPages - 1;
    const medicines = renderMedicines(
      items,
      start,
      includeFooter || items.length === 0,
    );

    if (template === "MODERN_CLINICAL") {
      return (
        <>
          {header}
          {patientBanner}
          {includeClinical && (
            <div className="mt-3">
              {clinicalSections.clinical}
            </div>
          )}
          {!includeClinical && (
            <p className="mt-3 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Prescription continued
            </p>
          )}
          <div className="mt-3">{medicines}</div>
          {includeFooter && footer}
        </>
      );
    }

    if (template === "MINIMAL_PROFESSIONAL") {
      return (
        <>
          {header}
          {patientBanner}
          <hr className="my-3 border-slate-100" />
          {medicines}
          {includeClinical && (
            <div className="mt-3">
              {clinicalSections.clinical}
            </div>
          )}
          {includeFooter && footer}
        </>
      );
    }

    if (template === "MODERN_MEDICAL") {
      return (
        <>
          {header}
          {patientBanner}
          {includeClinical && (
            <div className="mt-3">
              {clinicalSections.clinical}
            </div>
          )}
          {!includeClinical && (
            <p className="mt-3 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Prescription continued
            </p>
          )}
          <div className="mt-3">{medicines}</div>
          {includeFooter && footer}
        </>
      );
    }

    if (template === "ELEGANT_COMPACT") {
      return (
        <>
          {header}
          {patientBanner}
          <div className="mt-2 grid grid-cols-[32%_1fr] gap-x-4">
            <div className="border-r border-slate-100 pr-3">
              {includeClinical ? (
                <>
                  {clinicalSections.clinical}
                </>
              ) : (
                <Section title="Continued">
                  <p>Medicines continued from the previous page.</p>
                </Section>
              )}
            </div>
            <div>{medicines}</div>
          </div>
          {includeFooter && footer}
        </>
      );
    }

    return (
      <>
        {header}
        {patientBanner}
        <div className="mt-3 flex gap-5">
          <div className="w-[31%] border-r border-slate-100 pr-4">
            {includeClinical ? (
              <>
                {clinicalSections.clinical}
              </>
            ) : (
              <Section title="Continued">
                <p>Medicines continued from the previous page.</p>
              </Section>
            )}
          </div>
          <div className="w-[69%]">{medicines}</div>
        </div>
        {includeFooter && footer}
      </>
    );
  };

  const renderPage = (
    content: ReactNode,
    pageIndex: number,
    totalPages: number,
  ) => (
    <div
      key={pageIndex}
      data-a4-page
      className="relative min-h-[1123px] w-[794px] bg-white px-[56px] py-[56px] text-slate-800 shadow-[0_2px_18px_rgba(15,23,42,.18)]"
      style={
        {
          "--rx-accent": branding.colorTheme || "#0f8374",
          fontFamily:
            "'Outfit', 'Noto Sans Bengali', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        } as CSSProperties
      }
    >
      {branding.watermarkEnabled &&
        (branding.watermarkText || branding.watermarkUrl) && (
          <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden">
            {branding.watermarkUrl ? (
              <Image
                src={branding.watermarkUrl}
                alt=""
                width={320}
                height={320}
                unoptimized
                className="max-h-[55%] max-w-[55%] opacity-[0.07]"
              />
            ) : (
              <span className="rotate-[-24deg] whitespace-nowrap text-[60px] font-extrabold tracking-[6px] text-slate-900 opacity-[0.05]">
                {branding.watermarkText}
              </span>
            )}
          </div>
        )}
      <div className="relative z-10 flex min-h-[1011px] flex-col">
        {content}
      </div>
      <p className="absolute bottom-3 right-6 text-[8px] text-slate-400">
        Page {pageIndex + 1} of {totalPages}
      </p>
    </div>
  );

  return (
    <MobileEditContext.Provider
      value={{ isMobile, open: openMobileSection }}
    >
      <div
        ref={viewportRef}
        className={`w-full bg-slate-200/70 p-3 sm:p-6 ${isMobile ? "overflow-x-hidden" : "overflow-x-auto"}`}
      >
        <div
          style={
            isMobile && scaledHeight
              ? { height: `${scaledHeight}px`, overflow: "hidden" }
              : undefined
          }
        >
          <div
            ref={pageRef}
            className="mx-auto w-[794px] space-y-6"
            style={{
              transform: isMobile ? `scale(${scale})` : undefined,
              transformOrigin: "top left",
            }}
          >
            {longClinical ? (
              <>
                {clinicalPages.map((pageBlocks, pageIndex) =>
                  renderPage(
                    <>
                      {header}
                      {patientBanner}
                      <div className="mt-3 space-y-1">
                        {pageBlocks.map((block) => (
                          <div key={block.key}>{block.node}</div>
                        ))}
                      </div>
                      {pageIndex === totalPageCount - 1 && footer}
                    </>,
                    pageIndex,
                    totalPageCount,
                  ),
                )}
                {longMedicineChunks.map((chunk, index) => {
                  const pageIndex = clinicalPages.length + index;
                  const includeFooter = pageIndex === totalPageCount - 1;
                  return renderPage(
                    <>
                      {header}
                      {patientBanner}
                      <p className="mt-3 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Prescription continued
                      </p>
                      <div className="mt-2">
                        {renderMedicines(
                          chunk.items,
                          chunk.start,
                          includeFooter,
                        )}
                      </div>
                      {includeFooter && footer}
                    </>,
                    pageIndex,
                    totalPageCount,
                  );
                })}
              </>
            ) : (
              chunks.map((chunk, pageIndex) =>
                renderPage(
                  renderBody(
                    chunk.items,
                    chunk.start,
                    pageIndex,
                    chunks.length,
                  ),
                  pageIndex,
                  chunks.length,
                ),
              )
            )}
          </div>
        </div>
        {!isMobile && (
          <div className="mx-auto mt-2 w-[794px] text-right text-[10px] text-slate-500">
            {totalPageCount} A4 page{totalPageCount === 1 ? "" : "s"} ·
            final output is rendered by the canonical backend
          </div>
        )}
      </div>

      {isMobile && mobileSection && mobileDraft && (
        <MobileSectionSheet
          title={
            mobileSection === "nextVisit"
              ? "Next visit"
              : mobileSection.charAt(0).toUpperCase() + mobileSection.slice(1)
          }
          accentColor={branding.colorTheme || "#0f8374"}
          onClose={() => {
            setMobileSection(null);
            setMobileDraft(null);
          }}
          onApply={() => {
            onChange(mobileDraft);
            setMobileSection(null);
            setMobileDraft(null);
          }}
        >
          <MobileSectionEditor
            section={mobileSection}
            draft={mobileDraft}
            onChange={setMobileDraft}
          />
        </MobileSectionSheet>
      )}
    </MobileEditContext.Provider>
  );
}
