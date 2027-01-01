import { useBlocker } from "@tanstack/react-router";
import type { PropsWithChildren } from "react";
import { useCallback, useEffect, useId } from "react";
import { useTranslation } from "react-i18next";
import {
  SettingsGroup,
  SettingsRowInput,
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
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
  const { form } = identity;
  const { onFieldChange } = useFieldOnChange();
  return (
    <form.Field name={name}>
      {(field) => {
        const error = identity.errors[name];
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        return (
          <Field
            className="min-h-12 flex-row items-center justify-between gap-4 px-4 py-2.5"
            data-invalid={invalid}
          >
            <FieldLabel className="shrink-0 text-sm font-normal" htmlFor={id}>
              {label}
            </FieldLabel>
            <SettingsRowValue className="flex-col items-end gap-1">
              {meta.loading ? (
                <Skeleton className="h-5 w-36 max-w-full" />
              ) : (
                <SettingsRowInput
                  aria-describedby={invalid ? `${id}-error` : undefined}
                  aria-invalid={invalid}
                  autoComplete={name === "fullName" ? "name" : "username"}
                  id={id}
                  name={name}
                  onBlur={field.handleBlur}
                  onChange={onFieldChange(field.handleChange)}
                  onCompositionEnd={identity.endComposition}
                  onCompositionStart={identity.startComposition}
                  readOnly={identity.saving}
                  value={field.state.value}
                />
              )}
              <FieldError
                className="text-xs"
                errors={[invalid && error ? t(error) : undefined]}
                id={`${id}-error`}
              />
            </SettingsRowValue>
          </Field>
        );
      }}
    </form.Field>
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
