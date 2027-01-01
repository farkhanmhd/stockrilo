import { useForm, useSelector } from "@tanstack/react-form";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSessionDetails } from "@/components/auth/session";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type {
  ProfileIdentity,
  ProfileResult,
} from "@/modules/auth/auth.client";
import { authClient } from "@/modules/auth/auth.client";
import type { IdentityErrors } from "./identity-validation";
import {
  hasIdentityChanges,
  identityErrors,
  scheduleValidation,
} from "./identity-validation";

type ProfileEditor = "idle" | "password" | "pin";
interface Draft {
  identity: ProfileIdentity;
  original: ProfileIdentity;
}

function useIdentity(sessionId: string, persisted: ProfileIdentity) {
  const notify = useActionFeedback();

  const [draft, setDraft] = useState<Draft | null>(null);
  const [composing, setComposing] = useState(false);
  const [result, setResult] = useState<ProfileResult | null>(null);

  const staleDraft = Boolean(
    draft &&
      (draft.original.fullName !== persisted.fullName ||
        draft.original.username !== persisted.username)
  );
  const change = useCallback(
    (identity: ProfileIdentity) => {
      setResult(null);
      setDraft((previous) => ({
        identity,
        original: previous?.original ?? persisted,
      }));
    },
    [persisted]
  );
  const form = useForm({
    defaultValues: persisted,
    listeners: { onChange: ({ formApi }) => change(formApi.state.values) },
    validators: {
      onSubmit: ({ value }) => {
        const fields = identityErrors(value);
        return fields.username || fields.fullName ? { fields } : undefined;
      },
    },
    onSubmit: async ({ value, formApi }) => {
      if (!draft || composing || staleDraft || result?.status !== "ok") {
        return;
      }
      try {
        const outcome = await authClient.UpdateProfile(
          sessionId,
          result.version,
          value
        );
        if (outcome.status === "ok" || outcome.status === "unchanged") {
          formApi.reset({
            fullName: value.fullName.trim(),
            username: value.username.trim().toLowerCase(),
          });
          setDraft(null);
          setResult(null);
          notify("profileSaved");
        } else {
          setResult(outcome);
        }
      } catch {
        setResult({ status: "storageError" });
      }
    },
  });
  const saving = useSelector(form.store, (state) => state.isSubmitting);
  const save = useCallback(async () => {
    if (!form.state.isSubmitting) {
      await form.handleSubmit();
    }
  }, [form]);
  const startComposition = useCallback(() => {
    setComposing(true);
    setResult(null);
  }, []);
  const endComposition = useCallback(() => {
    setComposing(false);
    change(form.state.values);
  }, [change, form]);
  const cancel = useCallback(() => {
    setDraft(null);
    setResult(null);
    form.reset(persisted);
  }, [form, persisted]);

  const stale = staleDraft && !saving;
  const dirty = Boolean(
    draft && hasIdentityChanges(draft.identity, draft.original)
  );
  const errors: IdentityErrors = {};
  if (stale || result?.status === "stale") {
    errors.account = "pages.profile.errors.stale";
  } else if (result?.status === "invalidInput" && draft) {
    Object.assign(errors, identityErrors(draft.identity));
  } else if (result?.status === "duplicateUsername") {
    errors.username = "pages.profile.validation.duplicateUsername";
  } else if (result?.status === "storageError") {
    errors.account = "pages.profile.errors.storageError";
  }
  useEffect(() => {
    if (!draft || composing || result || stale || saving) {
      return;
    }
    return scheduleValidation(
      () => authClient.ValidateIdentity(sessionId, draft.identity),
      (validation) => {
        if (
          validation.status === "unchanged" &&
          draft.identity.fullName === persisted.fullName
        ) {
          cancel();
          return;
        }
        setResult(validation);
      }
    );
  }, [cancel, composing, draft, persisted, result, saving, sessionId, stale]);

  const { fullName, username } = errors;
  useEffect(() => {
    form.setErrorMap({ onChange: { fields: { fullName, username } } });
  }, [form, fullName, username]);
  return {
    form,
    startComposition,
    endComposition,
    cancel,
    dirty,
    save,
    canSave: !(composing || stale || saving) && result?.status === "ok",
    errors,
    saving,
    validating: composing || Boolean(draft && !result && !stale),
  };
}

export function useProfile() {
  const session = useSessionDetails();
  const id = session?.id ?? "";
  const persisted = useMemo(
    () => ({
      fullName: session?.name ?? "",
      username: session?.username ?? "",
    }),
    [session?.name, session?.username]
  );
  const identity = useIdentity(id, persisted);
  const [editor, setEditor] = useState<ProfileEditor>("idle");
  const verifyCredential = useCallback(
    (kind: "password" | "pin", value: string) =>
      authClient.VerifyProfileCredential(id, kind, value),
    [id]
  );
  const changePassword = useCallback(
    (version: string, current: string, password: string, pin: string) =>
      authClient.ChangePassword(id, version, current, password, pin),
    [id]
  );
  const changePin = useCallback(
    (version: string, current: string, pin: string) =>
      authClient.ChangePin(id, version, current, pin),
    [id]
  );
  return {
    state: { editor, identity },
    actions: { setEditor, verifyCredential, changePassword, changePin },
    meta: {
      loading: !session,
      disabled:
        !session ||
        editor !== "idle" ||
        identity.saving ||
        identity.dirty ||
        identity.validating ||
        Boolean(identity.errors.account),
    },
  };
}
