import type {
  Patient,
  Prescription,
  PrescriptionDesignTemplate,
  PrescriptionLanguage,
  PrescriptionMedicine,
} from "@/types";

export type PrescriptionMode = "PERSONAL" | "CHAMBER";

export type MedicineUsageType = "DAILY" | "TOPICAL" | "WEEKLY" | "CUSTOM";

export type MealTimingValue =
  | "BEFORE_MEAL"
  | "AFTER_MEAL"
  | "WITH_MEAL"
  | "AFTER_FULL_MEAL"
  | "EMPTY_STOMACH"
  | "ANYTIME";

export interface EditorMedicine {
  _key: number;
  id?: string;
  medicineId?: string;
  brandName: string;
  generic: string;
  strength: string;
  type: string;
  usageType: MedicineUsageType;
  dosagePattern: string;
  frequency: string;
  frequencyMorning?: number;
  frequencyNoon?: number;
  frequencyNight?: number;
  frequencyEvening?: number;
  frequencyMidnight?: number;
  scheduleVersion: number;
  dose: string;
  intervalDays?: number;
  duration: string;
  durationValue?: number;
  durationUnit?: "day" | "week" | "month";
  quantity?: number;
  mealTiming: MealTimingValue;
  specificDays: string;
  applicationAmount: string;
  applicationArea: string;
  applicationFrequency: string;
  customScheduleJson?: Record<string, unknown>;
  customScheduleText: string;
  instruction: string;
  notes: string;
}

export interface EditorInvestigation {
  _key: number;
  id?: string;
  testName: string;
  note: string;
}

export interface EditorVitals {
  bloodPressure: string;
  pulse: string;
  temperature: string;
  weight: string;
  height: string;
  respiratoryRate: string;
}

export interface EditorExam {
  examHeart: string;
  examLungs: string;
  examBowel: string;
  examBladder: string;
  examSpo2: string;
  examSystemic: string;
  examOthers: string;
}

export interface EditorDraft {
  patientId: string;
  chamberId: string;
  appointmentId: string;
  complaints: string;
  history: string;
  diagnosis: string;
  clinicalNotes: string;
  advises: string;
  nextVisitDate: string;
  vitals: EditorVitals;
  observationNotes: string;
  exam: EditorExam;
  investigations: EditorInvestigation[];
  medicines: EditorMedicine[];
  language?: PrescriptionLanguage;
  template?: PrescriptionDesignTemplate;
}

export const EXAM_KEYS = [
  "examHeart",
  "examLungs",
  "examBowel",
  "examBladder",
  "examSpo2",
  "examSystemic",
  "examOthers",
] as const;

export const MEAL_TIMINGS: Array<{
  value: MealTimingValue;
  label: string;
}> = [
  { value: "BEFORE_MEAL", label: "Before meal" },
  { value: "AFTER_MEAL", label: "After meal" },
  { value: "WITH_MEAL", label: "With meal" },
  { value: "AFTER_FULL_MEAL", label: "After full meal" },
  { value: "EMPTY_STOMACH", label: "Empty stomach" },
  { value: "ANYTIME", label: "Anytime" },
];

export const emptyExam = (): EditorExam => ({
  examHeart: "",
  examLungs: "",
  examBowel: "",
  examBladder: "",
  examSpo2: "",
  examSystemic: "",
  examOthers: "",
});

export const emptyVitals = (): EditorVitals => ({
  bloodPressure: "",
  pulse: "",
  temperature: "",
  weight: "",
  height: "",
  respiratoryRate: "",
});

export const emptyMedicine = (key: number): EditorMedicine => ({
  _key: key,
  brandName: "",
  generic: "",
  strength: "",
  type: "Tablet",
  usageType: "DAILY",
  dosagePattern: "",
  frequency: "",
  frequencyMorning: 1,
  frequencyEvening: 1,
  frequencyNight: 1,
  frequencyMidnight: 0,
  scheduleVersion: 2,
  dose: "",
  duration: "7 days",
  durationUnit: "day",
  durationValue: 7,
  mealTiming: "AFTER_MEAL",
  specificDays: "",
  applicationAmount: "",
  applicationArea: "",
  applicationFrequency: "",
  customScheduleText: "",
  instruction: "",
  notes: "",
});

const asString = (value: unknown) =>
  value === undefined || value === null ? "" : String(value);

