import { useForm, useSelector } from "@tanstack/react-form";
import { useEffect } from "react";
import { normalizeTaxRate, useSettings } from "./use-settings";

export function useGeneralSettingsForm() {
  const { settings, isLoading, updateSettings } = useSettings();
  const form = useForm({
    defaultValues: {
      businessName: settings?.businessName ?? "",
      address: settings?.address ?? "",
      phone: settings?.phone ?? "",
      email: settings?.email ?? "",
      receiptFooter: settings?.receiptFooter ?? "",
    },
  });
  return {
    state: { form, isLoading, businessType: settings?.businessType },
    actions: { updateSettings },
  };
}

function taxName(value: string) {
  return value.trim() || "VAT";
}

export function useTaxSettingsForm() {
  const { settings, isLoading, hasError, updateSettings } = useSettings();
  const form = useForm({
    defaultValues: {
      enabled: settings?.taxEnabled ?? false,
      name: settings?.taxName ?? "",
      rate: String(settings?.taxRate ?? ""),
      mode: settings?.taxInclusive ? "inclusive" : "exclusive",
    },
    listeners: {
      onChange: ({ fieldApi, formApi }) => {
        const { enabled, name, rate, mode } = formApi.state.values;
        switch (fieldApi.name) {
          case "enabled":
            updateSettings({ taxEnabled: enabled });
            break;
          case "name":
            updateSettings({ taxName: taxName(name) });
            break;
          case "rate":
            updateSettings({ taxRate: normalizeTaxRate(rate) });
            break;
          case "mode":
            updateSettings({ taxInclusive: mode === "inclusive" });
            break;
          default:
            break;
        }
      },
      onBlur: ({ fieldApi, formApi }) => {
        const { name, rate } = formApi.state.values;
        if (fieldApi.name === "name") {
          formApi.setFieldValue("name", taxName(name), {
            dontRunListeners: true,
          });
        } else if (fieldApi.name === "rate") {
          formApi.setFieldValue("rate", String(normalizeTaxRate(rate)), {
            dontRunListeners: true,
          });
        }
      },
    },
  });
  const enabled = useSelector(form.store, (state) => state.values.enabled);
  useEffect(() => {
    if (hasError) {
      form.reset();
    }
  }, [form, hasError]);
  return { state: { form, enabled, isLoading, hasError } };
}
