"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  EditorMedicine,
  MEAL_TIMINGS,
  MedicineUsageType,
} from "./editor-types";

interface MedicineFieldPopoverProps {
  medicine: EditorMedicine;
  anchorRect: DOMRect;
  onChange: (patch: Partial<EditorMedicine>) => void;
  onClose: () => void;
}

const inputClass =
  "h-8 w-full rounded border border-slate-200 bg-white px-2 text-xs text-slate-900 outline-none [color-scheme:light] focus:border-[var(--rx-accent)] focus:ring-1 focus:ring-[var(--rx-accent)]/20";

const labelClass =
  "mb-0.5 block text-[9px] font-semibold uppercase tracking-wide text-slate-500";

export default function MedicineFieldPopover({
  medicine,
  anchorRect,
  onChange,
  onClose,
}: MedicineFieldPopoverProps) {
  const isMobile = useIsMobile();
  const [form, setForm] = useState<EditorMedicine>(medicine);
  // Latest committed form and the value captured when the dialog opened.
  // Edits write through to the parent Rx editor immediately, so the main
  // prescription updates in real time; Cancel restores the original value.
  const formRef = useRef<EditorMedicine>(form);
  const originalRef = useRef<EditorMedicine>(medicine);
  if (typeof document === "undefined") return null;

  const update = (patch: Partial<EditorMedicine>) => {
    const next = { ...formRef.current, ...patch };
    formRef.current = next;
    setForm(next);
    onChange(next);
  };

  const cancel = () => {
    onChange(originalRef.current);
    onClose();
  };

  const apply = () => {
    onChange(formRef.current);
    onClose();
  };

  const usage = form.usageType;
  const isLegacySchedule = form.scheduleVersion < 2;
  const legacySchedule = [
    form.frequencyMorning != null
      ? `Morning ${form.frequencyMorning}`
      : "",
    form.frequencyNoon != null ? `Noon ${form.frequencyNoon}` : "",
    form.frequencyNight != null ? `Night ${form.frequencyNight}` : "",
  ]
    .filter(Boolean)
    .join(" / ");

  const parseSlot = (value: string) =>
    value === "" ? undefined : Number(value);

  const updateSchedule = (patch: Partial<EditorMedicine>) =>
    update({
      ...patch,
      scheduleVersion: 2,
      frequencyNoon: undefined,
      dosagePattern: "",
      frequency: "",
    });

  return createPortal(
    <div
      style={
        isMobile
          ? {
              position: "fixed",
              left: 0,
              right: 0,
              bottom: 0,
              top: "auto",
              zIndex: 600,
              width: "100%",
              maxHeight: "88dvh",
              borderRadius: "16px 16px 0 0",
              paddingBottom: "env(safe-area-inset-bottom)",
            }
          : {
              position: "fixed",
              top: Math.min(anchorRect.top, window.innerHeight - 560),
              left: Math.max(
                12,
                Math.min(anchorRect.left, window.innerWidth - 460),
              ),
              zIndex: 600,
              width: 430,
            }
      }
      className="max-h-[80vh] overflow-y-auto rounded-lg border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl"
      role="dialog"
      aria-modal="true"
      aria-label="Medicine details"
    >
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold">Medicine details</h3>
          <p className="text-[10px] text-slate-500">
            Structured order data; advanced fields stay hidden on the page.
          </p>
        </div>
        <button
          type="button"
          onClick={cancel}
          aria-label="Close medicine details"
          className="rounded p-1 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2">
          <label className={labelClass}>Brand name</label>
          <input
            aria-label="Brand name"
            className={inputClass}
            value={form.brandName}
            onChange={(event) => update({ brandName: event.target.value })}
          />
        </div>
        <div>
          <label className={labelClass}>Generic</label>
          <input
            aria-label="Generic"
            className={inputClass}
            value={form.generic}
            onChange={(event) => update({ generic: event.target.value })}
          />
        </div>
        <div>
          <label className={labelClass}>Strength</label>
          <input
            aria-label="Strength"
            className={inputClass}
            value={form.strength}
            onChange={(event) => update({ strength: event.target.value })}
          />
        </div>
        <div>
          <label className={labelClass}>Dosage form / type</label>
          <input
            aria-label="Dosage form"
            className={inputClass}
            value={form.type}
            onChange={(event) => update({ type: event.target.value })}
          />
        </div>
        <div>
          <label className={labelClass}>Schedule type</label>
          <select
            aria-label="Schedule type"
            className={inputClass}
            value={usage}
            onChange={(event) =>
              update({ usageType: event.target.value as MedicineUsageType })
            }
          >
            <option value="DAILY">Daily / oral</option>
            <option value="WEEKLY">Weekly / interval</option>
            <option value="TOPICAL">Topical</option>
            <option value="CUSTOM">Custom</option>
          </select>
        </div>

        {usage === "DAILY" && (
          <>

            <div>
              <label className={labelClass}>Meal timing</label>
              <select
                aria-label="Meal timing"
                className={inputClass}
                value={form.mealTiming}
                onChange={(event) =>
                  update({
                    mealTiming: event.target.value as EditorMedicine["mealTiming"],
                  })
                }
              >
                {MEAL_TIMINGS.map((meal) => (
                  <option key={meal.value} value={meal.value}>
                    {meal.label}
                  </option>
                ))}
              </select>
            </div>
            {isLegacySchedule && legacySchedule && (
              <div className="col-span-2 rounded border border-amber-200 bg-amber-50 px-2 py-1.5 text-[10px] text-amber-800">
                Legacy schedule preserved: {legacySchedule}. Enter any new slot
                below to replace it with Morning / Evening / Night / Mid-Night.
              </div>
            )}
            <div className="col-span-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div>
                <label className={labelClass}>Morning</label>
                <input
                  type="number"
                  min={0}
                  aria-label="Morning"
                  className={inputClass}
                  value={
                    isLegacySchedule ? "" : form.frequencyMorning ?? ""
                  }
                  onChange={(event) =>
                    updateSchedule({
                      frequencyMorning: parseSlot(event.target.value),
                    })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Evening</label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  aria-label="Evening"
                  value={
                    isLegacySchedule ? "" : form.frequencyEvening ?? ""
                  }
                  onChange={(event) =>
                    updateSchedule({
                      frequencyEvening: parseSlot(event.target.value),
                    })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Night</label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  aria-label="Night"
                  value={isLegacySchedule ? "" : form.frequencyNight ?? ""}
                  onChange={(event) =>
                    updateSchedule({
                      frequencyNight: parseSlot(event.target.value),
                    })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Mid-Night</label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  aria-label="Mid-Night"
                  value={
                    isLegacySchedule ? "" : form.frequencyMidnight ?? ""
                  }
                  onChange={(event) =>
                    updateSchedule({
                      frequencyMidnight: parseSlot(event.target.value),
                    })
                  }
                />
              </div>
            </div>
          </>
        )}

        {usage === "WEEKLY" && (
          <>
            <div>
              <label className={labelClass}>Dose</label>
              <input
                className={inputClass}
                value={form.dose}
                onChange={(event) => update({ dose: event.target.value })}
                placeholder="Apply once"
              />
            </div>
            <div>
              <label className={labelClass}>Interval (days)</label>
              <input
                type="number"
                min={1}
                className={inputClass}
                value={form.intervalDays ?? ""}
                onChange={(event) =>
                  update({
                    intervalDays:
                      event.target.value === ""
                        ? undefined
                        : Number(event.target.value),
                  })
                }
              />
            </div>
          </>
        )}

        {usage === "TOPICAL" && (
          <>
            <div>
              <label className={labelClass}>Application amount</label>
              <input
                className={inputClass}
                value={form.applicationAmount}
                onChange={(event) =>
                  update({ applicationAmount: event.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass}>Application area</label>
              <input
                className={inputClass}
                value={form.applicationArea}
                onChange={(event) =>
                  update({ applicationArea: event.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass}>Application frequency</label>
              <input
                className={inputClass}
                value={form.applicationFrequency}
                onChange={(event) =>
                  update({ applicationFrequency: event.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass}>Specific days</label>
              <input
                className={inputClass}
                value={form.specificDays}
                onChange={(event) =>
                  update({ specificDays: event.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass}>Interval (days)</label>
              <input
                type="number"
                min={1}
                className={inputClass}
                value={form.intervalDays ?? ""}
                onChange={(event) =>
                  update({
                    intervalDays:
                      event.target.value === ""
                        ? undefined
                        : Number(event.target.value),
                  })
                }
              />
            </div>
          </>
        )}

        {usage === "CUSTOM" && (
          <div className="col-span-2">
            <label className={labelClass}>Custom schedule</label>
            <textarea
              className="min-h-16 w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-[var(--rx-accent)] focus:ring-1 focus:ring-[var(--rx-accent)]/20"
              value={form.customScheduleText}
              onChange={(event) =>
                update({ customScheduleText: event.target.value })
              }
              placeholder="Day 1: 1 dose, Day 2: 1 dose, Day 3: none"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelClass}>Duration</label>
            <input
              type="number"
              min={0}
              aria-label="Duration"
              className={inputClass}
              value={form.durationValue ?? ""}
              onChange={(event) =>
                update({
                  durationValue:
                    event.target.value === ""
                      ? undefined
                      : Number(event.target.value),
                })
              }
            />
          </div>
          <div>
            <label className={labelClass}>Unit</label>
            <select
              aria-label="Duration unit"
              className={inputClass}
              value={form.durationUnit ?? ""}
              onChange={(event) =>
                update({
                  durationUnit:
                    event.target.value === ""
                      ? undefined
                      : (event.target.value as EditorMedicine["durationUnit"]),
                })
              }
            >
              <option value="">—</option>
              <option value="day">day</option>
              <option value="week">week</option>
              <option value="month">month</option>
            </select>
          </div>
        </div>
        <div className="col-span-2">
          <label className={labelClass}>Special Instructions</label>
          <input
            aria-label="Special Instructions"
            className={inputClass}
            value={form.notes}
            onChange={(event) => update({ notes: event.target.value })}
            placeholder="e.g. Take with plenty of water"
          />
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2 border-t border-slate-200 bg-white pt-3">
        <button
          type="button"
          onClick={cancel}
          className="h-8 rounded border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={apply}
          className="h-8 rounded bg-[var(--rx-accent)] px-3 text-xs font-semibold text-white hover:opacity-90"
        >
          Apply changes
        </button>
      </div>
    </div>,
    document.body,
  );
}
