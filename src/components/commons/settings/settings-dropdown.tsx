import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";
import { createContext, use } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SettingsRow,
  SettingsRowLabel,
  SettingsRowValue,
} from "./settings-group";

interface DropdownState {
  id: string;
  label: string;
  /** Receives the newly selected radio option's value so the caller can update the setting. */
  onValueChange: (value: string) => void;
  value: string | undefined;
}

interface DropdownChildren {
  children: ReactNode;
}

const DropdownContext = createContext<DropdownState | null>(null);

function useDropdown() {
  const state = use(DropdownContext);
  if (!state) {
    throw new Error("SettingsDropdown requires SettingsDropdown.Root");
  }
  return state;
}

function Root(props: DropdownState & DropdownChildren) {
  return (
    <DropdownContext value={props}>
      <SettingsRow className="flex-wrap">
        <SettingsRowLabel htmlFor={props.id}>{props.label}</SettingsRowLabel>
        <SettingsRowValue className="ml-auto max-w-full flex-none">
          <DropdownMenu>{props.children}</DropdownMenu>
        </SettingsRowValue>
      </SettingsRow>
    </DropdownContext>
  );
}

interface TriggerProps extends DropdownChildren {
  descriptionId?: string;
  disabled?: boolean;
}

function Trigger({ children, descriptionId, disabled }: TriggerProps) {
  const { id, label, value } = useDropdown();
  return (
    <DropdownMenuTrigger
      aria-describedby={descriptionId}
      disabled={disabled || value === undefined}
      id={id}
      render={<Button size="sm" type="button" variant="ghost" />}
    >
      <span className="sr-only">{label}</span>
      {children ?? <Skeleton className="h-5 w-32" />}
      <HugeiconsIcon
        aria-hidden="true"
        icon={ArrowDown01Icon}
        strokeWidth={2}
      />
    </DropdownMenuTrigger>
  );
}

function Content({ children }: DropdownChildren) {
  const { value, onValueChange } = useDropdown();
  return (
    <DropdownMenuContent align="end">
      <DropdownMenuRadioGroup onValueChange={onValueChange} value={value ?? ""}>
        {children}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  );
}

interface OptionProps extends DropdownChildren {
  lang?: string;
  value: string;
}
function Option(props: OptionProps) {
  return <DropdownMenuRadioItem closeOnClick {...props} />;
}

export const SettingsDropdown = { Root, Trigger, Content, Option };
