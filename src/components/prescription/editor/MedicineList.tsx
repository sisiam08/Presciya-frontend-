"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import {
  EditorMedicine,
  formatMedicineDuration,
  formatMedicineDosage,
} from "./editor-types";
import MedicineSearchPopover, {
  type MedicineSuggestion,
} from "./MedicineSearchPopover";
import MedicineFieldPopover from "./MedicineFieldPopover";

interface MedicineListProps {
  medicines: EditorMedicine[];
  onChange: (index: number, patch: Partial<EditorMedicine>) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
  onMove: (index: number, direction: -1 | 1) => void;
  readOnly?: boolean;
  startIndex?: number;
  showAdd?: boolean;
}

function MedicineRow({
  medicine,
  index,
  total,
  onChange,
  onRemove,
  onMove,
  readOnly,
  displayIndex,
}: {
  medicine: EditorMedicine;
  index: number;
  total: number;
  onChange: (patch: Partial<EditorMedicine>) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  readOnly: boolean;
  displayIndex: number;
}) {
  const detailsRef = useRef<HTMLButtonElement>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);

  const selectMedicine = (item: MedicineSuggestion) => {
    onChange({
      medicineId: item.id,
      brandName: item.brandName || "",
      generic: item.generic || "",
      strength: item.strength || "",
      type: item.dosageForm || item.type || "Tablet",
    });
  };

  const openDetails = () => {
    if (!detailsRef.current) return;
    setAnchorRect(detailsRef.current.getBoundingClientRect());
    setDetailsOpen(true);
  };

  const hasMedicine = Boolean(medicine.brandName.trim());
  const schedule = formatMedicineDosage(medicine);
  const mealLabel = medicine.mealTiming
    ? medicine.mealTiming.replace(/_/g, " ").toLowerCase()
    : "";

  return (
    <div className="group relative border-b border-slate-100 py-1.5 last:border-0">
      <div className="flex items-start gap-1.5">
        <span className="w-4 shrink-0 pt-0.5 text-right text-[10px] font-semibold text-slate-400">
          {displayIndex}.
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-1">
            <div className="min-w-0 flex-1">
              <MedicineSearchPopover
                value={medicine.brandName}
                onBrandChange={(value) => onChange({ brandName: value })}
                onSelect={selectMedicine}
                disabled={readOnly}
                ariaLabel={`Medicine ${displayIndex} brand`}
              />
              {hasMedicine && (
                <div className="pl-5 text-[10px] leading-snug text-slate-500">
                  {[medicine.generic, medicine.strength, medicine.type]
                    .filter(Boolean)
                    .join(" - ")}
                </div>
              )}
            </div>
            {!readOnly && (
              <div className="flex shrink-0 items-center opacity-40 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <button
                  type="button"
                  onClick={() => onMove(-1)}
                  disabled={index === 0}
                  aria-label={`Move medicine ${displayIndex} up`}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onMove(1)}
                  disabled={index === total - 1}
                  aria-label={`Move medicine ${displayIndex} down`}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  ref={detailsRef}
                  type="button"
                  onClick={openDetails}
                  aria-label={`Edit medicine ${displayIndex} details`}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <Settings2 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={onRemove}
                  aria-label={`Remove medicine ${displayIndex}`}
                  className="rounded p-0.5 text-rose-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>

          {hasMedicine && (
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pl-5 text-[11px] text-slate-700">
            {schedule && <span className="font-semibold">{schedule}</span>}
            {formatMedicineDuration(medicine) && (
              <span>{formatMedicineDuration(medicine)}</span>
            )}
            {medicine.usageType === "DAILY" && mealLabel && (
              <span className="text-slate-500">{mealLabel}</span>
            )}
          </div>
          )}
          {hasMedicine && medicine.notes && (
            <p className="pl-5 text-[10px] font-medium text-emerald-700">
              {medicine.notes}
            </p>
          )}
        </div>
      </div>

      {detailsOpen && anchorRect && (
        <MedicineFieldPopover
          medicine={medicine}
          anchorRect={anchorRect}
          onChange={onChange}
          onClose={() => setDetailsOpen(false)}
        />
      )}
    </div>
  );
}

export default function MedicineList({
  medicines,
  onChange,
  onRemove,
  onAdd,
  onMove,
  readOnly = false,
  startIndex = 0,
  showAdd = true,
}: MedicineListProps) {
  return (
    <div>
      {medicines.length === 0 ? (
        <div className="rounded border border-dashed border-slate-200 px-2 py-3 text-center text-[10px] text-slate-500">
          No medicines added.
          {!readOnly && (
            <button
              type="button"
              onClick={onAdd}
              className="ml-1 font-semibold text-[var(--rx-accent)] hover:underline"
            >
              Add the first medicine
            </button>
          )}
        </div>
      ) : (
        medicines.map((medicine, index) => (
          <MedicineRow
            key={medicine._key}
            medicine={medicine}
            index={index}
            total={medicines.length}
            displayIndex={startIndex + index + 1}
            onChange={(patch) => onChange(index, patch)}
            onRemove={() => onRemove(index)}
            onMove={(direction) => onMove(index, direction)}
            readOnly={readOnly}
          />
        ))
      )}

      {!readOnly && showAdd && medicines.length > 0 && (
        <button
          type="button"
          onClick={onAdd}
          className="mt-1 inline-flex items-center gap-1 rounded px-1 py-0.5 text-[10px] font-semibold text-[var(--rx-accent)] hover:bg-slate-50"
        >
          <Plus className="h-3 w-3" /> Add medicine
        </button>
      )}
    </div>
  );
}

