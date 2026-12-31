import {
  revalidateLogic,
  useField,
  useForm,
  useSelector,
} from "@tanstack/react-form";
import type { ChangeEvent, SubmitEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { PasswordField } from "@/components/commons/auth/password-field";
import { SettingsActionRow } from "@/components/commons/settings/settings-group";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type { ChangePasswordValues } from "./credential-model";
import { validatePasswords } from "./credential-model";
import { PinDialogStep } from "./pin-step";
import { useProfileContext } from "./profile-context";
import { useCredentialEditor } from "./use-credential-editor";

type WorkflowProps = Pick<ReturnType<typeof useCredentialEditor>, "run">;
interface Approval {
  currentPassword: string;
  newPassword: string;
  version: string;
}
interface PasswordFormProps extends WorkflowProps {
  /** Passes the verified account version and password inputs to the PIN approval step. */
  onVerified: (approval: Approval) => void;
}
const defaultValues: ChangePasswordValues = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

function usePasswordForm({ run, onVerified }: PasswordFormProps) {
  const {
    actions: { verifyCredential },
  } = useProfileContext();
  const [error, setError] = useState<
    "incorrectPassword" | "stale" | "storageError" | null
  >(null);
  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: ({ value }) => validatePasswords(value) },
    listeners: { onChange: () => setError(null) },
    onSubmit: async ({ value: { currentPassword, newPassword } }) => {
      const result = await run(verifyCredential("password", currentPassword));
      if (result.status === "ok") {
        onVerified({ currentPassword, newPassword, version: result.version });
        return;
      }
      setError(
        result.status === "incorrectPassword" || result.status === "stale"
          ? result.status
          : "storageError"
      );
    },
  });
  const errors = useSelector(form.store, (state) => state.errorMap.onDynamic);
  const pending = useSelector(form.store, (state) => state.isSubmitting);
  const attempts = useSelector(form.store, (state) => state.submissionAttempts);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (attempts > 0 && !pending) {
      formRef.current
        ?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')
        ?.focus();
    }
  }, [attempts, pending]);
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!form.state.isSubmitting) {
        setError(null);
        await form.handleSubmit();
      }
    },
    [form]
  );
  return { form, error, errors, pending, submit, formRef };
}

function usePasswordInput(
  { form, errors, error }: ReturnType<typeof usePasswordForm>,
  name: keyof ChangePasswordValues
) {
  const { t } = useTranslation();
  const { state, handleChange } = useField({ form, name });
  const onChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) =>
      handleChange(event.currentTarget.value),
    [handleChange]
  );
  const issue = errors?.[name];
  let message = issue ? t(issue) : undefined;
  if (name === "currentPassword" && error === "incorrectPassword") {
    message = t("pages.profile.errors.incorrectPassword");
  }
  return {
    name,
    value: state.value,
    autoComplete:
      name === "currentPassword" ? "current-password" : "new-password",
    error: message,
    onChange,
  };
}

function PasswordForm(props: PasswordFormProps) {
  const { t } = useTranslation();
  const state = usePasswordForm(props);
  const current = usePasswordInput(state, "currentPassword");
  const next = usePasswordInput(state, "newPassword");
  const confirmation = usePasswordInput(state, "confirmPassword");
  return (
    <form
      aria-busy={state.pending}
      className="grid gap-6"
      noValidate
      onSubmit={state.submit}
      ref={state.formRef}
    >
      <AlertDialogHeader>
        <AlertDialogTitle>
          {t("pages.profile.password.action")}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {t("pages.profile.password.description")}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <fieldset className="grid min-w-0 gap-4" disabled={state.pending}>
        <PasswordField
          {...current}
          label={t("pages.profile.password.currentPassword")}
        />
        <PasswordField
          {...next}
          label={t("pages.profile.password.newPassword")}
        />
        <PasswordField {...confirmation} label={t("pages.setup.confirm")} />
        {state.error && state.error !== "incorrectPassword" ? (
          <p className="text-destructive text-sm" role="alert">
            {t(`pages.profile.errors.${state.error}`)}
          </p>
        ) : null}
      </fieldset>
      <AlertDialogFooter className="[@media(max-height:580px)]:flex-row [@media(max-height:580px)]:justify-end">
        <AlertDialogCancel disabled={state.pending} type="button">
          {t("common.cancel")}
        </AlertDialogCancel>
        <AlertDialogAction disabled={state.pending} type="submit">
          {t("components.auth.continue")}
        </AlertDialogAction>
      </AlertDialogFooter>
    </form>
  );
}

function PasswordWorkflow({ run }: WorkflowProps) {
  const notify = useActionFeedback();
  const { t } = useTranslation();
  const {
    actions: { changePassword, setEditor },
  } = useProfileContext();
  const [approval, setApproval] = useState<Approval | null>(null);
  const submit = useCallback(
    async (pin: string) => {
      if (!approval) {
        return false;
      }
      const result = await run(
        changePassword(
          approval.version,
          approval.currentPassword,
          approval.newPassword,
          pin
        )
      );
      if (result.status === "incorrectPin") {
        return false;
      }
      if (result.status !== "ok") {
        return t(
          result.status === "storageError"
            ? "pages.profile.errors.storageError"
            : "pages.profile.errors.stale"
        );
      }
      setEditor("idle");
      notify("passwordChanged");
      return true;
    },
    [approval, changePassword, notify, run, setEditor, t]
  );
  if (!approval) {
    return <PasswordForm onVerified={setApproval} run={run} />;
  }
  return (
    <PinDialogStep
      action={t("pages.profile.password.approval.confirm")}
      description={t("pages.profile.password.approval.description")}
      onSubmit={submit}
      title={t("pages.profile.password.approval.title")}
    />
  );
}

export function ChangePasswordDialog() {
  const { t } = useTranslation();
  const editor = useCredentialEditor("password");
  return (
    <AlertDialog onOpenChange={editor.onOpenChange} open={editor.open}>
      <AlertDialogTrigger
        disabled={editor.disabled}
        render={<SettingsActionRow />}
      >
        {t("pages.profile.password.action")}
      </AlertDialogTrigger>
      <AlertDialogContent
        aria-busy={editor.pending}
        className="p-0"
        initialFocus={editor.initialFocus}
        ref={editor.content}
      >
        <ScrollArea className="max-h-[calc(100dvh-2rem)] [&_[data-slot=scroll-area-viewport]]:max-h-[inherit]">
          <div className="p-6">
            {editor.open ? <PasswordWorkflow run={editor.run} /> : null}
          </div>
        </ScrollArea>
      </AlertDialogContent>
    </AlertDialog>
  );
}
