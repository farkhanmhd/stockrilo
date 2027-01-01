import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  BusinessSettings,
  UpdateBusinessSettings,
} from "../settings.client";
import { settingsClient } from "../settings.client";

const SAVE_DEBOUNCE_MS = 600;

export interface UseSettingsResult {
  /** Saves queued changes immediately and sets hasError if the update fails. */
  flushSave: () => Promise<void>;
  hasError: boolean;
  isLoading: boolean;
  isSaving: boolean;
  settings: BusinessSettings | undefined;
  /** Applies the patch optimistically and merges it into the next debounced save. */
  updateSettings: (patch: UpdateBusinessSettings) => void;
}

export function useSettings(): UseSettingsResult {
  const persistedSettings = useLiveQuery(() => settingsClient.GetSettings());
  const [optimisticPatch, setOptimisticPatch] =
    useState<UpdateBusinessSettings | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [hasError, setHasError] = useState(false);

  const pendingPatchRef = useRef<UpdateBusinessSettings | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flushSave = useCallback(async () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const patch = pendingPatchRef.current;
    if (!patch) {
      return;
    }

    pendingPatchRef.current = null;
    setIsSaving(true);
    setHasError(false);

    const updated = await settingsClient.UpdateSettings(patch);
    setIsSaving(false);

    if (!updated) {
      setHasError(true);
    }

    if (pendingPatchRef.current === null) {
      setOptimisticPatch(null);
    }
  }, []);

  const updateSettings = useCallback(
    (patch: UpdateBusinessSettings) => {
      pendingPatchRef.current = {
        ...pendingPatchRef.current,
        ...patch,
      };
      setOptimisticPatch((current) => ({
        ...current,
        ...patch,
      }));

      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }

      timerRef.current = setTimeout(() => {
        flushSave().catch(() => {
          setHasError(true);
        });
      }, SAVE_DEBOUNCE_MS);
    },
    [flushSave]
  );

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushSave().catch(() => {
          setHasError(true);
        });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      flushSave().catch(() => {
        setHasError(true);
      });
    };
  }, [flushSave]);

  const settings = useMemo(() => {
    if (!persistedSettings) {
      return;
    }
    if (!optimisticPatch) {
      return persistedSettings;
    }
    return {
      ...persistedSettings,
      ...optimisticPatch,
    };
  }, [persistedSettings, optimisticPatch]);

  return {
    settings,
    isLoading: persistedSettings === undefined,
    isSaving,
    hasError,
    updateSettings,
    flushSave,
  };
}

export function normalizeTaxRate(value: string) {
  const number = Number(value.replace(",", "."));
  return Number.isFinite(number) && number >= 0 ? Math.min(100, number) : 11;
}
