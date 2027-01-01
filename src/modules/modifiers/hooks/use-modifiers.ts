import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useState } from "react";
import { modifiersClient } from "../modifiers.client";

export function useModifiers(sessionId: string) {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const result = useLiveQuery(async () => {
    try {
      return {
        attempt,
        sessionId,
        groups: await modifiersClient.ListModifierGroups(sessionId),
      };
    } catch {
      return { attempt, sessionId, groups: null };
    }
  }, [sessionId, attempt]);
  const groups =
    result?.sessionId === sessionId && result.attempt === attempt
      ? result.groups
      : undefined;
  return {
    groups: groups ?? undefined,
    failed: groups === null,
    retry,
  };
}
