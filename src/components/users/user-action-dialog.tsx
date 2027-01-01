import type { PropsWithChildren } from "react";
import { createContext, use, useCallback, useState } from "react";
import { SettingsActionRow } from "@/components/commons/settings/settings-group";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { User } from "@/modules/users/users.client";

function useActionState(user?: User) {
  const [target, setTarget] = useState<User | null>(null);
  const [pending, setPending] = useState(false);
  const changeOpen = useCallback(
    (open: boolean) => {
      if (!pending) {
        setTarget(open && user ? user : null);
      }
    },
    [pending, user]
  );
  const finish = useCallback(() => setTarget(null), []);
  return { target, pending, setPending, finish, changeOpen };
}
const Context = createContext<ReturnType<typeof useActionState> | null>(null);
export function useUserAction() {
  const action = use(Context);
  if (!action) {
    throw new Error("Missing UserActionDialog.Root");
  }
  return action;
}
function Root({ user, children }: PropsWithChildren<{ user?: User }>) {
  const action = useActionState(user);
  return (
    <Context value={action}>
      <AlertDialog
        onOpenChange={action.changeOpen}
        open={action.target !== null}
      >
        {children}
      </AlertDialog>
    </Context>
  );
}
function Trigger({
  children,
  disabled,
  className,
}: PropsWithChildren<{ disabled: boolean; className: string }>) {
  return (
    <AlertDialogTrigger
      disabled={disabled}
      render={<SettingsActionRow className={className} />}
    >
      {children}
    </AlertDialogTrigger>
  );
}
function Content({
  children,
  className,
}: PropsWithChildren<{ className?: string }>) {
  const { target, pending } = useUserAction();
  return (
    <AlertDialogContent aria-busy={pending} className={className}>
      {target ? children : null}
    </AlertDialogContent>
  );
}
export const UserActionDialog = { Root, Trigger, Content };
