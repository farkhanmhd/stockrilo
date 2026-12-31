import type { StockriloDatabase } from "@/db/database";
import type { Session } from "./auth.model";
import { sessionSchema } from "./auth.model";

export interface AuthRepositoryContract {
  /** Deletes all stored sessions before a replacement session is inserted. */
  Clear: () => Promise<void>;
  /** Returns the sole valid session, or null for an empty, ambiguous, or malformed session store. */
  Read: () => Promise<Session | null>;
  /** Deletes the session with this ID. A missing ID leaves storage unchanged. */
  Remove: (id: string) => Promise<void>;
  /** Inserts a session and rejects if the ID already exists. */
  Save: (session: Session) => Promise<void>;
}

export class AuthRepository implements AuthRepositoryContract {
  private readonly database: StockriloDatabase;
  constructor(database: StockriloDatabase) {
    this.database = database;
  }
  async Read() {
    const rows = await this.database.sessions.limit(2).toArray();
    if (rows.length !== 1) {
      return null;
    }
    return sessionSchema.safeParse(rows[0]).data ?? null;
  }
  async Clear() {
    await this.database.sessions.clear();
  }
  async Save(session: Session) {
    await this.database.sessions.add(session);
  }
  async Remove(id: string) {
    await this.database.sessions.delete(id);
  }
}
