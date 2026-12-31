import { useLiveQuery } from "dexie-react-hooks";
import { usersClient } from "../users.client";

export function useUsers() {
  return useLiveQuery(async () => {
    try {
      const data = await usersClient.ListUsers();
      return { status: "ok", data } as const;
    } catch {
      return { status: "storageError" } as const;
    }
  });
}

export function useUser(id: string) {
  const result = useLiveQuery(async () => {
    try {
      const data = await usersClient.GetUser(id);
      if (!data) {
        return { id, status: "notFound" } as const;
      }
      return { id, status: "ok", data } as const;
    } catch {
      return { id, status: "storageError" } as const;
    }
  }, [id]);
  return result?.id === id ? result : undefined;
}
