import { useLiveQuery } from "dexie-react-hooks";
import type { ChangeEvent } from "react";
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
  tax: {
    state: {
      enabled: boolean;
      name: string;
      rate: string | number;
      mode: "inclusive" | "exclusive" | undefined;
    };
    actions: {
      /** Queues a change to whether the register charges tax. */
      changeEnabled: (enabled: boolean) => void;
      /** Queues tax-inclusive pricing for "inclusive" and tax-exclusive pricing otherwise. */
      changeMode: (mode: string) => void;
      /** Keeps the typed name visible and queues its trimmed value, defaulting to VAT when blank. */
      changeName: (event: ChangeEvent<HTMLInputElement>) => void;
      /** Keeps the typed rate visible and queues the normalized percentage. */
      changeRate: (event: ChangeEvent<HTMLInputElement>) => void;
      /** Clears the draft so the input displays the current tax name. */
      finishName: () => void;
      /** Clears the draft so the input displays the normalized rate. */
      finishRate: () => void;
    };
  };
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

  const { taxName = "", taxRate = "" } = settings ?? {};
  const [name, setName] = useState<string | undefined>(undefined);
  const [rate, setRate] = useState<string | undefined>(undefined);
  const changeEnabled = useCallback(
    (taxEnabled: boolean) => {
      updateSettings({ taxEnabled });
    },
    [updateSettings]
  );
  const changeName = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      setName(value);
      updateSettings({ taxName: value.trim() || "VAT" });
    },
    [updateSettings]
  );
  const changeRate = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      setRate(value);
      updateSettings({ taxRate: normalizeTaxRate(value) });
    },
    [updateSettings]
  );
  const finishName = useCallback(() => {
    setName(undefined);
  }, []);
  const finishRate = useCallback(() => {
    setRate(undefined);
  }, []);
  const mode = settings?.taxInclusive ? "inclusive" : "exclusive";
  const changeMode = useCallback(
    (value: string) => {
      updateSettings({ taxInclusive: value === "inclusive" });
    },
    [updateSettings]
  );

  return {
    settings,
    isLoading: persistedSettings === undefined,
    isSaving,
    hasError,
    updateSettings,
    flushSave,
    tax: {
      state: {
        enabled: settings?.taxEnabled ?? false,
        name: name ?? taxName,
        rate: rate ?? taxRate,
        mode: settings ? mode : undefined,
      },
      actions: {
        changeEnabled,
        changeName,
        changeRate,
        finishName,
        finishRate,
        changeMode,
      },
    },
  };
}

export function normalizeTaxRate(value: string) {
  const number = Number(value.replace(",", "."));
  return Number.isFinite(number) && number >= 0 ? Math.min(100, number) : 11;
}
