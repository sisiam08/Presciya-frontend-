"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Chamber,
  DoctorProfile,
  Patient,
  Prescription,
  Workspace,
} from "@/types";
import {
  PrescriptionDesignTemplate,
  PrescriptionLanguage,
} from "@/types";
import { apiClient } from "@/lib/api-client";
import { API_ROUTES } from "@/lib/constants";
import { getErrorMessage } from "@/lib/utils";
import {
  PrescriptionCreateKey,
  prescriptionCreateConfig,
} from "@/lib/prescription-idempotency";
import { useConfirm } from "@/components/ui/confirm";
import { useNotification } from "@/hooks/useNotification";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useAuth } from "@/hooks/useAuth";
import PatientFormDialog from "@/components/patient/PatientFormDialog";
import PrescriptionPrintModal from "../PrescriptionPrintModal";
import PrescriptionEditorToolbar, {
  type SaveState,
} from "./PrescriptionEditorToolbar";
import PrescriptionContextBar from "./PrescriptionContextBar";
import A4EditorCanvas, { type EditorBranding } from "./A4EditorCanvas";
import {
  draftToPayload,
  EditorDraft,
  prescriptionToDraft,
} from "./editor-types";

interface PrescriptionEditorProps {
  prescription?: Prescription | null;
  onClose: () => void;
  onSaved?: () => void;
  onFinalized?: (prescription: Record<string, unknown>) => void;
}

const stringSetting = (
  value: Record<string, unknown> | null | undefined,
  key: string,
) => (typeof value?.[key] === "string" ? (value[key] as string) : "");

const boolSetting = (
  value: Record<string, unknown> | null | undefined,
  key: string,
) => value?.[key] === true;

