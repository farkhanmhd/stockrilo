import type {
  ProfileIdentity,
  ProfileResult,
} from "@/modules/auth/auth.client";
import { usernameSchema } from "../users.client";

export interface IdentityErrors {
  account?: "pages.profile.errors.stale" | "pages.profile.errors.storageError";
  fullName?: "pages.setup.missingName";
  username?:
    | "pages.login.usernameRequired"
    | "pages.login.invalidUsername"
    | "pages.profile.validation.duplicateUsername";
}

export function hasIdentityChanges(
  draft: ProfileIdentity,
  original: ProfileIdentity
) {
  return (
    draft.fullName.trim() !== original.fullName ||
    draft.username.trim().toLowerCase() !== original.username
  );
}

export function identityErrors(identity: ProfileIdentity): IdentityErrors {
  const errors: IdentityErrors = {};
  if (!identity.fullName.trim()) {
    errors.fullName = "pages.setup.missingName";
  }
  if (!identity.username.trim()) {
    errors.username = "pages.login.usernameRequired";
  } else if (!usernameSchema.safeParse(identity.username).success) {
    errors.username = "pages.login.invalidUsername";
  }
  return errors;
}

export function scheduleValidation(
  validate: () => Promise<ProfileResult>,
  receive: (result: ProfileResult) => void | Promise<void>
) {
  let cancelled = false;
  const timer = setTimeout(async () => {
    const result = await validate().catch(
      (): ProfileResult => ({ status: "storageError" })
    );
    if (!cancelled) {
      await receive(result);
    }
  }, 600);
  return () => {
    cancelled = true;
    clearTimeout(timer);
  };
}
