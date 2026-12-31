import type { StockriloDatabase } from "@/db/database";
import { AuthRepository } from "./internal/auth.repository";

// Narrow entry point for services that need to recheck the same session
// in their own transaction without loading account data through Auth again.
export interface SessionClientContract {
  /** Returns the stored user ID only when the supplied session matches. Returns null otherwise, without loading the account. */
  GetActor: (sessionId: string) => Promise<string | null>;
  /** Removes the current session only if it belongs to the specified user. */
  RevokeForUser: (userId: string) => Promise<void>;
}

export function createSessionClient(
  database: StockriloDatabase
): SessionClientContract {
  const repository = new AuthRepository(database);
  return {
    async GetActor(sessionId) {
      const current = await repository.Read();
      return current?.id === sessionId ? current.userId : null;
    },
    async RevokeForUser(userId) {
      const current = await repository.Read();
      if (current?.userId === userId) {
        await repository.Remove(current.id);
      }
    },
  };
}