const asNumberOrUndefined = (value: unknown): number | undefined => {
  if (value === undefined || value === null || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const normalizeMealTiming = (value: unknown): MealTimingValue => {
  const allowed = MEAL_TIMINGS.map((m) => m.value) as string[];
  return allowed.includes(String(value))
    ? (String(value) as MealTimingValue)
    : "AFTER_MEAL";
};

const normalizeUsage = (value: unknown): MedicineUsageType => {
  const allowed: MedicineUsageType[] = ["DAILY", "TOPICAL", "WEEKLY", "CUSTOM"];
  return allowed.includes(value as MedicineUsageType)
    ? (value as MedicineUsageType)
    : "DAILY";
};

const splitDosagePattern = (pattern: string) =>
  pattern
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean);

const schedulePattern = (values: Array<number | undefined>) => {
  if (!values.some((value) => value !== undefined && value !== 0)) return "";

  const parts = values.map((value) => String(value ?? 0));
  while (parts.length > 1 && Number(parts[parts.length - 1]) === 0) {
    parts.pop();
  }
  return parts.join("+");
};

const structuredDosagePattern = (med: {
  frequencyMorning?: number;
  frequencyNoon?: number;
  frequencyNight?: number;
  frequencyEvening?: number;
  frequencyMidnight?: number;
  scheduleVersion?: number;
}) => {
  if ((med.scheduleVersion ?? 1) >= 2) {
    return schedulePattern([
      med.frequencyMorning,
      med.frequencyEvening,
      med.frequencyNight,
      med.frequencyMidnight,
    ]);
  }
  return schedulePattern([
    med.frequencyMorning,
    med.frequencyNoon,
    med.frequencyNight,
  ]);
};

export const medicineToEditor = (
  med: PrescriptionMedicine,
  key: number,
): EditorMedicine => {
  const instructions = [med.notes, med.instruction]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))
    .filter((value, index, values) => values.indexOf(value) === index);

  return {
    _key: key,
    id: med.id,
    medicineId: med.medicineId,
    brandName: med.brandName || "",
    generic: med.generic || "",
    strength: med.strength || "",
    type: med.type || "Tablet",
    usageType: normalizeUsage(med.usageType),
    dosagePattern: med.dosagePattern || "",
    frequency: med.frequency || "",
    frequencyMorning: asNumberOrUndefined(med.frequencyMorning),
    frequencyNoon: asNumberOrUndefined(med.frequencyNoon),
    frequencyNight: asNumberOrUndefined(med.frequencyNight),
    frequencyEvening: asNumberOrUndefined(med.frequencyEvening),
    frequencyMidnight: asNumberOrUndefined(med.frequencyMidnight),
    scheduleVersion: med.scheduleVersion ?? 1,
    dose: med.dose || "",
    intervalDays: asNumberOrUndefined(med.intervalDays),
    duration: med.duration || "7 days",
    durationValue: asNumberOrUndefined(med.durationValue),
    durationUnit:
      med.durationUnit === "day" ||
      med.durationUnit === "week" ||
      med.durationUnit === "month"
        ? med.durationUnit
        : undefined,
    quantity: asNumberOrUndefined(med.quantity),
    mealTiming: normalizeMealTiming(med.mealTiming),
    specificDays:
      typeof med.specificDays === "string"
        ? med.specificDays
        : Array.isArray(med.specificDays)
          ? med.specificDays.join(", ")
          : "",
    applicationAmount: med.applicationAmount || "",
    applicationArea: med.applicationArea || "",
    applicationFrequency: med.applicationFrequency || "",
    customScheduleJson: med.customScheduleJson,
    customScheduleText:
      med.customScheduleJson && typeof med.customScheduleJson === "object"
        ? Object.entries(med.customScheduleJson)
            .map(([k, v]) => `${k}: ${String(v)}`)
            .join(", ")
        : "",
    instruction: "",
    notes: instructions.join(" - "),
  };
};

export const prescriptionToDraft = (
  prescription?: Prescription | null,
): EditorDraft => {
  const observation = prescription?.clinicalObservations?.[0];
  return {
    patientId: prescription?.patientId || "",
    chamberId: prescription?.chamberId || "",
    appointmentId: prescription?.appointmentId || "",
    complaints: prescription?.complaints || "",
    history: prescription?.history || "",
    diagnosis: prescription?.diagnosis || "",
    clinicalNotes: prescription?.clinicalNotes || "",
    advises: prescription?.advises || "",
    nextVisitDate: prescription?.nextVisitDate
      ? String(prescription.nextVisitDate).slice(0, 10)
      : "",
    vitals: {
      bloodPressure: observation?.bloodPressure || "",
      pulse: asString(observation?.pulse),
      temperature: asString(observation?.temperature),
      weight: asString(observation?.weight),
      height: observation?.height || "",
      respiratoryRate: asString(observation?.respiratoryRate),
    },
    observationNotes: observation?.notes || "",
    exam: {
      ...emptyExam(),
      ...Object.fromEntries(
        EXAM_KEYS.filter((key) => prescription?.[key]).map((key) => [
          key,
          asString(prescription?.[key]),
        ]),
      ),
    },
    investigations: (prescription?.investigations || []).map((inv, index) => ({
      _key: index,
      id: inv.id,
      testName: inv.testName || "",
      note: inv.note || "",
    })),
    medicines: prescription?.medicines?.length
      ? prescription.medicines.map((m, index) => medicineToEditor(m, index))
      : [],
    language: prescription?.language,
    template: prescription?.template,
  };
};

