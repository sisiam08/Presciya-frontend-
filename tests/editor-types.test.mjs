import test from "node:test";
import assert from "node:assert/strict";
import {
  draftToPayload,
  emptyMedicine,
  emptyExam,
  emptyVitals,
  medicineToEditor,
  prescriptionToDraft,
} from "../src/components/prescription/editor/editor-types.ts";

const richMedicine = {
  id: "pm-1",
  medicineId: "med-1",
  brandName: "Napa",
  generic: "Paracetamol",
  strength: "500 mg",
  type: "Tablet",
  usageType: "DAILY",
  dosagePattern: "1+0+1+0",
  frequency: "1+0+1",
  frequencyMorning: 1,
  frequencyNoon: 0,
  frequencyNight: 1,
  frequencyEvening: 2,
  frequencyMidnight: 1,
  scheduleVersion: 2,
  dose: "1 tablet",
  intervalDays: 7,
  duration: "7 days",
  durationValue: 7,
  durationUnit: "day",
  quantity: 14,
  mealTiming: "AFTER_MEAL",
  specificDays: "Mon, Wed",
  applicationAmount: "Thin layer",
  applicationArea: "affected area",
  applicationFrequency: "twice daily",
  customScheduleJson: { day1: "1 dose", day2: "0" },
  instruction: "Take with water",
  notes: "Complete the course",
};

const richPrescription = {
  id: "rx-1",
  patientId: "patient-1",
  chamberId: "chamber-1",
  appointmentId: "appointment-1",
  complaints: "Fever",
  history: "Asthma",
  diagnosis: "Viral fever",
  clinicalNotes: "Drink water",
  advises: "Rest",
  nextVisitDate: "2026-12-20T00:00:00.000Z",
  examRespiratoryRate: "18",
  examLungs: "Clear",
  examHeart: "Normal",
  examAnaemia: "No",
  examCyanosis: "No",
  examOedema: "No",
  examDehydration: "No",
  examOthers: "None",
  investigations: [{ id: "inv-1", testName: "CBC", note: "Fasting" }],
  clinicalObservations: [
    {
      bloodPressure: "120/80",
      pulse: 80,
      temperature: 99.5,
      weight: 70,
      height: "170 cm",
      respiratoryRate: 18,
      notes: "Observation note",
    },
  ],
  medicines: [richMedicine],
  status: "DRAFT",
  language: "ENGLISH",
  template: "DEFAULT",
};

test("rich prescription maps into editor draft without losing fields", () => {
  const draft = prescriptionToDraft(richPrescription);
  assert.equal(draft.advises, "Rest");
  assert.equal(draft.clinicalNotes, "Drink water");
  assert.equal(draft.vitals.respiratoryRate, "18");
  assert.equal(draft.observationNotes, "Observation note");
  assert.equal(draft.medicines[0].medicineId, "med-1");
  assert.equal(draft.medicines[0].quantity, 14);
  assert.equal(draft.medicines[0].durationValue, 7);
  assert.equal(draft.medicines[0].frequencyMorning, 1);
  assert.deepEqual(draft.medicines[0].customScheduleJson, {
    day1: "1 dose",
    day2: "0",
  });
});

test("draft payload preserves every supported medicine field", () => {
  const draft = prescriptionToDraft(richPrescription);
  const payload = draftToPayload(draft, "DRAFT");
  const med = payload.medicines[0];

  assert.equal(med.medicineId, "med-1");
  assert.equal(med.brandName, "Napa");
  assert.equal(med.generic, "Paracetamol");
  assert.equal(med.strength, "500 mg");
  assert.equal(med.type, "Tablet");
  assert.equal(med.usageType, "DAILY");
  assert.equal(med.dosagePattern, "1+0+1+0");
  assert.equal(med.frequency, "1+0+1");
  assert.equal(med.frequencyMorning, 1);
  assert.equal(med.frequencyNoon, 0);
  assert.equal(med.frequencyNight, 1);
  assert.equal(med.frequencyEvening, 2);
  assert.equal(med.frequencyMidnight, 1);
  assert.equal(med.scheduleVersion, 2);
  assert.equal(med.dose, "1 tablet");
  assert.equal(med.intervalDays, 7);
  assert.equal(med.duration, "7 days");
  assert.equal(med.durationValue, 7);
  assert.equal(med.durationUnit, "day");
  assert.equal(med.quantity, 14);
  assert.equal(med.mealTiming, "AFTER_MEAL");
  assert.equal(med.specificDays, "Mon, Wed");
  assert.equal(med.applicationAmount, "Thin layer");
  assert.equal(med.applicationArea, "affected area");
  assert.equal(med.applicationFrequency, "twice daily");
  assert.deepEqual(med.customScheduleJson, { day1: "1 dose", day2: "0" });
  assert.equal(med.instruction, undefined);
  assert.equal(med.notes, "Complete the course - Take with water");

  assert.equal(payload.advises, undefined);
  assert.equal(payload.clinicalNotes, "Drink water");
  assert.equal(payload.respiratoryRate, 18);
  assert.equal(payload.observationNotes, undefined);
  assert.equal(payload.examLungs, "Clear");
  assert.equal(payload.investigations[0].testName, "CBC");
});

