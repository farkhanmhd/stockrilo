import { useLiveQuery } from "dexie-react-hooks";
import { authClient } from "../auth.client";

export function useActiveSession() {
  return useLiveQuery(() => authClient.GetActiveSession().catch(() => null));
}
