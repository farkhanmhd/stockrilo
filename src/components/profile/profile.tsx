import { useField } from "@tanstack/react-form";
import { useBlocker } from "@tanstack/react-router";
import type { ChangeEvent, PropsWithChildren } from "react";
import { useCallback, useEffect, useId } from "react";
import { useTranslation } from "react-i18next";
import {
  SettingsGroup,
  SettingsRow,
  SettingsRowInput,
  SettingsRowLabel,
  SettingsRowValue,
  SettingsSection,
  SettingsSectionTitle,
} from "@/components/commons/settings/settings-group";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useProfile } from "@/modules/users/hooks/use-profile";
import { ChangePasswordDialog } from "./change-password";
import { ChangePinDialog } from "./change-pin";
import { ProfileContext, useProfileContext } from "./profile-context";

function Root({ children }: PropsWithChildren) {
  const profile = useProfile();
  return (
    <ProfileContext value={profile}>
      <div className="mx-auto w-full max-w-3xl space-y-6 py-4">{children}</div>
    </ProfileContext>
  );
}

function IdentityField({
  name,
  label,
}: {
  name: "fullName" | "username";
  label: string;
}) {
  const {
    state: { identity },
    meta,
  } = useProfileContext();
  const { t } = useTranslation();
  const id = useId();
  const field = useField({ form: identity.form, name });
  const error = identity.errors[name];
  const { change } = identity;
  const onChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      field.handleChange(event.currentTarget.value);
      change();
    },
    [field, change]
  );
  return (
    <SettingsRow>
      <SettingsRowLabel htmlFor={id}>{label}</SettingsRowLabel>
      <SettingsRowValue className="flex-col items-end gap-1">
        {meta.loading ? (
          <Skeleton className="h-5 w-36 max-w-full" />
        ) : (
          <SettingsRowInput
            aria-describedby={error ? `${id}-error` : undefined}
            aria-invalid={Boolean(error)}
            autoComplete={name === "fullName" ? "name" : "username"}
            id={id}
            name={name}
            onBlur={field.handleBlur}
            onChange={onChange}
            onCompositionEnd={identity.endComposition}
            onCompositionStart={identity.startComposition}
            readOnly={identity.saving}
            value={field.state.value}
          />
        )}
        {error ? (
          <p
            className="text-destructive text-xs"
            id={`${id}-error`}
            role="alert"
          >
            {t(error)}
          </p>
        ) : null}
      </SettingsRowValue>
    </SettingsRow>
  );
}

function IdentityActions() {
  const notify = useActionFeedback();
  const {
    state: { identity },
    meta,
  } = useProfileContext();
  const { t } = useTranslation();
  const blocker = useBlocker({
    disabled: meta.loading || !identity.dirty,
    shouldBlockFn: ({ current, next }) =>
      current.pathname !== next.pathname && next.pathname !== "/login",
    withResolver: true,
  });
  const cancel = useCallback(() => {
    identity.cancel();
    if (identity.dirty) {
      notify("changesDiscarded");
    }
  }, [identity, notify]);
  const discard = useCallback(() => {
    blocker.proceed?.();
    notify("changesDiscarded");
  }, [blocker, notify]);
  const close = useCallback(
    (open: boolean) => {
      if (!open) {
        blocker.reset?.();
      }
    },
    [blocker]
  );
  useEffect(() => {
    if (meta.loading) {
      blocker.reset?.();
    } else if (!identity.dirty) {
      blocker.proceed?.();
    }
  }, [blocker, identity.dirty, meta.loading]);
  if (meta.loading || !(identity.dirty || identity.errors.account)) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3 p-4">
      {identity.errors.account ? (
        <p className="text-destructive text-sm" role="alert">
          {t(identity.errors.account)}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          disabled={identity.saving}
          onClick={cancel}
          type="button"
          variant="outline"
        >
          {t("common.cancel")}
        </Button>
        <Button
          disabled={!identity.canSave}
          onClick={identity.save}
          type="button"
        >
          {t("pages.profile.account.save")}
        </Button>
      </div>
      <AlertDialog
        onOpenChange={close}
        open={!identity.saving && blocker.status === "blocked"}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("pages.profile.account.discardTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("pages.profile.account.discardNote")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={discard}
              type="button"
              variant="destructive"
            >
              {t("pages.profile.account.discard")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Account() {
  const { t } = useTranslation();
  const {
    state: { identity },
  } = useProfileContext();
  return (
    <SettingsSection>
      <SettingsSectionTitle>
        {t("pages.profile.account.title")}
      </SettingsSectionTitle>
      <SettingsGroup aria-busy={identity.validating || identity.saving}>
        <IdentityField label={t("pages.setup.fullName")} name="fullName" />
        <IdentityField label={t("components.auth.username")} name="username" />
        <IdentityActions />
      </SettingsGroup>
    </SettingsSection>
  );
}
function Password() {
  const { t } = useTranslation();
  return (
    <SettingsSection>
      <SettingsSectionTitle>
        {t("pages.profile.password.title")}
      </SettingsSectionTitle>
      <SettingsGroup>
        <ChangePasswordDialog />
      </SettingsGroup>
    </SettingsSection>
  );
}
function Pin() {
  const { t } = useTranslation();
  return (
    <SettingsSection>
      <SettingsSectionTitle>
        {t("pages.profile.pin.title")}
      </SettingsSectionTitle>
      <SettingsGroup>
        <ChangePinDialog />
      </SettingsGroup>
    </SettingsSection>
  );
}
export const Profile = { Root, Account, Password, Pin };
