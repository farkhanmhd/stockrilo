import { revalidateLogic, useForm, useSelector } from "@tanstack/react-form";
import type { PropsWithChildren, SubmitEvent } from "react";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { PasswordField } from "@/components/commons/auth/password-field";
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import { CredentialDialog, useCredentialDialog } from "./credential-dialog";
import type { ChangePasswordValues } from "./credential-model";
import { validatePasswords } from "./credential-model";
import { PinDialogStep } from "./pin-step";
import { useProfileContext } from "./profile-context";

interface Approval {
  currentPassword: string;
  newPassword: string;
  version: string;
}
interface PasswordFormProps {
  /** Passes the verified account version and password inputs to the PIN approval step. */
  onVerified: (approval: Approval) => void;
}
type ValidationIssues = NonNullable<ReturnType<typeof validatePasswords>>;
interface PasswordIssues extends Omit<ValidationIssues, "currentPassword"> {
  currentPassword?:
    | ValidationIssues["currentPassword"]
    | "pages.profile.errors.incorrectPassword";
}
const defaultValues: ChangePasswordValues = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

function usePasswordForm({ onVerified }: PasswordFormProps) {
  const { run } = useCredentialDialog();
  const {
    actions: { verifyCredential },
  } = useProfileContext();
  const [error, setError] = useState<"stale" | "storageError" | null>(null);
  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: ({ value }): { fields: PasswordIssues } | undefined => {
        const fields = validatePasswords(value);
        return fields ? { fields } : undefined;
      },
    },
    listeners: { onChange: () => setError(null) },
    onSubmit: async ({ formApi, value: { currentPassword, newPassword } }) => {
      const result = await run(verifyCredential("password", currentPassword));
      if (result.status === "ok") {
        onVerified({ currentPassword, newPassword, version: result.version });
        return;
      }
      if (result.status === "incorrectPassword") {
        formApi.setErrorMap({
          onDynamic: {
            fields: {
              currentPassword: "pages.profile.errors.incorrectPassword",
            },
          },
        });
        return;
      }
      setError(result.status === "stale" ? result.status : "storageError");
    },
  });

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
  return { form, error, pending, submit, formRef };
}

const PasswordContext = createContext<ReturnType<
  typeof usePasswordForm
> | null>(null);
function usePassword() {
  const state = use(PasswordContext);
  if (!state) {
    throw new Error("Missing PasswordForm.Root");
  }
  return state;
}
function PasswordInput({
  name,
  label,
}: {
  name: keyof ChangePasswordValues;
  label: string;
}) {
  const { form, pending } = usePassword();
  const { t } = useTranslation();
  const { onFieldChange } = useFieldOnChange();
  return (
    <form.Field name={name}>
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        const [issue] = field.state.meta.errors;
        let message: string | undefined;
        if (invalid && issue) {
          message =
            issue === "pages.profile.errors.incorrectPassword"
              ? t("pages.profile.errors.incorrectPassword")
              : t(issue);
        }
        return (
          <PasswordField
            autoComplete={
              name === "currentPassword" ? "current-password" : "new-password"
            }
            disabled={pending}
            error={message}
            label={label}
            name={field.name}
            onBlur={field.handleBlur}
            onChange={onFieldChange(field.handleChange)}
            value={field.state.value}
          />
        );
      }}
    </form.Field>
  );
}
function PasswordRoot({
  children,
  ...props
}: PropsWithChildren<PasswordFormProps>) {
  const state = usePasswordForm(props);
  return (
    <PasswordContext value={state}>
      <form
        aria-busy={state.pending}
        className="grid gap-6"
        noValidate
        onSubmit={state.submit}
        ref={state.formRef}
      >
        {children}
      </form>
    </PasswordContext>
  );
}
function PasswordError() {
  const state = usePassword();
  const { t } = useTranslation();
  return state.error ? (
    <p className="text-destructive text-sm" role="alert">
      {t(`pages.profile.errors.${state.error}`)}
    </p>
  ) : null;
}
function PasswordActions() {
  const state = usePassword();
  const { t } = useTranslation();
  return (
    <AlertDialogFooter className="[@media(max-height:580px)]:flex-row [@media(max-height:580px)]:justify-end">
      <AlertDialogCancel disabled={state.pending} type="button">
        {t("common.cancel")}
      </AlertDialogCancel>
      <AlertDialogAction disabled={state.pending} type="submit">
        {t("components.auth.continue")}
      </AlertDialogAction>
    </AlertDialogFooter>
  );
}
const PasswordForm = {
  Root: PasswordRoot,
  Input: PasswordInput,
  Error: PasswordError,
  Actions: PasswordActions,
};
function PasswordWorkflow() {
  const { run } = useCredentialDialog();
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
    return (
      <PasswordForm.Root onVerified={setApproval}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("pages.profile.password.action")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("pages.profile.password.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <fieldset className="grid min-w-0 gap-4">
          <PasswordForm.Input
            label={t("pages.profile.password.currentPassword")}
            name="currentPassword"
          />
          <PasswordForm.Input
            label={t("pages.profile.password.newPassword")}
            name="newPassword"
          />
          <PasswordForm.Input
            label={t("pages.setup.confirm")}
            name="confirmPassword"
          />
          <PasswordForm.Error />
        </fieldset>
        <PasswordForm.Actions />
      </PasswordForm.Root>
    );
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
  return (
    <CredentialDialog.Root name="password">
      <CredentialDialog.Trigger>
        {t("pages.profile.password.action")}
      </CredentialDialog.Trigger>
      <CredentialDialog.Content>
        <PasswordWorkflow />
      </CredentialDialog.Content>
    </CredentialDialog.Root>
  );
}
