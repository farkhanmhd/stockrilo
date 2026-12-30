import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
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

interface SettingsDropdownProps {
  descriptionId?: string;
  disabled?: boolean;
  id: string;
  label: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
  value: string | undefined;
}
export function SettingsDropdown({
  id,
  label,
  descriptionId,
  disabled,
  value,
  options,
  onValueChange,
}: SettingsDropdownProps) {
  const selected = options.find((option) => option.value === value);
  return (
    <SettingsRow className="flex-wrap">
      <SettingsRowLabel htmlFor={id}>{label}</SettingsRowLabel>
      <SettingsRowValue className="ml-auto max-w-full flex-none">
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-describedby={descriptionId}
            disabled={disabled || value === undefined}
            id={id}
            render={<Button size="sm" type="button" variant="ghost" />}
          >
            <span className="sr-only">{label}</span>
            {selected?.label ?? <Skeleton className="h-5 w-32" />}
            <HugeiconsIcon
              aria-hidden="true"
              icon={ArrowDown01Icon}
              strokeWidth={2}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup
              onValueChange={onValueChange}
              value={value ?? ""}
            >
              {options.map((option) => (
                <DropdownMenuRadioItem
                  closeOnClick
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SettingsRowValue>
    </SettingsRow>
  );
}
