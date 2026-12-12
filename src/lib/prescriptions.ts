import { Prescription } from "@/types";

const patternFrom = (values: Array<number | null | undefined>) => {
  if (!values.some((value) => value != null && value !== 0)) return "";
  const parts = values.map((value) => String(value ?? 0));
  while (parts.length > 1 && Number(parts[parts.length - 1]) === 0) {
    parts.pop();
  }
  return parts.join("+");
};

export const medicineSchedule = (med: Record<string, unknown>): string => {
  if (Number(med.scheduleVersion ?? 1) >= 2) {
    return patternFrom([
      med.frequencyMorning as number | null | undefined,
      med.frequencyEvening as number | null | undefined,
      med.frequencyNight as number | null | undefined,
      med.frequencyMidnight as number | null | undefined,
    ]);
  }
  return (
    patternFrom([med.frequencyMorning, med.frequencyNoon, med.frequencyNight] as Array<number | null | undefined>) ||
    patternFrom([med.morning, med.noon, med.night] as Array<number | null | undefined>) ||
    String(med.dosagePattern || med.frequency || "").trim()
  );
};


export const normalizePrescription = (p: any): Prescription => ({
  ...p,
  medicines: (p?.prescriptionMedicines ?? p?.medicines ?? []).map((m: any) => ({
    ...m,
    brandName: m.brandName ?? m.snapshotBrandName,
    generic: m.generic ?? m.snapshotGeneric,
    strength: m.strength ?? m.snapshotStrength,
    type: m.type ?? m.snapshotType,
    frequency: medicineSchedule(m) || undefined,
  })),
});

export const normalizePrescriptions = (list: any[]): Prescription[] =>
  (list || []).map(normalizePrescription);
