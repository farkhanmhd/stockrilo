import { UserCheck01Icon, UserRemove01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSessionDetails } from "@/components/auth/session";
import {
  SettingsGroup,
  SettingsSection,
  SettingsSectionTitle,
} from "@/components/commons/settings/settings-group";
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { cn } from "@/lib/utils";
import type { User, UserChangeResult } from "@/modules/users/users.client";
import { usersClient } from "@/modules/users/users.client";
import { ResetCredential } from "./reset-credential";
import { UserActionDialog, useUserAction } from "./user-action-dialog";

export function UserActions({ user }: { user?: User }) {
  const { t } = useTranslation();
  const session = useSessionDetails();
  const ownAccount = session && session.userId === user?.id;
  return (
    <>
      {ownAccount ? null : (
        <SettingsSection>
          <SettingsSectionTitle>
            {t("pages.users.security")}
          </SettingsSectionTitle>
          <SettingsGroup key={session?.id}>
            <ResetCredential
              kind="password"
              sessionId={session?.id}
              user={user}
            />
            <ResetCredential kind="pin" sessionId={session?.id} user={user} />
          </SettingsGroup>
        </SettingsSection>
      )}
      <SettingsSection>
        <SettingsSectionTitle>
          {t("pages.users.management")}
        </SettingsSectionTitle>
        <SettingsGroup>
          <ActivationAction key={session?.id} user={user} />
        </SettingsGroup>
        {ownAccount ? (
          <p className="text-muted-foreground text-sm">
            {t("pages.users.errors.selfDeactivation")}
          </p>
        ) : null}
      </SettingsSection>
    </>
  );
}
function ActivationAction({ user }: { user?: User }) {
  const { t } = useTranslation();
  const session = useSessionDetails();
  const reactivate = user?.active === false;
  return (
    <UserActionDialog.Root user={user}>
      <UserActionDialog.Trigger
        className="cursor-pointer"
        disabled={!(user && session) || session.userId === user.id}
      >
        <span
          className={cn(
            "flex items-center gap-2",
            !reactivate && "text-destructive"
          )}
        >
          <HugeiconsIcon
            aria-hidden="true"
            className="size-4"
            icon={reactivate ? UserCheck01Icon : UserRemove01Icon}
            strokeWidth={1.8}
          />
          {t(
            reactivate
              ? "pages.users.reactivate"
              : "pages.users.deactivateAccount"
          )}
        </span>
      </UserActionDialog.Trigger>
      <UserActionDialog.Content>
        <ActivationConfirmation />
      </UserActionDialog.Content>
    </UserActionDialog.Root>
  );
}
function ActivationConfirmation() {
  const { t } = useTranslation();
  const session = useSessionDetails();
  const notify = useActionFeedback();
  const { target, pending, finish, setPending } = useUserAction();
  const reactivate = target?.active === false;
  const [error, setError] =
    useState<Exclude<UserChangeResult["status"], "ok">>();
  const toggle = useCallback(async () => {
    if (!(target && session) || pending) {
      return;
    }
    setPending(true);
    setError(undefined);
    const result = await usersClient.SetUserActive(
      session.id,
      target.id,
      reactivate,
      target.updatedAt
    );
    setPending(false);
    if (result.status === "ok") {
      finish();
      notify(reactivate ? "userReactivated" : "userDeactivated");
    } else {
      setError(result.status);
    }
  }, [session, target, pending, notify, reactivate, finish, setPending]);
  const message = error ? (
    <p className="text-destructive text-sm" role="alert">
      {error === "stale"
        ? t("pages.users.reset.changed")
        : t(`pages.users.errors.${error}`)}
    </p>
  ) : null;
  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle className="wrap-anywhere">
          {t(
            reactivate
              ? "pages.users.confirmReactivation"
              : "pages.users.confirm",
            { name: target?.fullName }
          )}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {t(
            reactivate
              ? "pages.users.reactivationConsequence"
              : "pages.users.consequence"
          )}
        </AlertDialogDescription>
      </AlertDialogHeader>
      {message}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending}>
          {t("common.cancel")}
        </AlertDialogCancel>
        <AlertDialogAction
          disabled={pending}
          onClick={toggle}
          type="button"
          variant={reactivate ? "default" : "destructive"}
        >
          {t(reactivate ? "pages.users.reactivate" : "pages.users.deactivate")}
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  );
}