export default function PrescriptionEditor({
  prescription,
  onClose,
  onSaved,
  onFinalized,
}: PrescriptionEditorProps) {
  const [draft, setDraft] = useState<EditorDraft>(() =>
    prescriptionToDraft(prescription),
  );
  const [savedId, setSavedId] = useState<string | null>(
    prescription?.id ?? null,
  );
  const [patient, setPatient] = useState<Patient | null>(
    prescription?.patient ?? null,
  );
  const [doctor, setDoctor] = useState<DoctorProfile | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [chambers, setChambers] = useState<Chamber[]>([]);
  const [fetchedChamber, setFetchedChamber] = useState<Chamber | null>(null);
  const [visitEligible, setVisitEligible] = useState(
    Boolean(prescription?.appointmentId),
  );
  const [loadingContext, setLoadingContext] = useState(true);
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>(
    prescription?.id ? "saved" : "unsaved",
  );
  const [saving, setSaving] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [readOnly, setReadOnly] = useState(
    prescription?.status === "FINALIZED",
  );
  const [printId, setPrintId] = useState<string | null>(null);
  const [printStatus, setPrintStatus] = useState<string>("DRAFT");
  const [dateLabel] = useState(() =>
    new Date(prescription?.createdAt || Date.now()).toLocaleDateString("en-GB"),
  );

  const savedIdRef = useRef<string | null>(prescription?.id ?? null);
  const createKeyRef = useRef(new PrescriptionCreateKey());
  const initialSnapshotRef = useRef(
    JSON.stringify(prescriptionToDraft(prescription)),
  );
  const lastSavedRef = useRef<string | null>(
    prescription?.id
      ? JSON.stringify(prescriptionToDraft(prescription))
      : null,
  );
  const savingRef = useRef(false);

  const { success, error: showError } = useNotification();
  const { user } = useAuth();
  const confirm = useConfirm();
  const { isAllowed, loading: entitlementsLoading } = useEntitlements();

  const mode =
    workspace?.type === "PERSONAL" ? "PERSONAL" : workspace ? "CHAMBER" : "PERSONAL";
  const chamber =
    chambers.find((item) => item.id === draft.chamberId) ?? fetchedChamber;
  const canTemplate = isAllowed("prescription_design_templates");
  const canLanguage = isAllowed("prescription_language");
  const canPreview = Boolean(savedId);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoadingContext(true);
      try {
        const [workspaceRes, doctorRes] = await Promise.all([
          apiClient.get<{ data?: Workspace[] }>(API_ROUTES.WORKSPACES.LIST),
          apiClient
            .get<{ data?: DoctorProfile }>(API_ROUTES.DOCTOR.PROFILE)
            .catch(() => null),
        ]);
        if (!active) return;
        const workspaces: Workspace[] = workspaceRes.data?.data ?? [];
        const storedWorkspaceId =
          typeof window !== "undefined"
            ? localStorage.getItem("activeWorkspaceId")
            : null;
        const activeWorkspace =
          workspaces.find((item) => item.id === storedWorkspaceId) ||
          workspaces.find((item) => item.id === prescription?.workspaceId) ||
          workspaces[0] ||
          null;
        const doctorData = doctorRes?.data?.data ?? null;
        setWorkspace(activeWorkspace);
        setDoctor(doctorData);

        const nextMode =
          activeWorkspace?.type === "PERSONAL" ? "PERSONAL" : "CHAMBER";
        setDraft((previous) => {
          if (prescription) return previous;
          return {
            ...previous,
            language:
              previous.language || doctorData?.prescriptionLanguage || undefined,
            template:
              previous.template || doctorData?.prescriptionTemplate || undefined,
            chamberId:
              nextMode === "CHAMBER" && !previous.chamberId
                ? localStorage.getItem("activeChamberId") || ""
                : previous.chamberId,
          };
        });

        if (nextMode === "CHAMBER" || prescription?.chamberId) {
          const chamberRes = await apiClient
            .get<{ data?: Chamber[] }>(API_ROUTES.CHAMBERS.LIST)
            .catch(() => null);
          if (!active) return;
          const list: Chamber[] = chamberRes?.data?.data ?? [];
          setChambers(Array.isArray(list) ? list : []);
        }
      } catch (error) {
        if (active) {
          showError(getErrorMessage(error));
        }
      } finally {
        if (active) setLoadingContext(false);
      }
    })();
    return () => {
      active = false;
    };
    // The editor is mounted for one prescription at a time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!draft.patientId) {
      return;
    }
    let active = true;
    apiClient
      .get<{ data?: Patient }>(API_ROUTES.PATIENTS.GET(draft.patientId))
      .then((res) => {
        if (active) setPatient(res.data?.data ?? null);
      })
      .catch(() => {
        if (active) setPatient(null);
      });
    return () => {
      active = false;
    };
  }, [draft.patientId]);

  useEffect(() => {
    if (!draft.chamberId) return;
    if (chambers.some((item) => item.id === draft.chamberId)) return;

    let active = true;
    apiClient
      .get<{ data?: Chamber }>(API_ROUTES.CHAMBERS.GET(draft.chamberId))
      .then((res) => {
        if (active) setFetchedChamber(res.data?.data ?? null);
      })
      .catch(() => {
        if (active) setFetchedChamber(null);
      });
    return () => {
      active = false;
    };
  }, [draft.chamberId, chambers]);

  const updateDraft = useCallback((patch: Partial<EditorDraft>) => {
    if (patch.patientId !== undefined && !patch.patientId) {
      setPatient(null);
    }
    if (patch.chamberId !== undefined && !patch.chamberId) {
      setFetchedChamber(null);
    }
    setDraft((previous) => ({ ...previous, ...patch }));
  }, []);

  const saveDraftInternal = useCallback(
    async (silent = false): Promise<string> => {
      if (savingRef.current) {
        throw new Error("A save is already in progress");
      }
      if (!draft.patientId) {
        throw new Error("Select a patient before saving the draft");
      }
      if (!draft.medicines.some((med) => med.brandName.trim())) {
        throw new Error("Add at least one medicine before saving the draft");
      }
      if (mode === "CHAMBER" && !draft.chamberId) {
        throw new Error("Select a chamber before saving this prescription");
      }
      if (
        mode === "CHAMBER" &&
        !savedIdRef.current &&
        !draft.appointmentId
      ) {
        throw new Error("Select a paid or free visit before saving the draft");
      }

      const snapshot = JSON.stringify(draft);
      const createScope =
        user?.id && workspace?.id
          ? { userId: user.id, workspaceId: workspace.id }
          : undefined;
      savingRef.current = true;
      setSaving(true);
      setSaveState("saving");
      try {
        const payload = draftToPayload(draft, "DRAFT");
        let id = savedIdRef.current;
        if (id) {
          await apiClient.patch(API_ROUTES.PRESCRIPTIONS.UPDATE(id), payload);
        } else {
          const createKey = createKeyRef.current.get(createScope);
          const created = await apiClient.post<{ data?: { id?: string } }>(
            API_ROUTES.PRESCRIPTIONS.CREATE,
            payload,
            prescriptionCreateConfig(createKey),
          );
          const createdId = created.data?.data?.id;
          if (!createdId) throw new Error("Prescription could not be saved");
          id = createdId;
          savedIdRef.current = id;
          createKeyRef.current.clear(createScope);
          setSavedId(id);
        }
        lastSavedRef.current = snapshot;
        setSaveState("saved");
        if (!silent) success("Draft saved");
        return id;
      } catch (error) {
        setSaveState("error");
        const responseCode = (error as {
          response?: { data?: { code?: string } };
        })?.response?.data?.code;
        if (responseCode === "IDEMPOTENCY_CONFLICT") {
          createKeyRef.current.clear(createScope);
        }
        if (!silent) {
          showError(getErrorMessage(error));
        }
        throw error;
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [draft, mode, showError, success, user, workspace],
  );

  useEffect(() => {
    if (!savedIdRef.current) return;
    if (loadingContext) return;
    const snapshot = JSON.stringify(draft);
    if (snapshot === lastSavedRef.current) return;
    setSaveState("unsaved");
    const timer = setTimeout(() => {
      if (!savingRef.current && !readOnly) {
        void saveDraftInternal(true).catch(() => undefined);
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [draft, loadingContext, readOnly, saveDraftInternal]);

  const handleSaveDraft = useCallback(async () => {
    try {
      await saveDraftInternal(false);
      onSaved?.();
    } catch {
      // saveDraftInternal has already surfaced the error state.
    }
  }, [onSaved, saveDraftInternal]);

  const handleFinalize = useCallback(async () => {
    if (!draft.patientId) {
      showError("Select a patient before finalizing");
      return;
    }
    if (!draft.diagnosis.trim()) {
      showError("Diagnosis is required before finalizing");
      return;
    }
    if (!draft.medicines.some((med) => med.brandName.trim())) {
      showError("Add at least one medicine before finalizing");
      return;
    }
    if (mode === "CHAMBER") {
      if (!draft.chamberId) {
        showError("Select a chamber before finalizing");
        return;
      }
      if (!draft.appointmentId) {
        showError("Select a paid or free visit before finalizing");
        return;
      }
      if (!visitEligible) {
        showError(
          "Payment is incomplete. Prescription cannot be finalized until the appointment is paid or marked free.",
        );
        return;
      }
    }

    const confirmed = await confirm({
      title: "Finalize this prescription?",
      description:
        "Finalizing assigns the prescription number and verification code, freezes the document, and locks it from further edits. Corrections must use the amendment workflow.",
      confirmLabel: "Finalize prescription",
      variant: "default",
    });
    if (!confirmed) return;

    setFinalizing(true);
    try {
      const id = await saveDraftInternal(true);
      const response = await apiClient.post<{
        data?: Record<string, unknown>;
      }>(API_ROUTES.PRESCRIPTIONS.FINALIZE(id));
      const finalized = response.data?.data ?? {};
      setReadOnly(true);
      setSaveState("saved");
      setPrintId(id);
      setPrintStatus("FINALIZED");
      success("Prescription finalized successfully");
      onSaved?.();
      onFinalized?.({ ...finalized, id, status: "FINALIZED" });
    } catch (error) {
      showError(getErrorMessage(error));
    } finally {
      setFinalizing(false);
    }
  }, [
    confirm,
    draft.diagnosis,
    draft.medicines,
    draft.patientId,
    draft.appointmentId,
    draft.chamberId,
    mode,
    onFinalized,
    onSaved,
    saveDraftInternal,
    showError,
    success,
    visitEligible,
  ]);

  const handlePreview = useCallback(async () => {
    try {
      const id = savedIdRef.current || (await saveDraftInternal(true));
      setPrintId(id);
      setPrintStatus(readOnly ? "FINALIZED" : "DRAFT");
    } catch (error) {
      showError(
        getErrorMessage(error) || "Save the draft before previewing",
      );
    }
  }, [readOnly, saveDraftInternal, showError]);

  const handleBack = useCallback(async () => {
    const reference = lastSavedRef.current ?? initialSnapshotRef.current;
    const dirty = JSON.stringify(draft) !== reference;
    if (dirty && !readOnly) {
      const discard = await confirm({
        title: "Leave without saving?",
        description:
          "You have unsaved changes. Leave anyway, or stay and save the draft.",
        confirmLabel: "Leave without saving",
        cancelLabel: "Stay",
        variant: "danger",
      });
      if (!discard) return;
    }
    onClose();
  }, [confirm, draft, onClose, readOnly]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!readOnly && !savingRef.current) {
          void handleSaveDraft();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSaveDraft, readOnly]);

  const workspaceSettings = workspace?.templateConfig || null;
  const chamberSettings = chamber?.templateConfig || null;
  const activeSettings = mode === "CHAMBER" ? chamberSettings : workspaceSettings;
  const branding: EditorBranding = {
    colorTheme: stringSetting(activeSettings, "colorTheme") || "#0f8374",
    showLogo: activeSettings?.showLogo !== false,
    footerText:
      mode === "CHAMBER"
        ? chamber?.footerText ||
          stringSetting(activeSettings, "footerText")
        : stringSetting(activeSettings, "footerText"),
    watermarkEnabled:
      !entitlementsLoading &&
      isAllowed("watermark") &&
      boolSetting(activeSettings, "watermarkEnabled"),
    watermarkText: stringSetting(activeSettings, "watermarkText"),
    watermarkUrl: stringSetting(activeSettings, "watermarkUrl"),
  };

  if (loadingContext) {
    return (
      <div className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-3 bg-background text-sm text-on-surface-variant">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        Loading prescription context…
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-slate-100 dark:bg-slate-950">
      <PrescriptionEditorToolbar
        title={
          prescription?.serialNumber
            ? `Prescription ${prescription.serialNumber}`
            : prescription
              ? "Edit Draft Prescription"
              : "New Prescription"
        }
        saveState={saveState}
        saving={saving}
        finalizing={finalizing}
        template={draft.template || PrescriptionDesignTemplate.DEFAULT}
        language={draft.language || PrescriptionLanguage.ENGLISH}
        canTemplate={canTemplate}
        canLanguage={canLanguage}
        canPreview={canPreview}
        readOnly={readOnly}
        onBack={handleBack}
        onSaveDraft={handleSaveDraft}
        onFinalize={handleFinalize}
        onPreview={handlePreview}
        onTemplateChange={(value: PrescriptionDesignTemplate) =>
          updateDraft({ template: value })
        }
        onLanguageChange={(value: PrescriptionLanguage) =>
          updateDraft({ language: value })
        }
      />

      <PrescriptionContextBar
        mode={mode}
        workspaceId={workspace?.id || ""}
        patient={patient}
        draft={draft}
        chambers={chambers}
        visitEligible={visitEligible}
        onChange={updateDraft}
        onVisitEligibleChange={setVisitEligible}
        onNewPatient={() => setShowNewPatient(true)}
        readOnly={readOnly}
      />

      <div className="min-h-0 flex-1 overflow-auto">
        <A4EditorCanvas
          draft={draft}
          onChange={(next) => {
            if (!readOnly) setDraft(next);
          }}
          patient={patient}
          doctor={doctor}
          chamber={chamber}
          mode={mode}
          template={draft.template || PrescriptionDesignTemplate.DEFAULT}
          branding={branding}
          dateLabel={dateLabel}
          serialNumber={prescription?.serialNumber}
          readOnly={readOnly}
        />
      </div>

      {showNewPatient && (
        <PatientFormDialog
          onClose={() => setShowNewPatient(false)}
          onSuccess={(created) => {
            if (!created?.id) {
              setShowNewPatient(false);
              return;
            }
            setPatient(created);
            setDraft((previous) => ({
              ...previous,
              patientId: created.id,
            }));
            setShowNewPatient(false);
          }}
        />
      )}

      {printId && (
        <PrescriptionPrintModal
          prescriptionId={printId}
          status={printStatus}
          onClose={() => setPrintId(null)}
        />
      )}
    </div>
  );
}
