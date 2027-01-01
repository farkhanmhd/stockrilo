import { ViewIcon, ViewOffIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ChangeEventHandler, FocusEventHandler, MouseEvent } from "react";
import { useCallback, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface FieldProps {
  autoComplete?: string;
  disabled?: boolean;
  error?: string;
  id?: string;
  label?: string;
  name?: string;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  /** Receives edits to the secret input whether the value is masked or visible. */
  onChange: ChangeEventHandler<HTMLInputElement>;
  size?: "default" | "lg";
  value: string;
}

interface SecretProps extends FieldProps {
  hideLabel: string;
  label: string;
  showLabel: string;
}

function preserveFocus(event: MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
}

function SecretField({
  label,
  showLabel,
  hideLabel,
  error,
  id,
  disabled,
  size = "lg",
  ...props
}: SecretProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${generatedId}-error`;
  const [visible, setVisible] = useState(false);
  const toggle = useCallback(() => {
    setVisible((current) => !current);
  }, []);
  return (
    <Field className="gap-2" data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <div className="relative">
        <Input
          {...props}
          aria-describedby={error ? errorId : undefined}
          aria-invalid={Boolean(error)}
          autoCapitalize="none"
          className={size === "lg" ? "border-input min-h-12 pr-12" : "pr-10"}
          disabled={disabled}
          id={inputId}
          required
          spellCheck={false}
          type={visible ? "text" : "password"}
        />
        <Button
          aria-label={visible ? hideLabel : showLabel}
          className="absolute top-1/2 right-1 -translate-y-1/2"
          disabled={disabled}
          onClick={toggle}
          onMouseDown={preserveFocus}
          size={size === "lg" ? "icon" : "icon-sm"}
          type="button"
          variant="ghost"
        >
          <HugeiconsIcon
            aria-hidden="true"
            icon={visible ? ViewOffIcon : ViewIcon}
          />
        </Button>
      </div>
      <FieldError errors={[error]} id={errorId} />
    </Field>
  );
}

export function PasswordField(props: FieldProps) {
  const { t } = useTranslation();
  return (
    <SecretField
      autoComplete="current-password"
      {...props}
      hideLabel={t("components.auth.hidePassword")}
      label={props.label ?? t("components.auth.password")}
      showLabel={t("components.auth.showPassword")}
    />
  );
}

export function RecoveryField(props: FieldProps) {
  const { t } = useTranslation();
  return (
    <SecretField
      autoComplete="off"
      {...props}
      hideLabel={t("components.auth.hideRecoveryCode")}
      label={props.label ?? t("components.auth.recoveryCode")}
      showLabel={t("components.auth.showRecoveryCode")}
    />
  );
}
