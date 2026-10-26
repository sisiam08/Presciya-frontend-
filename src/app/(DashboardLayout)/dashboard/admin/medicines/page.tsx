"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Pill, Search, RefreshCw, Plus, X, Save, Loader2,
  ChevronLeft, ChevronRight, Upload, FileText, CheckCircle,
  AlertCircle, Info, DownloadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";
import { apiClient } from "@/lib/api-client";

function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800 ${className}`} />
  );
}

const DOSAGE_FORMS = [
  "Tablet","Capsule","Syrup","Injection","Inhaler","Cream","Ointment",
  "Gel","Drops","Suspension","Powder","Patch","Suppository","Lotion",
];

interface ImportResult {
  total: number;
  inserted: number;
  updated: number;
  skipped: number;
  errors: { row: number; error: string }[];
  message: string;
}

function CsvImportPanel({ onImported }: { onImported: () => void }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [onDuplicate, setOnDuplicate] = useState<"skip" | "update">("skip");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setFile(null);
    setResult(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    if (f && !f.name.toLowerCase().endsWith(".csv")) {
      toast({ title: "Invalid file", description: "Please select a .csv file.", variant: "destructive" });
      return;
    }
    setFile(f);
    setResult(null);
  };

  const handleImport = async () => {
    if (!file) {
      toast({ title: "No file", description: "Please choose a CSV file first.", variant: "destructive" });
      return;
    }
    setImporting(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiClient.post<any>(
        `/admin/medicines/import?on_duplicate=${onDuplicate}`,
        form,
        { headers: { "Content-Type": "multipart/form-data" } },
      );
      const data: ImportResult = res.data?.data ?? res.data;
      setResult(data);
      if ((data.inserted ?? 0) > 0 || (data.updated ?? 0) > 0) {
        toast({ title: "Import complete", description: data.message, variant: "success" });
        onImported();
      } else {
        toast({ title: "Import finished", description: data.message });
      }
    } catch (e: any) {
      const msg = e?.response?.data?.message || "Import failed. Please check your CSV file.";
      toast({ title: "Import error", description: msg, variant: "destructive" });
    }
    setImporting(false);
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
      <button
        onClick={() => { setOpen((o) => !o); if (!open) { reset(); } }}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Upload className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">Import from CSV</span>
        </div>
        <ChevronRight className={`h-4 w-4 text-slate-400 transition-transform ${open ? "rotate-90" : ""}`} />
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-4 border-t border-slate-100 dark:border-slate-800 pt-4">
          <div className="flex items-start gap-2 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 px-3 py-2.5">
            <Info className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
            <div className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
              <p className="font-semibold">Expected CSV columns (in any order):</p>
              <p className="font-mono text-[11px]">brand name, slug, dosage form, generic, strength, manufacturer</p>
              <p><span className="font-semibold">Required:</span> brand name, slug, dosage form, generic.{" "}
              <span className="font-semibold">Optional:</span> strength, manufacturer.</p>
              <p>Column names are case-insensitive and spaces are ignored (e.g. &ldquo;Brand Name&rdquo; and &ldquo;brandname&rdquo; both work).</p>
              <p><span className="font-semibold">Slug rules:</span> lowercase letters, digits, and hyphens only (e.g. napa-500mg). Must be unique.</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">CSV File *</label>
            <div className="flex items-center gap-2">
              <label
                htmlFor="csv-upload"
                className="flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-lg border border-dashed border-primary/50 bg-primary/5 hover:bg-primary/10 transition-colors text-xs font-medium text-primary"
              >
                <FileText className="h-3.5 w-3.5" />
                {file ? file.name : "Choose file…"}
              </label>
              <input
                id="csv-upload"
                ref={fileRef}
                type="file"
                accept=".csv,text/csv,application/vnd.ms-excel"
                className="hidden"
                onChange={handleFileChange}
              />
              {file && (
                <button onClick={reset} className="text-xs text-slate-400 hover:text-slate-600">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {file && <span className="text-xs text-slate-500">{(file.size / 1024).toFixed(1)} KB</span>}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              If a medicine with the same slug already exists&hellip;
            </label>
            <div className="flex gap-4 flex-wrap">
              {(["skip", "update"] as const).map((opt) => (
                <label key={opt} className="flex items-center gap-1.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="radio"
                    name="on_duplicate"
                    value={opt}
                    checked={onDuplicate === opt}
                    onChange={() => setOnDuplicate(opt)}
                    className="accent-primary"
                  />
                  {opt === "skip" ? "Skip (keep existing record)" : "Update (overwrite brand, generic, form, strength, manufacturer)"}
                </label>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <Button onClick={handleImport} disabled={!file || importing} size="sm">
              {importing ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <DownloadCloud className="h-4 w-4 mr-1.5" />}
              {importing ? "Importing…" : "Import CSV"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => { setOpen(false); reset(); }}>Cancel</Button>
          </div>

          {result && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Import Summary</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Total rows", value: result.total, color: "text-slate-700 dark:text-slate-300" },
                  { label: "Inserted", value: result.inserted, color: "text-green-600 dark:text-green-400" },
                  { label: "Updated", value: result.updated, color: "text-blue-600 dark:text-blue-400" },
                  { label: "Skipped", value: result.skipped, color: "text-yellow-600 dark:text-yellow-400" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 text-center">
                    <p className={`text-xl font-bold ${color}`}>{value}</p>
                    <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wide mt-0.5">{label}</p>
                  </div>
                ))}
              </div>
              {result.errors.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5 text-red-500" />
                    <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                      {result.errors.length} row error(s):
                    </p>
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-red-100 dark:border-red-900/40 bg-red-50 dark:bg-red-900/10 p-2 space-y-1">
                    {result.errors.map((e, i) => (
                      <p key={i} className="text-[11px] text-red-700 dark:text-red-400 font-mono">
                        <span className="font-bold">Row {e.row}:</span> {e.error}
                      </p>
                    ))}
                  </div>
                </div>
              )}
              {result.inserted > 0 && (
                <div className="flex items-center gap-1.5">
                  <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                  <p className="text-xs text-green-700 dark:text-green-400">
                    {result.inserted} medicine(s) successfully added to the database.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminMedicinesPage() {
  const [medicines, setMedicines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    brandName: "", generic: "", dosageForm: "Tablet",
    strength: "", manufacturer: "", type: "Tablet",
  });

  const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: page.toString(), limit: "25", ...(search && { q: search }) });
      const res = await apiClient.get<any>(`/admin/medicines?${params}`);
      const payload = res.data ?? {};
      const items = payload?.data ?? (Array.isArray(payload) ? payload : []);
      setMedicines(Array.isArray(items) ? items : []);
      setTotalPages(payload?.pagination?.totalPages || 1);
      setTotal(payload?.pagination?.total ?? items.length);
    } catch {
      setMedicines([]);
    }
    setLoading(false);
  }, [page, search]);

  useEffect(() => {
    const t = setTimeout(load, search ? 400 : 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleCreate = async () => {
    if (!form.brandName.trim() || !form.generic.trim()) {
      toast({ title: "Required", description: "Brand name and generic are required.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const slug = `${slugify(form.brandName)}-${slugify(form.strength || form.generic)}`;
      await apiClient.post("/admin/medicines", { ...form, slug });
      setShowNew(false);
      setForm({ brandName: "", generic: "", dosageForm: "Tablet", strength: "", manufacturer: "", type: "Tablet" });
      load();
      toast({ title: "Medicine Added", description: `${form.brandName} added to the database.`, variant: "success" });
    } catch (e: any) {
      toast({ title: "Error", description: e?.response?.data?.message || "Failed to add medicine.", variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Medicine Database</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {total > 0 ? `${total.toLocaleString()} medicines in database` : "Manage the medicine catalog"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-4 w-4 mr-1" /> Refresh</Button>
          <Button size="sm" onClick={() => setShowNew(!showNew)}><Plus className="h-4 w-4 mr-1" /> Add Medicine</Button>
        </div>
      </div>

      <CsvImportPanel onImported={load} />

      {showNew && (
        <div className="rounded-2xl border border-primary/30 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Add Medicine</h2>
            <button onClick={() => setShowNew(false)}><X className="h-4 w-4 text-slate-400" /></button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Brand Name *</label>
              <Input placeholder="e.g. Napa 500" value={form.brandName} onChange={(e) => setForm((f) => ({ ...f, brandName: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Generic Name *</label>
              <Input placeholder="e.g. Paracetamol 500mg" value={form.generic} onChange={(e) => setForm((f) => ({ ...f, generic: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Strength</label>
              <Input placeholder="e.g. 500mg" value={form.strength} onChange={(e) => setForm((f) => ({ ...f, strength: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Dosage Form</label>
              <select
                value={form.dosageForm}
                onChange={(e) => setForm((f) => ({ ...f, dosageForm: e.target.value, type: e.target.value }))}
                className="w-full h-10 px-3 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {DOSAGE_FORMS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Manufacturer</label>
              <Input placeholder="e.g. Beximco" value={form.manufacturer} onChange={(e) => setForm((f) => ({ ...f, manufacturer: e.target.value }))} />
            </div>
          </div>
          <div className="flex gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
            <Button onClick={handleCreate} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
              Save Medicine
            </Button>
            <Button variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
          </div>
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          className="pl-9"
          placeholder="Search by brand name or generic…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : medicines.length === 0 ? (
          <div className="text-center py-16">
            <Pill className="h-10 w-10 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No medicines found{search ? ` for "${search}"` : ""}.
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Use the &ldquo;Import from CSV&rdquo; panel above to bulk-import your medicine data.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  {["Brand Name", "Generic", "Form", "Strength", "Manufacturer"].map((h) => (
                    <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-slate-500 dark:text-slate-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {medicines.map((med) => (
                  <tr key={med.id} className="border-b border-slate-100 dark:border-slate-800 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4"><p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{med.brandName}</p></td>
                    <td className="py-3 px-4 text-sm text-slate-600 dark:text-slate-400">{med.generic}</td>
                    <td className="py-3 px-4">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 font-medium">
                        {med.dosageForm || med.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">{med.strength || "—"}</td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">{med.manufacturer || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-between items-center">
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(p - 1, 1))} disabled={page === 1}>
            <ChevronLeft className="h-4 w-4 mr-1" /> Previous
          </Button>
          <span className="text-sm text-slate-500 dark:text-slate-400">Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(p + 1, totalPages))} disabled={page === totalPages}>
            Next <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      )}
    </div>
  );
}
