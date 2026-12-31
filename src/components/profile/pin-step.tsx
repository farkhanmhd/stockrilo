import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { PinPad } from "@/components/commons/auth/pin-pad";
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface PinStepProps {
  action: string;
  description: string;
  initialError?: string;
  /** Checks the entered PIN. Return true to accept, false for the default error, or a message to explain the failure. */
  onSubmit: (pin: string) => Promise<boolean | string>;
  title: string;
}

function PinFooter({ action }: { action: string }) {
  const { t } = useTranslation();
  const { pending, button } = PinPad.useSubmit();
  return (
    <AlertDialogFooter className="mt-6 [@media(max-height:580px)]:flex-row [@media(max-height:580px)]:justify-end">
      <AlertDialogCancel disabled={pending} type="button">
        {t("common.cancel")}
      </AlertDialogCancel>
      <AlertDialogAction {...button} type="button">
        {action}
      </AlertDialogAction>
    </AlertDialogFooter>
  );
}

export function PinDialogStep({
  title,
  description,
  action,
  initialError,
  onSubmit,
}: PinStepProps) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    container.current?.querySelector("button")?.focus();
  }, []);
  return (
    <div className="grid gap-6" ref={container}>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
      </AlertDialogHeader>
      <PinPad.Root initialError={initialError} onSubmit={onSubmit}>
        <PinPad.Legend>
          <span className="sr-only">{description}</span>
        </PinPad.Legend>
        <PinPad.Indicators />
        <PinPad.Keys />
        <PinPad.Error />
        <PinFooter action={action} />
      </PinPad.Root>
    </div>
  );
}
