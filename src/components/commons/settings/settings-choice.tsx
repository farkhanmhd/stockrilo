import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";
import { createContext, use, useCallback, useMemo } from "react";
import {
  SettingsGroup,
  SettingsRow,
} from "@/components/commons/settings/settings-group";
import { cn } from "@/lib/utils";

interface ChoiceState {
  /** Receives the selected option's stored value when the user activates a choice. */
  onSelect: (value: string) => void;
  value: string | undefined;
}

const ChoiceContext = createContext<ChoiceState | null>(null);

function ChoiceGroup({
  value,
  onSelect,
  children,
}: ChoiceState & { children: ReactNode }) {
  const state = useMemo(() => ({ value, onSelect }), [value, onSelect]);
  return (
    <ChoiceContext value={state}>
      <SettingsGroup>{children}</SettingsGroup>
    </ChoiceContext>
  );
}

interface ChoiceOptionProps {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  value: string;
}

function ChoiceOption({
  value,
  children,
  disabled,
  className,
}: ChoiceOptionProps) {
  const group = use(ChoiceContext);
  if (!group) {
    throw new Error("SettingsChoice.Option requires SettingsChoice.Group");
  }
  const { onSelect } = group;
  const handleClick = useCallback(() => {
    onSelect(value);
  }, [onSelect, value]);
  const selected = group.value === value;
  return (
    <button
      aria-pressed={selected}
      className={cn(
        "block w-full text-left first:rounded-t-2xl last:rounded-b-2xl",
        className
      )}
      disabled={disabled}
      onClick={handleClick}
      type="button"
      value={value}
    >
      <SettingsRow>
        {children}
        {selected ? (
          <HugeiconsIcon
            aria-hidden="true"
            className="text-primary size-4.5 shrink-0"
            icon={Tick02Icon}
            strokeWidth={2}
          />
        ) : null}
      </SettingsRow>
    </button>
  );
}
export const SettingsChoice = { Group: ChoiceGroup, Option: ChoiceOption };
