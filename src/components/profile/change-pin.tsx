import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsActionRow } from "@/components/commons/settings/settings-group";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type { PinStep } from "./credential-model";
import { selectPin } from "./credential-model";
import { PinDialogStep } from "./pin-step";
import { useProfileContext } from "./profile-context";
import { useCredentialEditor } from "./use-credential-editor";

function PinWorkflow({
  run,
}: Pick<ReturnType<typeof useCredentialEditor>, "run">) {
  const notify = useActionFeedback();
  const { t } = useTranslation();
  const {
    actions: { changePin, verifyCredential, setEditor },
  } = useProfileContext();
  const [state, setState] = useState<PinStep>({ step: "current" });
  const submit = useCallback(
    async (pin: string) => {
      if (state.step === "current") {
        const result = await run(verifyCredential("pin", pin));
        if (result.status === "incorrectPin") {
          return false;
        }
        if (result.status !== "ok") {
          return t(
            result.status === "stale"
              ? "pages.profile.errors.stale"
              : "pages.profile.errors.storageError"
          );
        }
        setState({
          step: "new",
          currentPin: pin,
          version: result.version,
          mismatch: false,
        });
        return true;
      }
      const next = selectPin(state, pin);
      if (next !== "save") {
        setState(next);
        return true;
      }
      const result = await run(changePin(state.version, state.currentPin, pin));
      if (result.status !== "ok") {
        return t(
          result.status === "storageError"
            ? "pages.profile.errors.storageError"
            : "pages.profile.errors.stale"
        );
      }
      setEditor("idle");
      notify("pinChanged");
      return true;
    },
    [state, run, verifyCredential, changePin, notify, setEditor, t]
  );

  return (
    <PinDialogStep
      action={
        state.step === "confirm"
          ? t("pages.profile.pin.update")
          : t("components.auth.continue")
      }
      description={t(`pages.profile.pin.${state.step}`)}
      initialError={
        state.step === "new" && state.mismatch
          ? t("pages.setup.pinMismatch")
          : undefined
      }
      key={state.step}
      onSubmit={submit}
      title={t("pages.profile.pin.action")}
    />
  );
}

export function ChangePinDialog() {
  const { t } = useTranslation();
  const editor = useCredentialEditor("pin");
  return (
    <AlertDialog onOpenChange={editor.onOpenChange} open={editor.open}>
      <AlertDialogTrigger
        disabled={editor.disabled}
        render={<SettingsActionRow />}
      >
        {t("pages.profile.pin.action")}
      </AlertDialogTrigger>
      <AlertDialogContent
        aria-busy={editor.pending}
        className="p-0"
        initialFocus={editor.initialFocus}
        ref={editor.content}
      >
        <ScrollArea className="max-h-[calc(100dvh-2rem)] [&_[data-slot=scroll-area-viewport]]:max-h-[inherit]">
          <div className="p-6">
            {editor.open ? <PinWorkflow run={editor.run} /> : null}
          </div>
        </ScrollArea>
      </AlertDialogContent>
    </AlertDialog>
  );
}
