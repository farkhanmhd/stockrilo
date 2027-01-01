import { Key01Icon, LockedIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { PinDialogStep } from "@/components/profile/pin-step";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type { User } from "@/modules/users/users.client";
import { USER_RESET_PASSWORD, usersClient } from "@/modules/users/users.client";
import { UserActionDialog, useUserAction } from "./user-action-dialog";

interface ResetProps {
  kind: "password" | "pin";
  sessionId?: string;
  user?: User;
}

export function ResetCredential({ kind, sessionId, user }: ResetProps) {
  const { t } = useTranslation();
  const action = t(`pages.users.reset.${kind}.action`);
  return (
    <UserActionDialog.Root user={user}>
      <UserActionDialog.Trigger
        className="cursor-pointer rounded-none first:rounded-t-2xl last:rounded-b-2xl"
        disabled={!(user && sessionId) || (kind === "pin" && !user.hasPin)}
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
      </UserActionDialog.Trigger>
      <UserActionDialog.Content className="max-h-[calc(100dvh-2rem)] overflow-y-auto wrap-anywhere">
        <ResetApproval kind={kind} sessionId={sessionId} />
      </UserActionDialog.Content>
    </UserActionDialog.Root>
  );
}
function ResetApproval({
  kind,
  sessionId,
}: Pick<ResetProps, "kind" | "sessionId">) {
  const { t } = useTranslation();
  const notify = useActionFeedback();
  const { target, pending, finish, setPending } = useUserAction();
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
          finish();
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
    [target, pending, kind, sessionId, t, notify, finish, setPending]
  );
  const action = t(`pages.users.reset.${kind}.action`);
  const values = { username: target?.username, password: USER_RESET_PASSWORD };
  return (
    <PinDialogStep
      action={action}
      description={t(`pages.users.reset.${kind}.confirm`, values)}
      onSubmit={submit}
      title={action}
    />
  );
}