test("custom medicine keeps no fabricated catalog id", () => {
  const med = emptyMedicine(99);
  med.brandName = "Hand-written mixture";
  med.generic = "Custom";
  const payload = draftToPayload(
    {
      ...prescriptionToDraft(undefined),
      patientId: "patient-1",
      medicines: [med],
    },
    "DRAFT",
  );
  assert.equal(payload.medicines[0].medicineId, undefined);
  assert.equal(payload.medicines[0].brandName, "Hand-written mixture");
});

test("catalog selection id survives editor conversion", () => {
  const editor = medicineToEditor(
    { ...richMedicine, medicineId: "catalog-uuid" },
    0,
  );
  assert.equal(editor.medicineId, "catalog-uuid");
});

test("empty editor draft has stable structural defaults", () => {
  const draft = prescriptionToDraft(undefined);
  assert.equal(draft.patientId, "");
  assert.deepEqual(draft.exam, emptyExam());
  assert.deepEqual(draft.vitals, emptyVitals());
  assert.equal(draft.medicines.length, 0);
});

test("structured four-slot schedule renders morning/evening/night/mid-night", async () => {
  const { formatMedicineDosage, medicineToEditor } = await import(
    "../src/components/prescription/editor/editor-types.ts"
  );
  const editor = medicineToEditor(
    {
      ...richMedicine,
      scheduleVersion: 2,
      frequencyMorning: 1,
      frequencyEvening: 0,
      frequencyNight: 2,
      frequencyMidnight: 1,
    },
    0,
  );
  assert.equal(formatMedicineDosage(editor), "1+0+2+1");
  assert.equal(editor.frequencyMorning, 1);
  assert.equal(editor.frequencyEvening, 0);
  assert.equal(editor.frequencyNight, 2);
  assert.equal(editor.frequencyMidnight, 1);
});

test("legacy observation notes hydrate but are not resubmitted", () => {
  const draft = prescriptionToDraft(richPrescription);
  assert.equal(draft.observationNotes, "Observation note");
  const payload = draftToPayload(draft, "DRAFT");
  assert.equal(payload.observationNotes, undefined);
});

test("null optional medicine values hydrate without failing validation", () => {
  const editor = medicineToEditor(
    {
      ...richMedicine,
      intervalDays: null,
      quantity: null,
      frequencyMorning: null,
      frequencyNoon: null,
      frequencyNight: null,
      durationValue: null,
    },
    0,
  );
  assert.equal(editor.intervalDays, undefined);
  assert.equal(editor.quantity, undefined);
  assert.equal(editor.frequencyMorning, undefined);
  assert.equal(editor.durationValue, undefined);
  const payload = draftToPayload(
    {
      ...prescriptionToDraft(undefined),
      patientId: "patient-1",
      medicines: [editor],
    },
    "DRAFT",
  );
  assert.equal(payload.medicines[0].frequencyMorning, undefined);
  assert.equal(payload.medicines[0].quantity, undefined);
});

test("new medicine starts without a sample dosage pattern", async () => {
  const { formatMedicineDosage } = await import(
    "../src/components/prescription/editor/editor-types.ts"
  );
  const med = emptyMedicine(1);
  assert.equal(med.dosagePattern, "");
  assert.equal(med.scheduleVersion, 2);
  assert.equal(formatMedicineDosage(med), "1+1+1");
  assert.equal(med.frequencyMorning, 1);
  assert.equal(med.frequencyEvening, 1);
  assert.equal(med.frequencyNight, 1);
  assert.equal(med.frequencyMidnight, 0);
});

test("legacy noon schedule retains its original three slots", async () => {
  const { formatMedicineDosage } = await import(
    "../src/components/prescription/editor/editor-types.ts"
  );
  const editor = medicineToEditor(
    {
      ...richMedicine,
      scheduleVersion: 1,
      frequencyMorning: 1,
      frequencyNoon: 1,
      frequencyNight: 0,
      frequencyEvening: null,
      frequencyMidnight: null,
    },
    0,
  );
  assert.equal(editor.scheduleVersion, 1);
  assert.equal(formatMedicineDosage(editor), "1+1");
  const payload = draftToPayload(
    {
      ...prescriptionToDraft(undefined),
      patientId: "patient-1",
      medicines: [editor],
    },
    "DRAFT",
  );
  assert.equal(payload.medicines[0].frequencyNoon, 1);
  assert.equal(payload.medicines[0].scheduleVersion, 1);
});

test("zero values stay empty and explicit zero is preserved", async () => {
  const { formatMedicineDosage } = await import(
    "../src/components/prescription/editor/editor-types.ts"
  );
  const editor = medicineToEditor(
    {
      ...richMedicine,
      scheduleVersion: 2,
      frequencyMorning: 0,
      frequencyEvening: 0,
      frequencyNight: 0,
      frequencyMidnight: 0,
    },
    0,
  );
  assert.equal(editor.frequencyMorning, 0);
  assert.equal(editor.frequencyEvening, 0);
  assert.equal(formatMedicineDosage(editor), "");
  const payload = draftToPayload(
    {
      ...prescriptionToDraft(undefined),
      patientId: "patient-1",
      medicines: [editor],
    },
    "DRAFT",
  );
  assert.equal(payload.medicines[0].frequencyMorning, 0);
  assert.equal(payload.medicines[0].frequencyEvening, 0);
});

test("legacy note and instruction consolidate into one visible field", () => {
  const draft = prescriptionToDraft(richPrescription);
  assert.equal(
    draft.medicines[0].notes,
    "Complete the course - Take with water",
  );
  assert.equal(draft.medicines[0].instruction, "");
});
