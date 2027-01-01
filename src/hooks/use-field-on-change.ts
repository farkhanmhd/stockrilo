import type { ChangeEvent } from "react";
import { useCallback } from "react";
export function useFieldOnChange() {
  const onFieldChange = useCallback(
    (change: (value: string) => void) =>
      (event: ChangeEvent<HTMLInputElement>) => {
        change(event.currentTarget.value);
      },
    []
  );
  const onSelectChange = useCallback(
    <Value extends string>(change: (value: Value) => void) =>
      (value: Value | null) => {
        if (value !== null) {
          change(value);
        }
      },
    []
  );
  return { onFieldChange, onSelectChange };
}
