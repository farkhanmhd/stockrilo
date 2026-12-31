import { z } from "zod";
import { normalizeTaxRate } from "@/modules/settings/hooks/use-settings";
import type { BusinessSettings } from "@/modules/settings/settings.client";
import { usernameSchema } from "@/modules/users/users.client";

export function initialDraft(settings: BusinessSettings, language: string) {
  return {
    fullName: "",
    username: "",
    password: "",
    confirm: "",
    pin: "",
    currency: settings.currency,
    language,
    businessName: settings.businessName,
    address: settings.address,
    phone: settings.phone,
    receiptFooter: settings.receiptFooter,
    taxEnabled: settings.taxEnabled ? "yes" : "no",
    taxName: settings.taxName,
    taxRate: String(settings.taxRate),
    taxInclusive: settings.taxInclusive ? "inclusive" : "exclusive",
  };
}
export type Draft = ReturnType<typeof initialDraft>;
export const steps = [
  "owner",
  "pin",
  "localization",
  "business",
  "tax",
  "summary",
] as const;
const rate = z
  .string()
  .trim()
  .regex(/^\d+(?:[.,]\d{1,2})?$/u)
  .refine((value) => Number(value.replace(",", ".")) <= 100);
interface StepErrors {
  businessName?: "missingBusiness";
  confirm?: "passwordMismatch";
  fullName?: "missingName";
  password?: "shortPassword";
  taxRate?: "invalidRate";
  username?: "invalidUsername";
}

export function validateStep(step: (typeof steps)[number], draft: Draft) {
  const errors: StepErrors = {};
  if (step === "owner") {
    if (!draft.fullName.trim()) {
      errors.fullName = "missingName";
    }
    if (!usernameSchema.safeParse(draft.username).success) {
      errors.username = "invalidUsername";
    }
    if (draft.password.trim().length < 8) {
      errors.password = "shortPassword";
    }
    if (draft.confirm.trim().length === 0 || draft.confirm !== draft.password) {
      errors.confirm = "passwordMismatch";
    }
  }
  if (step === "business" && !draft.businessName.trim()) {
    errors.businessName = "missingBusiness";
  }
  if (
    step === "tax" &&
    draft.taxEnabled === "yes" &&
    !rate.safeParse(draft.taxRate).success
  ) {
    errors.taxRate = "invalidRate";
  }
  return Object.keys(errors).length ? errors : undefined;
}
export function settingsPatch(draft: Draft) {
  const business = {
    currency: draft.currency,
    businessName: draft.businessName.trim(),
    address: draft.address.trim(),
    phone: draft.phone.trim(),
    receiptFooter: draft.receiptFooter.trim(),
  };
  if (draft.taxEnabled !== "yes") {
    return { ...business, taxEnabled: false as const };
  }
  return {
    ...business,
    taxName: draft.taxName.trim(),
    taxEnabled: true as const,
    taxInclusive: draft.taxInclusive === "inclusive",
    taxRate: normalizeTaxRate(draft.taxRate.trim()),
  };
}
