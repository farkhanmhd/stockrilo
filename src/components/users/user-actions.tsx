import { UserCheck01Icon, UserRemove01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSessionDetails } from "@/components/auth/session";
import {
  SettingsActionRow,
  SettingsGroup,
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { cn } from "@/lib/utils";
import type { User, UserChangeResult } from "@/modules/users/users.client";
import { usersClient } from "@/modules/users/users.client";
import { ResetCredential } from "./reset-credential";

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
          <ActivationAction user={user} />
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
  const notify = useActionFeedback();
  const session = useSessionDetails();
  const [pending, setPending] = useState(false);
  const [nextActive, setNextActive] = useState<boolean | null>(null);
  const reactivate = nextActive ?? user?.active === false;
  const [error, setError] =
    useState<Exclude<UserChangeResult["status"], "ok">>();
  const changeOpen = useCallback(
    (value: boolean) => {
      if (!pending) {
        setError(undefined);
        setNextActive(value && user ? !user.active : null);
      }
    },
    [pending, user]
  );
  const toggle = useCallback(async () => {
    if (!(user && session) || pending || nextActive === null) {
      return;
    }
    setPending(true);
    setError(undefined);
    const result = await usersClient.SetUserActive(
      session.id,
      user.id,
      nextActive
    );
    setPending(false);
    if (result.status === "ok") {
      setNextActive(null);
      notify(nextActive ? "userReactivated" : "userDeactivated");
    } else {
      setError(result.status);
    }
  }, [session, user, pending, notify, nextActive]);
  const message = error ? (
    <p className="text-destructive text-sm" role="alert">
      {t(`pages.users.errors.${error}`)}
    </p>
  ) : null;
  return (
    <AlertDialog onOpenChange={changeOpen} open={nextActive !== null}>
      <AlertDialogTrigger
        disabled={!(user && session) || session.userId === user.id}
        render={<SettingsActionRow className="cursor-pointer" />}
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
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">
            {t(
              reactivate
                ? "pages.users.confirmReactivation"
                : "pages.users.confirm",
              { name: user?.fullName }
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
            {t(
              reactivate ? "pages.users.reactivate" : "pages.users.deactivate"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
