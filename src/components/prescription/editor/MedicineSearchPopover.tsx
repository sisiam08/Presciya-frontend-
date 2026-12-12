"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Search } from "lucide-react";
import type { AxiosError } from "axios";
import { apiClient } from "@/lib/api-client";
import { API_ROUTES } from "@/lib/constants";

export interface MedicineSuggestion {
  id: string;
  brandName: string;
  generic?: string;
  strength?: string;
  type?: string;
  dosageForm?: string;
  manufacturer?: string;
}

interface MedicineSearchPopoverProps {
  value: string;
  onBrandChange: (value: string) => void;
  onSelect: (medicine: MedicineSuggestion) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

export default function MedicineSearchPopover({
  value,
  onBrandChange,
  onSelect,
  disabled = false,
  ariaLabel = "Medicine brand",
}: MedicineSearchPopoverProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<MedicineSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState(-1);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiClient.get<{ data?: MedicineSuggestion[] }>(
          `${API_ROUTES.MEDICINES.SEARCH}?q=${encodeURIComponent(value)}&limit=8`,
        );
        const list = res.data?.data ?? [];
        setSuggestions(Array.isArray(list) ? list : []);
        setHighlighted(-1);
      } catch (error) {
        const message =
          (error as AxiosError<{ message?: string }>)?.response?.data?.message ||
          "Medicine search failed";
        setError(message);
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [value, open]);

  const updateRect = () => {
    if (inputRef.current) setRect(inputRef.current.getBoundingClientRect());
  };

  const openList = () => {
    updateRect();
    setOpen(true);
  };

  const closeList = () => {
    setOpen(false);
    setHighlighted(-1);
  };

  const choose = (item: MedicineSuggestion) => {
    onSelect(item);
    closeList();
  };

  const dropdown =
    open && rect && typeof document !== "undefined"
      ? createPortal(
          <div
            style={{
              position: "fixed",
              top: rect.bottom + 4,
              left: Math.min(rect.left, window.innerWidth - 320),
              width: Math.max(280, Math.min(360, rect.width)),
              zIndex: 500,
            }}
            className="max-h-64 overflow-y-auto rounded-md border border-slate-200 bg-white text-slate-900 shadow-xl"
            role="listbox"
            id={listId}
            aria-label="Medicine search results"
          >
            {loading && (
              <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…
              </div>
            )}
            {!loading && error && (
              <div className="px-3 py-2 text-xs text-rose-600">{error}</div>
            )}
            {!loading && !error && suggestions.length === 0 && (
              <div className="px-3 py-2 text-xs text-slate-500">
                No medicines match. Keep typing for a custom entry.
              </div>
            )}
            {!loading &&
              !error &&
              suggestions.map((item, index) => (
                <button
                  key={item.id || index}
                  type="button"
                  role="option"
                  aria-selected={highlighted === index}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(item)}
                  onMouseEnter={() => setHighlighted(index)}
                  className={`block w-full border-b border-slate-100 px-3 py-2 text-left last:border-0 ${
                    highlighted === index ? "bg-slate-100" : "hover:bg-slate-50"
                  }`}
                >
                  <p className="text-xs font-semibold">{item.brandName}</p>
                  <p className="text-[10px] text-slate-500">
                    {[
                      item.generic,
                      item.strength,
                      item.dosageForm || item.type,
                      item.manufacturer,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </button>
              ))}
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="relative min-w-0">
      <Search className="pointer-events-none absolute left-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
      <input
        ref={inputRef}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        onChange={(event) => {
          onBrandChange(event.target.value);
          openList();
        }}
        onFocus={openList}
        onBlur={() => setTimeout(closeList, 120)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            closeList();
            return;
          }
          if (!open) return;
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setHighlighted((index) =>
              Math.min(index + 1, suggestions.length - 1),
            );
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setHighlighted((index) => Math.max(index - 1, 0));
          } else if (event.key === "Enter" && highlighted >= 0) {
            event.preventDefault();
            const item = suggestions[highlighted];
            if (item) choose(item);
          }
        }}
        placeholder="Search or type a medicine"
        className="w-full rounded-[2px] border-0 bg-transparent py-0.5 pl-5 pr-1 text-[13px] font-semibold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 hover:bg-slate-50 focus:bg-slate-50 focus:ring-1 focus:ring-[var(--rx-accent)]/30"
      />
      {dropdown}
    </div>
  );
}
