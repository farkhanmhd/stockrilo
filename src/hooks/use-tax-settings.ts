import type { ChangeEvent } from "react";
import { useCallback, useState } from "react";
import { useSettings } from "@/hooks/use-settings";

export function normalizeTaxRate(value: string) {
  const number = Number(value.replace(",", "."));
  return Number.isFinite(number) && number >= 0 ? Math.min(100, number) : 11;
}

export function useTaxSettings() {
  const { settings, updateSettings, hasError } = useSettings();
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
    meta: { hasError, isLoading: !settings },
  };
}
