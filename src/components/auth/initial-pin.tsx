import { useNavigate } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { PinPad } from "@/components/commons/auth/pin-pad";
import { Button } from "@/components/ui/button";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { authClient } from "@/modules/auth/auth.client";

interface InitialPinProps {
  onReset: (reason?: "expired" | "unavailable") => void;
  password: string;
  userId: string;
  username: string;
}

function PinActions({
  confirming,
  onCancel,
}: {
  confirming: boolean;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { button, pending } = PinPad.useSubmit();
  return (
    <div className="mt-4 grid gap-2">
      <Button {...button} className="min-h-12" type="button">
        {confirming ? t("pages.login.finish") : t("components.auth.continue")}
      </Button>
      <Button
        disabled={pending}
        onClick={onCancel}
        type="button"
        variant="ghost"
      >
        {t("common.cancel")}
      </Button>
    </div>
  );
}

export function InitialPin({
  userId,
  username,
  password,
  onReset,
}: InitialPinProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const notify = useActionFeedback();
  const [first, setFirst] = useState("");
  const focusKeypad = useCallback((element: HTMLDivElement | null) => {
    element?.querySelector("button")?.focus();
  }, []);
  const cancel = useCallback(() => onReset(), [onReset]);
  const submit = useCallback(
    async (pin: string) => {
      if (!first) {
        setFirst(pin);
        return true;
      }
      if (first !== pin) {
        setFirst("");
        return t("pages.setup.pinMismatch");
      }
      try {
        const result = await authClient.CompleteLogin(
          userId,
          username,
          password,
          pin
        );
        if (result.status === "ok") {
          await navigate({ to: "/app", replace: true });
          notify("pinCreated");
        } else {
          onReset(result.status === "invalid" ? "expired" : "unavailable");
        }
      } catch {
        onReset("unavailable");
      }
      return true;
    },
    [first, userId, username, password, navigate, notify, onReset, t]
  );

  return (
    <div className="grid gap-5" ref={focusKeypad}>
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        {t("pages.login.pinTitle")}
      </h2>
      <PinPad.Root onSubmit={submit}>
        <PinPad.Legend>
          <span aria-live="polite">
            {first ? t("pages.setup.confirmPin") : t("pages.setup.choosePin")}
          </span>
        </PinPad.Legend>
        <PinPad.Indicators />
        <PinPad.Keys />
        <PinPad.Error />
        <PinActions confirming={Boolean(first)} onCancel={cancel} />
      </PinPad.Root>
    </div>
  );
}
