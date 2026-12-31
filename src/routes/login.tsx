import {
  revalidateLogic,
  useField,
  useForm,
  useSelector,
} from "@tanstack/react-form";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import type { ChangeEvent, PropsWithChildren, SubmitEvent } from "react";
import { createContext, use, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { LoginSetupForm } from "@/components/auth/login-setup-form";
import { requireSignedOut } from "@/components/auth/require-signed-out";
import { AuthLayout } from "@/components/commons/auth/auth-layout";
import { PasswordField } from "@/components/commons/auth/password-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActionFeedback } from "@/hooks/use-action-feedback";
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
  const username = useField({
    form,
    name: "username",
    validators: {
      onDynamic: ({ value }) => {
        if (!value.trim()) {
          return "usernameRequired" as const;
        }
        if (!usernameSchema.safeParse(value).success) {
          return "invalidUsername" as const;
        }
      },
    },
  });
  const password = useField({
    form,
    name: "password",
    validators: {
      onDynamic: ({ value }) =>
        value.trim() ? undefined : ("passwordRequired" as const),
    },
  });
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
    state: {
      setup,
      values: {
        username: username.state.value,
        password: password.state.value,
      },
      errors: {
        username: username.state.meta.errors[0],
        password: password.state.meta.errors[0],
      },
      error,
    },
    actions: {
      reset,
      submit,
      changeUsername: username.handleChange,
      changePassword: password.handleChange,
    },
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
        {...login.state.values}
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
function useLoginInput(name: "username" | "password") {
  const { t } = useTranslation();
  const { state, actions } = useLogin();
  const change =
    name === "username" ? actions.changeUsername : actions.changePassword;
  const issue = state.errors[name];
  const onChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      change(event.currentTarget.value);
    },
    [change]
  );
  return {
    name,
    onChange,
    value: state.values[name],
    error: issue ? t(`pages.login.${issue}`) : undefined,
  };
}
function Username() {
  const { t } = useTranslation();
  const { error, ...input } = useLoginInput("username");
  return (
    <div className="grid gap-2">
      <Label htmlFor="username">{t("components.auth.username")}</Label>
      <Input
        {...input}
        aria-describedby={error ? "username-error" : undefined}
        aria-invalid={Boolean(error)}
        autoCapitalize="none"
        autoComplete="username"
        className="min-h-12"
        id="username"
        required
      />
      {error ? (
        <p
          className="text-destructive text-sm"
          id="username-error"
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
function Password() {
  const input = useLoginInput("password");
  return <PasswordField {...input} autoComplete="current-password" />;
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
