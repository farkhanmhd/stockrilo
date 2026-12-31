import { createFileRoute, Link } from "@tanstack/react-router";
import type { ChangeEvent, SubmitEvent } from "react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  RecoveryCode,
  useRecoveryGuard,
} from "@/components/auth/recovery-code";
import { requireSignedOut } from "@/components/auth/require-signed-out";
import { AuthLayout } from "@/components/commons/auth/auth-layout";
import {
  PasswordField,
  RecoveryField,
} from "@/components/commons/auth/password-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useSettings } from "@/modules/settings/hooks/use-settings";
import {
  passwordSchema,
  usernameSchema,
  usersClient,
} from "@/modules/users/users.client";

const emptyForm = { username: "", recoveryCode: "", password: "", confirm: "" };
type Step = "verify" | "password";

function focusHeading(node: HTMLHeadingElement | null) {
  node?.focus();
}

function validate(values: typeof emptyForm, step: Step) {
  if (!values.username.trim()) {
    return { field: "username", key: "pages.login.usernameRequired" } as const;
  }
  if (!usernameSchema.safeParse(values.username).success) {
    return { field: "username", key: "pages.login.invalidUsername" } as const;
  }
  if (!values.recoveryCode.trim()) {
    return {
      field: "recoveryCode",
      key: "pages.forgotPassword.codeRequired",
    } as const;
  }
  if (step === "verify") {
    return null;
  }
  if (!passwordSchema.safeParse(values.password).success) {
    return { field: "password", key: "pages.setup.shortPassword" } as const;
  }
  if (values.password !== values.confirm) {
    return { field: "confirm", key: "pages.setup.passwordMismatch" } as const;
  }
  return null;
}

function ResetForm() {
  const { t } = useTranslation();
  const notify = useActionFeedback();
  const [values, setValues] = useState(emptyForm);
  const [step, setStep] = useState<Step>("verify");
  const [pending, setPending] = useState(false);
  useRecoveryGuard(step === "password" && pending);
  const [code, setCode] = useState("");
  const [issue, setIssue] = useState<
    | ReturnType<typeof validate>
    | { field: "password"; key: "pages.login.reuseTemporary" }
  >(null);
  const [error, setError] = useState<"invalid" | "unavailable" | null>(null);
  const back = useCallback(() => {
    setStep("verify");
    setValues((current) => ({ ...emptyForm, username: current.username }));
    setError(null);
    setIssue(null);
  }, []);
  const change = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.currentTarget;
    setValues((current) => ({ ...current, [name]: value }));
    setError(null);
    setIssue(null);
  }, []);
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (pending) {
        return;
      }
      const problem = validate(values, step);
      setIssue(problem);
      setError(null);
      if (problem) {
        const input = event.currentTarget.elements.namedItem(problem.field);
        if (input instanceof HTMLInputElement) {
          input.focus();
        }
        return;
      }
      setPending(true);
      try {
        if (step === "verify") {
          if (
            await usersClient.VerifyRecoveryCode(
              values.username,
              values.recoveryCode
            )
          ) {
            setStep("password");
          } else {
            setError("invalid");
          }
          return;
        }
        const result = await usersClient.ResetPassword(
          values.username,
          values.recoveryCode,
          values.password
        );
        if (result.status === "reset") {
          setValues(emptyForm);
          setCode(result.recoveryCode);
          notify("passwordRecovered");
        } else if (result.status === "invalidPassword") {
          setIssue({ field: "password", key: "pages.login.reuseTemporary" });
        } else {
          if (result.status === "invalid") {
            back();
          }
          setError(result.status);
        }
      } catch {
        setError("unavailable");
      } finally {
        setPending(false);
      }
    },
    [back, notify, pending, step, values]
  );
  if (code) {
    return (
      <RecoveryCode
        code={code}
        note={t("pages.forgotPassword.saveCode")}
        title={t("pages.forgotPassword.success")}
      />
    );
  }
  function field(name: keyof typeof emptyForm) {
    return {
      name,
      value: values[name],
      onChange: change,
      error: issue?.field === name ? t(issue.key) : undefined,
    };
  }
  const { error: usernameError, ...username } = field("username");
  const verifying = step === "verify";
  const action = verifying
    ? "components.auth.continue"
    : "pages.forgotPassword.submit";
  const busy = verifying
    ? "pages.forgotPassword.verifying"
    : "pages.forgotPassword.saving";
  return (
    <form aria-busy={pending} noValidate onSubmit={submit}>
      <fieldset className="flex min-w-0 flex-col gap-5" disabled={pending}>
        <div className="grid gap-2">
          <div aria-hidden="true" className="mb-2 flex gap-2">
            <span className="bg-primary h-1 flex-1 rounded-full" />
            <span
              className={
                verifying
                  ? "bg-muted h-1 flex-1 rounded-full"
                  : "bg-primary h-1 flex-1 rounded-full"
              }
            />
          </div>
          <p className="text-muted-foreground text-sm">
            {t("pages.setup.progress", { step: verifying ? 1 : 2, total: 2 })}
          </p>
          <h2
            className="text-2xl font-semibold tracking-tight outline-none sm:text-3xl"
            key={step}
            ref={focusHeading}
            tabIndex={-1}
          >
            {verifying
              ? t("pages.forgotPassword.verify")
              : t("pages.forgotPassword.title")}
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {verifying
              ? t("pages.forgotPassword.description")
              : t("pages.forgotPassword.account", {
                  username: values.username.trim(),
                })}
          </p>
        </div>
        {verifying ? (
          <>
            <div className="grid gap-2">
              <Label htmlFor="username">{t("components.auth.username")}</Label>
              <Input
                {...username}
                aria-describedby={usernameError ? "username-error" : undefined}
                aria-invalid={Boolean(usernameError)}
                autoCapitalize="none"
                autoComplete="username"
                className="min-h-12"
                id="username"
                required
              />
              {usernameError ? (
                <p
                  className="text-destructive text-sm"
                  id="username-error"
                  role="alert"
                >
                  {usernameError}
                </p>
              ) : null}
            </div>
            <RecoveryField {...field("recoveryCode")} />
          </>
        ) : (
          <>
            <PasswordField
              {...field("password")}
              autoComplete="new-password"
              label={t("pages.forgotPassword.newPassword")}
            />
            <PasswordField
              {...field("confirm")}
              autoComplete="new-password"
              label={t("pages.setup.confirm")}
            />
          </>
        )}
        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {t(`pages.forgotPassword.${error}`)}
          </p>
        ) : null}
        <Button className="mt-2 min-h-12" type="submit">
          {t(pending ? busy : action)}
        </Button>
        {verifying && !pending ? (
          <Link
            className={buttonVariants({
              variant: "ghost",
              className: "min-h-12",
            })}
            replace
            to="/login"
          >
            {t("pages.forgotPassword.back")}
          </Link>
        ) : null}
        {verifying ? null : (
          <Button
            className="min-h-12"
            onClick={back}
            type="button"
            variant="ghost"
          >
            {t("pages.setup.back")}
          </Button>
        )}
      </fieldset>
    </form>
  );
}

function ForgotPasswordPage() {
  const { settings } = useSettings();
  return (
    <AuthLayout.Root>
      <AuthLayout.Header>
        <AuthLayout.BusinessName name={settings?.businessName} />
        <AuthLayout.LocalDate />
      </AuthLayout.Header>
      <AuthLayout.Content>
        <ResetForm />
      </AuthLayout.Content>
    </AuthLayout.Root>
  );
}

export const Route = createFileRoute("/forgot-password")({
  beforeLoad: requireSignedOut,
  component: ForgotPasswordPage,
});
