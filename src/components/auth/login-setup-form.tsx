import { useForm, useSelector } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import type { ChangeEvent, SubmitEvent } from "react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { PasswordField } from "@/components/commons/auth/password-field";
import { Button } from "@/components/ui/button";
import { useActionFeedback } from "@/hooks/use-action-feedback";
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

export function LoginSetupForm({
  setup,
  username,
  password,
  onReset,
}: SetupProps) {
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
  if (setup.status === "passwordRequired" && !replacement) {
    return (
      <TemporaryPassword
        needsPin={setup.needsPin}
        onCancel={cancel}
        onSave={changePassword}
      />
    );
  }
  return <InitialPin onCancel={cancel} onFinish={finishPin} />;
}

interface PasswordProps {
  needsPin: boolean;
  onCancel: () => void;
  onSave: (value: string) => Promise<void>;
}

function focusPassword(element: HTMLFormElement | null) {
  element?.querySelector("input")?.focus();
}

function TemporaryPassword({ needsPin, onCancel, onSave }: PasswordProps) {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: { password: "", confirmation: "" },
    onSubmit: ({ value }) => onSave(value.password),
    validators: {
      onSubmit: ({ value }) => {
        if (!passwordSchema.safeParse(value.password).success) {
          return "shortPassword" as const;
        }
        if (!replacementPasswordSchema.safeParse(value.password).success) {
          return "reuseTemporary" as const;
        }
        if (value.password !== value.confirmation) {
          return "passwordMismatch" as const;
        }
      },
    },
  });
  const messages = {
    reuseTemporary: t("pages.login.reuseTemporary"),
    shortPassword: t("pages.setup.shortPassword"),
    passwordMismatch: t("pages.setup.passwordMismatch"),
  };
  const values = useSelector(form.store, (state) => state.values);
  const pending = useSelector(form.store, (state) => state.isSubmitting);
  const error = useSelector(form.store, (state) => state.errors[0]);
  const change = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const { name, value } = event.currentTarget;
      form.setFieldValue(
        name === "password" ? "password" : "confirmation",
        value
      );
    },
    [form]
  );
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!form.state.isSubmitting) {
        await form.handleSubmit();
      }
    },
    [form]
  );
  return (
    <form noValidate onSubmit={submit} ref={focusPassword}>
      <fieldset className="grid min-w-0 gap-5" disabled={pending}>
        <legend className="mb-5 text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("pages.login.changeTemporary")}
        </legend>
        <PasswordField
          autoComplete="new-password"
          label={t("pages.forgotPassword.newPassword")}
          name="password"
          onChange={change}
          value={values.password}
        />
        <PasswordField
          autoComplete="new-password"
          label={t("pages.users.confirmPassword")}
          name="confirmation"
          onChange={change}
          value={values.confirmation}
        />
        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {messages[error]}
          </p>
        ) : null}
        <Button className="min-h-12" type="submit">
          {t(needsPin ? "components.auth.continue" : "pages.login.submit")}
        </Button>
        <Button onClick={onCancel} type="button" variant="ghost">
          {t("common.cancel")}
        </Button>
      </fieldset>
    </form>
  );
}
