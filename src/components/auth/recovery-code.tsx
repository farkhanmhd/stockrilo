import { Link, useBlocker } from "@tanstack/react-router";
import type { ChangeEvent } from "react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

function preventNavigation() {
  return true;
}

export function useRecoveryGuard(active: boolean) {
  useBlocker({
    disabled: !active,
    shouldBlockFn: preventNavigation,
    enableBeforeUnload: true,
  });
}

interface RecoveryCodeProps {
  code: string;
  note: string;
  title: string;
}

function focusHeading(node: HTMLHeadingElement | null) {
  node?.focus();
}

export function RecoveryCode({ code, title, note }: RecoveryCodeProps) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(false);
  const acknowledge = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setSaved(event.currentTarget.checked);
  }, []);
  useRecoveryGuard(!saved);
  return (
    <>
      <h2
        className="text-2xl font-semibold tracking-tight outline-none"
        ref={focusHeading}
        tabIndex={-1}
      >
        {title}
      </h2>
      <p className="text-muted-foreground text-sm">{note}</p>
      <code className="bg-muted rounded-xl p-5 text-center text-lg select-all">
        {code}
      </code>
      <Label className="min-h-11 leading-normal">
        <input
          checked={saved}
          className="accent-primary size-5 shrink-0"
          onChange={acknowledge}
          type="checkbox"
        />
        {t("components.auth.codeSaved")}
      </Label>
      {saved ? (
        <Link
          className={buttonVariants({ className: "min-h-12" })}
          replace
          to="/login"
        >
          {t("components.auth.continue")}
        </Link>
      ) : (
        <Button className="min-h-12" disabled type="button">
          {t("components.auth.continue")}
        </Button>
      )}
    </>
  );
}
