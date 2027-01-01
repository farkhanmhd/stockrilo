import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useRef, useState } from "react";
import type { CategoryChangeResult } from "../categories.client";
import { categoriesClient } from "../categories.client";

export function useCategories(sessionId: string) {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const result = useLiveQuery(async () => {
    try {
      return {
        attempt,
        sessionId,
        categories: await categoriesClient.ListCategories(sessionId),
      };
    } catch {
      return { attempt, sessionId, categories: null };
    }
  }, [sessionId, attempt]);
  const categories =
    result?.sessionId === sessionId && result.attempt === attempt
      ? result.categories
      : undefined;
  return {
    categories: categories ?? undefined,
    failed: categories === null,
    retry,
  };
}

export function useCategoryChange() {
  const busy = useRef<boolean>(false);
  const [pending, setPending] = useState(false);
  const [error, setError] =
    useState<Exclude<CategoryChangeResult["status"], "success">>();
  const clearError = useCallback(() => setError(undefined), []);
  const run = useCallback(
    async (operation: () => Promise<CategoryChangeResult>) => {
      if (busy.current) {
        return false;
      }
      busy.current = true;
      setPending(true);
      clearError();
      try {
        const result = await operation();
        if (result.status === "success") {
          return true;
        }
        setError(result.status);
        return false;
      } finally {
        busy.current = false;
        setPending(false);
      }
    },
    [clearError]
  );
  return { pending, error, clearError, run };
}
