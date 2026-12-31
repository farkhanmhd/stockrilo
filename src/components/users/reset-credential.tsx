import { Key01Icon, LockedIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsActionRow } from "@/components/commons/settings/settings-group";
import { PinDialogStep } from "@/components/profile/pin-step";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type { User } from "@/modules/users/users.client";
import { USER_RESET_PASSWORD, usersClient } from "@/modules/users/users.client";

interface ResetProps {
  kind: "password" | "pin";
  sessionId?: string;
  user?: User;
}

export function ResetCredential({ kind, sessionId, user }: ResetProps) {
  const { t } = useTranslation();
  const notify = useActionFeedback();
  const [target, setTarget] = useState<User | null>(null);
  const [pending, setPending] = useState(false);
  const changeOpen = useCallback(
    (open: boolean) => {
      if (pending || !user) {
        return;
      }
      setTarget(open ? user : null);
    },
    [pending, user]
  );
  const submit = useCallback(
    async (pin: string) => {
      if (!(target && sessionId) || pending) {
        return false;
      }
      setPending(true);
      try {
        const result = await usersClient.ResetUserCredential(
          sessionId,
          target.id,
          kind,
          pin,
          target.updatedAt
        );
        if (result.status === "incorrectPin") {
          return false;
        }
        if (result.status === "ok") {
          setTarget(null);
          notify(kind === "pin" ? "pinReset" : "passwordReset");
          return true;
        }
        if (result.status === "stale" || result.status === "invalidInput") {
          return t("pages.users.reset.changed");
        }
        return t(`pages.users.errors.${result.status}`);
      } finally {
        setPending(false);
      }
    },
    [target, pending, kind, sessionId, t, notify]
  );
  const action = t(`pages.users.reset.${kind}.action`);
  const values = { username: target?.username, password: USER_RESET_PASSWORD };
  return (
    <AlertDialog onOpenChange={changeOpen} open={target !== null}>
      <AlertDialogTrigger
        disabled={!(user && sessionId) || (kind === "pin" && !user.hasPin)}
        render={
          <SettingsActionRow className="cursor-pointer rounded-none first:rounded-t-2xl last:rounded-b-2xl" />
        }
      >
        <span className="flex items-center gap-2">
          <HugeiconsIcon
            aria-hidden="true"
            className="size-4 shrink-0"
            icon={kind === "password" ? Key01Icon : LockedIcon}
            strokeWidth={1.8}
          />
          {action}
        </span>
      </AlertDialogTrigger>
      <AlertDialogContent
        aria-busy={pending}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto wrap-anywhere"
      >
        {target ? (
          <PinDialogStep
            action={action}
            description={t(`pages.users.reset.${kind}.confirm`, values)}
            onSubmit={submit}
            title={action}
          />
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  );
}
