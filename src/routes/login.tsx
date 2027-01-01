import { revalidateLogic, useForm, useSelector } from "@tanstack/react-form";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import type { PropsWithChildren, SubmitEvent } from "react";
import { createContext, use, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { LoginSetupForm } from "@/components/auth/login-setup-form";
import { requireSignedOut } from "@/components/auth/require-signed-out";
import { AuthLayout } from "@/components/commons/auth/auth-layout";
import { PasswordField } from "@/components/commons/auth/password-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import type { LoginResult } from "@/modules/auth/auth.client";
import { authClient } from "@/modules/auth/auth.client";
import { useSettings } from "@/modules/settings/hooks/use-settings";
import { usernameSchema } from "@/modules/users/users.client";

function useLoginForm() {
  const navigate = useNavigate();
  const notify = useActionFeedback();
  const [error, setError] = useState<
    "invalid" | "unavailable" | "expired" | null
  >(null);
  const [setup, setSetup] = useState<Extract<
    LoginResult,
    { userId: string }
  > | null>(null);
  const form = useForm({
    defaultValues: { username: "", password: "" },
    validationLogic: revalidateLogic(),
    listeners: { onChange: () => setError(null) },
    onSubmit: async ({ value }) => {
      setError(null);
      try {
        const result = await authClient.BeginLogin(
          value.username,
          value.password
        );
        if (result.status === "signedIn") {
          await navigate({ to: "/app", replace: true });
          notify("signedIn");
        } else if ("userId" in result) {
          setSetup(result);
        } else {
          setError("invalid");
        }
      } catch {
        setError("unavailable");
      }
    },
  });
  const reset = useCallback(
    (reason?: "expired" | "unavailable") => {
      form.reset();
      setSetup(null);
      setError(reason ?? null);
    },
    [form]
  );
  const pending = useSelector(form.store, (state) => state.isSubmitting);
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!form.state.isSubmitting) {
        const element = event.currentTarget;
        await form.handleSubmit();
        if (!form.state.isValid) {
          requestAnimationFrame(() =>
            element
              .querySelector<HTMLInputElement>('input[aria-invalid="true"]')
              ?.focus()
          );
        }
      }
    },
    [form]
  );
  return {
    state: { form, setup, error },
    actions: { reset, submit },
    meta: { pending },
  };
}
const LoginContext = createContext<ReturnType<typeof useLoginForm> | null>(
  null
);
function useLogin() {
  const context = use(LoginContext);
  if (!context) {
    throw new Error("Missing LoginForm.Root");
  }
  return context;
}
function Root({ children }: PropsWithChildren) {
  const login = useLoginForm();
  if (login.state.setup) {
    return (
      <LoginSetupForm
        {...login.state.form.state.values}
        onReset={login.actions.reset}
        setup={login.state.setup}
      />
    );
  }
  return (
    <LoginContext value={login}>
      <form
        aria-busy={login.meta.pending}
        noValidate
        onSubmit={login.actions.submit}
      >
        <fieldset
          className="flex min-w-0 flex-col gap-5"
          disabled={login.meta.pending}
        >
          {children}
        </fieldset>
      </form>
    </LoginContext>
  );
}
function Username() {
  const {
    state: { form },
  } = useLogin();
  const { t } = useTranslation();
  const { onFieldChange } = useFieldOnChange();
  return (
    <form.Field
      name="username"
      validators={{
        onDynamic: ({ value }) => {
          if (!value.trim()) {
            return "pages.login.usernameRequired" as const;
          }
          if (!usernameSchema.safeParse(value).success) {
            return "pages.login.invalidUsername" as const;
          }
        },
      }}
    >
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        const [issue] = field.state.meta.errors;
        return (
          <Field className="gap-2" data-invalid={invalid}>
            <FieldLabel htmlFor={field.name}>
              {t("components.auth.username")}
            </FieldLabel>
            <Input
              aria-describedby={invalid ? "username-error" : undefined}
              aria-invalid={invalid}
              autoCapitalize="none"
              autoComplete="username"
              className="min-h-12"
              id={field.name}
              name={field.name}
              onBlur={field.handleBlur}
              onChange={onFieldChange(field.handleChange)}
              required
              value={field.state.value}
            />
            <FieldError
              errors={[invalid && issue ? t(issue) : undefined]}
              id="username-error"
            />
          </Field>
        );
      }}
    </form.Field>
  );
}
function Password() {
  const {
    state: { form },
  } = useLogin();
  const { t } = useTranslation();
  const { onFieldChange } = useFieldOnChange();
  return (
    <form.Field
      name="password"
      validators={{
        onDynamic: ({ value }) =>
          value.trim() ? undefined : ("pages.login.passwordRequired" as const),
      }}
    >
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        return (
          <PasswordField
            error={invalid ? t("pages.login.passwordRequired") : undefined}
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
function LoginError() {
  const { t } = useTranslation();
  const { state } = useLogin();
  return state.error ? (
    <p className="text-destructive text-sm" role="alert">
      {t(`pages.login.${state.error}`)}
    </p>
  ) : null;
}
const LoginForm = { Root, Username, Password, Error: LoginError };

function LoginPage() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  return (
    <AuthLayout.Root>
      <AuthLayout.Header>
        <AuthLayout.BusinessName name={settings?.businessName} />
        <AuthLayout.LocalDate />
      </AuthLayout.Header>
      <AuthLayout.Content>
        <LoginForm.Root>
          <h2 className="mb-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("pages.login.title")}
          </h2>
          <LoginForm.Username />
          <LoginForm.Password />
          <Link
            className={buttonVariants({
              variant: "link",
              className: "-my-3 min-h-11 self-end px-0",
            })}
            to="/forgot-password"
          >
            {t("pages.login.forgotPassword")}
          </Link>
          <LoginForm.Error />
          <Button className="mt-2 min-h-12" type="submit">
            {t("pages.login.submit")}
          </Button>
        </LoginForm.Root>
      </AuthLayout.Content>
    </AuthLayout.Root>
  );
}
export const Route = createFileRoute("/login")({
  beforeLoad: requireSignedOut,
  component: LoginPage,
});