const medicineToPayload = (med: EditorMedicine) => {
  const serializedSchedule =
    med.customScheduleJson && typeof med.customScheduleJson === "object"
      ? Object.entries(med.customScheduleJson)
          .map(([k, v]) => `${k}: ${String(v)}`)
          .join(", ")
      : "";
  const scheduleText = med.customScheduleText.trim();
  const customScheduleJson =
    med.usageType === "CUSTOM" && scheduleText && scheduleText !== serializedSchedule
      ? { schedule: scheduleText }
      : med.customScheduleJson;

  return {
    medicineId: med.medicineId || undefined,
    brandName: med.brandName.trim(),
    generic: med.generic.trim() || med.brandName.trim(),
    strength: med.strength.trim() || undefined,
    type: med.type.trim() || "Tablet",
    usageType: med.usageType,
    dosagePattern: med.dosagePattern.trim() || undefined,
    frequency: med.frequency.trim() || undefined,
    frequencyMorning: med.frequencyMorning ?? undefined,
    frequencyNoon: med.frequencyNoon ?? undefined,
    frequencyNight: med.frequencyNight ?? undefined,
    frequencyEvening: med.frequencyEvening ?? undefined,
    frequencyMidnight: med.frequencyMidnight ?? undefined,
    scheduleVersion: med.scheduleVersion,
    dose: med.dose.trim() || undefined,
    intervalDays: med.intervalDays ?? undefined,
    duration: formatMedicineDuration(med) || "7 days",
    durationValue: med.durationValue ?? undefined,
    durationUnit: med.durationUnit ?? undefined,
    quantity: med.quantity ?? undefined,
    mealTiming: med.usageType === "DAILY" ? med.mealTiming : undefined,
    specificDays: med.specificDays.trim() || undefined,
    applicationAmount: med.applicationAmount.trim() || undefined,
    applicationArea: med.applicationArea.trim() || undefined,
    applicationFrequency: med.applicationFrequency.trim() || undefined,
    customScheduleJson: customScheduleJson || undefined,
    instruction: undefined,
    notes: med.notes.trim() || undefined,
  };
};

export const draftToPayload = (
  draft: EditorDraft,
  status: "DRAFT" | "FINALIZED" = "DRAFT",
) => ({
  patientId: draft.patientId,
  chamberId: draft.chamberId || undefined,
  appointmentId: draft.appointmentId || undefined,
  complaints: draft.complaints.trim() || undefined,
  diagnosis: draft.diagnosis.trim() || undefined,
  clinicalNotes: draft.clinicalNotes.trim() || undefined,
  nextVisitDate: draft.nextVisitDate || undefined,
  history: draft.history.trim() || undefined,
  ...Object.fromEntries(
    EXAM_KEYS.map((key) => [key, draft.exam[key]?.trim() || undefined]),
  ),
  investigations: draft.investigations
    .filter((inv) => inv.testName.trim())
    .map((inv) => ({
      testName: inv.testName.trim(),
      note: inv.note.trim() || undefined,
    })),
  status,
  bloodPressure: draft.vitals.bloodPressure.trim() || undefined,
  pulse: draft.vitals.pulse.trim() || undefined,
  temperature: draft.vitals.temperature.trim() || undefined,
  respiratoryRate: asNumberOrUndefined(draft.vitals.respiratoryRate),
  language: draft.language,
  template: draft.template,
  medicines: draft.medicines
    .filter((med) => med.brandName.trim())
    .map(medicineToPayload),
});

export const formatMedicineDuration = (med: EditorMedicine): string => {
  if (med.durationValue != null && med.durationUnit) {
    return `${med.durationValue} ${
      med.durationUnit
    }${med.durationValue === 1 ? "" : "s"}`;
  }
  return med.duration.trim();
};

export const dosageParts = (pattern: string) => {
  const parts = splitDosagePattern(pattern);
  while (parts.length < 4) parts.push("0");
  return parts.slice(0, 4);
};

export const formatMedicineDosage = (med: EditorMedicine): string => {
  if (med.usageType === "WEEKLY") {
    return [
      med.dose.trim(),
      med.intervalDays ? `every ${med.intervalDays} days` : "",
    ]
      .filter(Boolean)
      .join(" - ");
  }
  if (med.usageType === "TOPICAL") {
    return [
      med.applicationAmount.trim(),
      med.applicationArea.trim() ? `to ${med.applicationArea.trim()}` : "",
      med.applicationFrequency.trim(),
      med.specificDays.trim(),
      med.intervalDays ? `every ${med.intervalDays} days` : "",
    ]
      .filter(Boolean)
      .join(" - ");
  }
  if (med.usageType === "CUSTOM") {
    return med.customScheduleText.trim() || med.notes.trim();
  }

  const structured = structuredDosagePattern(med);
  if (structured) return structured;
  if (med.scheduleVersion >= 2) return "";
  return (med.dosagePattern || med.frequency).trim();
};

export const patientSummary = (patient: Patient | null | undefined) =>
  patient
    ? [
        patient.name,
        patient.age ? `${patient.age} yrs` : "",
        patient.gender,
        patient.phone,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
