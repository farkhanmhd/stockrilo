import type { PropsWithChildren } from "react";
import { createContext, use } from "react";
import { SettingsActionRow } from "@/components/commons/settings/settings-group";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCredentialEditor } from "./use-credential-editor";

const Context = createContext<ReturnType<typeof useCredentialEditor> | null>(
  null
);
export function useCredentialDialog() {
  const editor = use(Context);
  if (!editor) {
    throw new Error("Missing CredentialDialog.Root");
  }
  return editor;
}
function Root({
  children,
  name,
}: PropsWithChildren<{ name: "password" | "pin" }>) {
  const editor = useCredentialEditor(name);
  return (
    <Context value={editor}>
      <AlertDialog onOpenChange={editor.onOpenChange} open={editor.open}>
        {children}
      </AlertDialog>
    </Context>
  );
}
function Trigger({ children }: PropsWithChildren) {
  const editor = useCredentialDialog();
  return (
    <AlertDialogTrigger
      disabled={editor.disabled}
      render={<SettingsActionRow />}
    >
      {children}
    </AlertDialogTrigger>
  );
}
function Content({ children }: PropsWithChildren) {
  const editor = useCredentialDialog();
  return (
    <AlertDialogContent
      aria-busy={editor.pending}
      className="p-0"
      initialFocus={editor.initialFocus}
      ref={editor.content}
    >
      <ScrollArea className="max-h-[calc(100dvh-2rem)] **:data-[slot=scroll-area-viewport]:max-h-[inherit]">
        <div className="p-6">{editor.open ? children : null}</div>
      </ScrollArea>
    </AlertDialogContent>
  );
}
export const CredentialDialog = { Root, Trigger, Content };
