import { useForm, useSelector } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import type { PropsWithChildren, SubmitEvent } from "react";
import { createContext, use, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { PasswordField } from "@/components/commons/auth/password-field";
import { Button } from "@/components/ui/button";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import type { LoginResult, LoginSetup } from "@/modules/auth/auth.client";
import { authClient } from "@/modules/auth/auth.client";
import {
  passwordSchema,
  replacementPasswordSchema,
} from "@/modules/users/users.client";
import { InitialPin } from "./initial-pin";

interface SetupProps {
  onReset: (reason?: "expired" | "unavailable") => void;
  password: string;
  setup: Extract<LoginResult, { userId: string }>;
  username: string;
}

function useLoginSetup({ setup, username, password, onReset }: SetupProps) {
  const navigate = useNavigate();
  const notify = useActionFeedback();
  const [replacement, setReplacement] = useState<string>();
  const cancel = useCallback(() => onReset(), [onReset]);
  const finish = useCallback(
    async (credentials: Omit<LoginSetup, "version">) => {
      try {
        const result = await authClient.CompleteLogin(
          setup.userId,
          username,
          password,
          { ...credentials, version: setup.version }
        );
        if (result.status !== "ok") {
          onReset(result.status === "invalid" ? "expired" : "unavailable");
          return;
        }
        await navigate({ to: "/app", replace: true });
        notify(credentials.pin ? "pinCreated" : "signedIn");
      } catch {
        onReset("unavailable");
      }
    },
    [setup.userId, setup.version, username, password, navigate, notify, onReset]
  );
  const finishPin = useCallback(
    (pin: string) => finish({ pin, newPassword: replacement }),
    [finish, replacement]
  );
  const changePassword = useCallback(
    async (newPassword: string) => {
      if (setup.status === "passwordRequired" && setup.needsPin) {
        setReplacement(newPassword);
        return;
      }
      await finish({ newPassword });
    },
    [finish, setup]
  );
  return {
    actions: { cancel, finishPin, changePassword },
    state: {
      passwordRequired: setup.status === "passwordRequired" && !replacement,
      needsPin: setup.status === "passwordRequired" && setup.needsPin,
    },
  };
}
export function LoginSetupForm(props: SetupProps) {
  const { state, actions } = useLoginSetup(props);
  if (!state.passwordRequired) {
    return (
      <InitialPin onCancel={actions.cancel} onFinish={actions.finishPin} />
    );
  }
  return (
    <TemporaryPassword.Root
      needsPin={state.needsPin}
      onCancel={actions.cancel}
      onSave={actions.changePassword}
    >
      <TemporaryPassword.Password />
      <TemporaryPassword.Confirmation />
      <TemporaryPassword.Actions />
    </TemporaryPassword.Root>
  );
}
interface PasswordProps {
  needsPin: boolean;
  onCancel: () => void;
  onSave: (value: string) => Promise<void>;
}

function focusPassword(element: HTMLFormElement | null) {
  element?.querySelector("input")?.focus();
}

function useReplacementForm({ needsPin, onCancel, onSave }: PasswordProps) {
  const form = useForm({
    defaultValues: { password: "", confirmation: "" },
    onSubmit: ({ value }) => onSave(value.password),
    validators: {
      onSubmit: ({ value }) => {
        if (!passwordSchema.safeParse(value.password).success) {
          return { fields: { password: "shortPassword" as const } };
        }
        if (!replacementPasswordSchema.safeParse(value.password).success) {
          return {
            fields: { password: "reuseTemporary" as const },
          };
        }
        if (value.password !== value.confirmation) {
          return {
            fields: { confirmation: "passwordMismatch" as const },
          };
        }
      },
    },
  });
  const pending = useSelector(form.store, (state) => state.isSubmitting);
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!form.state.isSubmitting) {
        await form.handleSubmit();
      }
    },
    [form]
  );
  return { state: { form, needsPin, pending }, actions: { submit, onCancel } };
}
const ReplacementContext = createContext<ReturnType<
  typeof useReplacementForm
> | null>(null);
function useReplacement() {
  const context = use(ReplacementContext);
  if (!context) {
    throw new Error("Missing TemporaryPassword.Root");
  }
  return context;
}
function Root({ children, ...props }: PropsWithChildren<PasswordProps>) {
  const { t } = useTranslation();
  const value = useReplacementForm(props);
  return (
    <ReplacementContext value={value}>
      <form noValidate onSubmit={value.actions.submit} ref={focusPassword}>
        <fieldset className="grid min-w-0 gap-5" disabled={value.state.pending}>
          <legend className="mb-5 text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("pages.login.changeTemporary")}
          </legend>
          {children}
        </fieldset>
      </form>
    </ReplacementContext>
  );
}
function ReplacementField({
  name,
  label,
}: {
  name: "password" | "confirmation";
  label: string;
}) {
  const {
    state: { form },
  } = useReplacement();
  const { t } = useTranslation();
  const { onFieldChange } = useFieldOnChange();
  return (
    <form.Field name={name}>
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        const [issue] = field.state.meta.errors;
        const messages = {
          reuseTemporary: t("pages.login.reuseTemporary"),
          shortPassword: t("pages.setup.shortPassword"),
          passwordMismatch: t("pages.setup.passwordMismatch"),
        };
        return (
          <PasswordField
            autoComplete="new-password"
            error={invalid && issue ? messages[issue] : undefined}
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
function Password() {
  const { t } = useTranslation();
  return (
    <ReplacementField
      label={t("pages.forgotPassword.newPassword")}
      name="password"
    />
  );
}
function Confirmation() {
  const { t } = useTranslation();
  return (
    <ReplacementField
      label={t("pages.users.confirmPassword")}
      name="confirmation"
    />
  );
}
function Actions() {
  const {
    state: { needsPin },
    actions: { onCancel },
  } = useReplacement();
  const { t } = useTranslation();
  return (
    <>
      <Button className="min-h-12" type="submit">
        {t(needsPin ? "components.auth.continue" : "pages.login.submit")}
      </Button>
      <Button onClick={onCancel} type="button" variant="ghost">
        {t("common.cancel")}
      </Button>
    </>
  );
}
const TemporaryPassword = { Root, Password, Confirmation, Actions };
