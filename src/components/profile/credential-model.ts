import { passwordSchema } from "@/modules/users/users.client";

export interface ChangePasswordValues {
  confirmPassword: string;
  currentPassword: string;
  newPassword: string;
}

export function validatePasswords(value: ChangePasswordValues) {
  const errors: Partial<
    Record<
      keyof ChangePasswordValues,
      | "pages.login.passwordRequired"
      | "pages.setup.shortPassword"
      | "pages.setup.passwordMismatch"
    >
  > = {};
  if (!value.currentPassword.trim()) {
    errors.currentPassword = "pages.login.passwordRequired";
  }
  if (!value.newPassword.trim()) {
    errors.newPassword = "pages.login.passwordRequired";
  } else if (!passwordSchema.safeParse(value.newPassword).success) {
    errors.newPassword = "pages.setup.shortPassword";
  }
  if (!value.confirmPassword.trim()) {
    errors.confirmPassword = "pages.login.passwordRequired";
  } else if (value.confirmPassword !== value.newPassword) {
    errors.confirmPassword = "pages.setup.passwordMismatch";
  }
  return Object.keys(errors).length ? errors : undefined;
}

interface VerifiedPin {
  currentPin: string;
  version: string;
}

export type PinStep =
  | { step: "current" }
  | ({ step: "new"; mismatch: boolean } & VerifiedPin)
  | ({ step: "confirm"; newPin: string } & VerifiedPin);

export function selectPin(
  state: Exclude<PinStep, { step: "current" }>,
  pin: string
): PinStep | "save" {
  const { currentPin, version } = state;
  if (state.step === "new") {
    return { step: "confirm", currentPin, version, newPin: pin };
  }
  if (state.newPin !== pin) {
    return { step: "new", currentPin, version, mismatch: true };
  }
  return "save";
}
