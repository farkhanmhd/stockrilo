import { createFileRoute, redirect } from "@tanstack/react-router";
import type { PropsWithChildren } from "react";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  RecoveryCode,
  useRecoveryGuard,
} from "@/components/auth/recovery-code";
import { steps } from "@/components/auth/setup/model";
import { SetupProvider, useSetup } from "@/components/auth/setup/provider";
import { screens } from "@/components/auth/setup/steps";
import { AuthLayout } from "@/components/commons/auth/auth-layout";
import { Button } from "@/components/ui/button";
import { isStorageAvailable } from "@/lib/storage-available";
import { settingsClient } from "@/modules/settings/settings.client";
import { usersClient } from "@/modules/users/users.client";

function focusHeading(node: HTMLHeadingElement | null) {
  node?.focus();
}
function Root({ children }: PropsWithChildren) {
  const { state, actions, meta } = useSetup();
  const { t } = useTranslation();
  useRecoveryGuard(state.step === "summary" && meta.pending);
  if (state.code) {
    return (
      <RecoveryCode
        code={state.code}
        note={t("pages.setup.codeNote")}
        title={t("pages.setup.saveCode")}
      />
    );
  }
  return (
    <form
      aria-busy={meta.pending}
      noValidate
      onSubmit={actions.submit}
      ref={meta.formRef}
    >
      <fieldset className="flex min-w-0 flex-col gap-5" disabled={meta.pending}>
        {children}
      </fieldset>
    </form>
  );
}
function Progress() {
  const { state } = useSetup();
  const { t } = useTranslation();
  return (
    <div className="mb-2 grid gap-3">
      <div aria-hidden="true" className="mb-2 flex gap-2">
        {steps.map((step, index) => (
          <span
            className={
              index <= state.index
                ? "bg-primary h-1 flex-1 rounded-full"
                : "bg-muted h-1 flex-1 rounded-full"
            }
            key={step}
          />
        ))}
      </div>
      <p className="text-muted-foreground text-sm">
        {t("pages.setup.progress", {
          step: state.index + 1,
          total: steps.length,
        })}
      </p>
      <h2
        className="text-2xl font-semibold tracking-tight outline-none sm:text-3xl"
        key={state.step === "pin" && state.values.pin ? "confirm" : state.step}
        ref={focusHeading}
        tabIndex={-1}
      >
        {state.step === "tax"
          ? t("pages.setup.taxHeading")
          : t(`pages.setup.${state.step}`)}
      </h2>
    </div>
  );
}
function Step() {
  const { state } = useSetup();
  const Screen = screens[state.step];
  return <Screen />;
}
function SaveError() {
  const { state } = useSetup();
  const { t } = useTranslation();
  if (!state.error || state.error === "pinMismatch") {
    return null;
  }
  return (
    <p className="text-destructive text-sm" role="alert">
      {t(`pages.setup.${state.error}`)}
    </p>
  );
}
function Navigation() {
  const { state, actions } = useSetup();
  const { t } = useTranslation();
  return (
    <>
      {state.step === "pin" ? null : (
        <Button className="mt-2 min-h-12" type="submit">
          {state.step === "summary"
            ? t("pages.setup.finish")
            : t("components.auth.continue")}
        </Button>
      )}
      {state.index > 0 ? (
        <Button
          className="min-h-12"
          onClick={actions.back}
          type="button"
          variant="ghost"
        >
          {t("pages.setup.back")}
        </Button>
      ) : null}
    </>
  );
}
const SetupForm = { Root, Progress, Step, SaveError, Navigation };

function SetupPage() {
  const settings = Route.useLoaderData();
  const { t } = useTranslation();
  const retry = useCallback(() => window.location.reload(), []);
  return (
    <AuthLayout.Root>
      <AuthLayout.Header>
        <AuthLayout.BusinessName name={t("pages.setup.title")} />
        <p className="hidden max-w-xs leading-relaxed lg:block">
          {t("pages.setup.intro")}
        </p>
      </AuthLayout.Header>
      <AuthLayout.Content>
        {settings ? (
          <SetupProvider settings={settings}>
            <SetupForm.Root>
              <SetupForm.Progress />
              <SetupForm.Step />
              <SetupForm.SaveError />
              <SetupForm.Navigation />
            </SetupForm.Root>
          </SetupProvider>
        ) : (
          <>
            <p role="alert">{t("pages.setup.storageError")}</p>
            <Button className="min-h-12" onClick={retry} type="button">
              {t("pages.setup.retry")}
            </Button>
          </>
        )}
      </AuthLayout.Content>
    </AuthLayout.Root>
  );
}
export const Route = createFileRoute("/setup")({
  loader: async () => {
    if (!isStorageAvailable()) {
      return null;
    }
    const initialized = await usersClient.HasUsers().catch(() => null);
    if (initialized === null) {
      return null;
    }
    if (initialized) {
      throw redirect({ to: "/login", replace: true });
    }
    return (await settingsClient.GetSettings()) ?? null;
  },
  component: SetupPage,
});
