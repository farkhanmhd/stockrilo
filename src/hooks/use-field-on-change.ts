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
  return { onFieldChange };
}
