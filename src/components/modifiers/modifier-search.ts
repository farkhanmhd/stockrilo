import { createContext, use } from "react";

export const ModifierSearchContext = createContext<
  readonly [string | undefined, (search: string) => void] | null
>(null);
export function useModifierSearch() {
  const value = use(ModifierSearchContext);
  if (!value) {
    throw new Error("Missing Modifiers layout");
  }
  return value;
}
