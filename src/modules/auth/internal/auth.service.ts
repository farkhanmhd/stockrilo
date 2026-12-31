import type { TransactionRunner } from "@/db/database";
import type {
  ProfileOperation,
  ProfileResult,
  UsersClientContract,
} from "@/modules/users/users.client";
import type { Session, SessionDetails } from "./auth.model";
import type { AuthRepositoryContract } from "./auth.repository";

export type AccountReader = Pick<
  UsersClientContract,
  "FindByUsername" | "GetUser" | "VerifyCredential"
>;

export interface AuthServiceContract {
  /** Reads the current session and account without writing. Returns null if either is unavailable or no longer eligible. */
  GetActiveSession: () => Promise<SessionDetails | null>;
  /** Returns the active session ID or null without removing stale records. */
  GetActiveSessionId: () => Promise<string | null>;
  /** Returns the active session or null. Removes the matching session if its account is missing, disabled, or lacks a PIN. */
  GetSession: () => Promise<SessionDetails | null>;
  /** Replaces the session only after verifying the password and rechecking the account version. Returns false on mismatch and rejects on storage failure. */
  Login: (username: string, password: string) => Promise<boolean>;
  /** Deletes only the supplied session ID so a later login stays signed in. */
  Logout: (id: string) => Promise<void>;
  /** Delegates a session-bound profile check or change to the users module. Returns storageError if profile operations are unavailable. */
  RunProfileOperation: (
    sessionId: string,
    operation: ProfileOperation
  ) => Promise<ProfileResult>;
}

const usernamePattern = /^[a-zA-Z0-9._-]+$/u;

export class AuthService implements AuthServiceContract {
  private readonly transactions: TransactionRunner;
  private readonly repository: AuthRepositoryContract;
  private readonly users: AccountReader | UsersClientContract;
  constructor(
    repository: AuthRepositoryContract,
    users: AccountReader | UsersClientContract,
    transactions: TransactionRunner
  ) {
    this.transactions = transactions;
    this.repository = repository;
    this.users = users;
  }

  RunProfileOperation(
    sessionId: string,
    operation: ProfileOperation
  ): Promise<ProfileResult> {
    if (!("RunProfileOperation" in this.users)) {
      return Promise.resolve({ status: "storageError" });
    }
    return this.users.RunProfileOperation(sessionId, operation);
  }

  async Login(username: string, password: string) {
    if (!(usernamePattern.test(username.trim()) && password)) {
      return false;
    }
    const user = await this.users.FindByUsername(username);
    if (!(user?.active && user.hasPin)) {
      return false;
    }
    if (!(await this.users.VerifyCredential(user.id, "password", password))) {
      return false;
    }
    const session: Session = {
      id: crypto.randomUUID(),
      userId: user.id,
      lastActivity: Date.now(),
      locked: false,
    };
    return this.transactions.transaction(
      "rw",
      ["users", "sessions"],
      async () => {
        // A password reset can complete while the login credential is being verified.
        const current = await this.users.GetUser(user.id);
        if (
          !(current?.active && current.hasPin) ||
          current.updatedAt !== user.updatedAt
        ) {
          return false;
        }
        await this.repository.Clear();
        await this.repository.Save(session);
        return true;
      }
    );
  }

  // Live queries must never attempt a write, even for a disabled account.
  async GetActiveSession() {
    const result = await this.InspectSession();
    return result?.details ?? null;
  }

  async GetActiveSessionId() {
    return (await this.GetActiveSession())?.id ?? null;
  }

  async GetSession() {
    const result = await this.InspectSession();
    if (!result) {
      return null;
    }
    if (!result.details) {
      await this.Logout(result.id);
    }
    return result.details;
  }

  private async InspectSession() {
    const session = await this.repository.Read();
    if (!session) {
      return null;
    }
    const user = await this.users.GetUser(session.userId);
    // A different tab may have signed out while IndexedDB was reading.
    const current = await this.repository.Read();
    if (current?.id !== session.id || current.userId !== session.userId) {
      return null;
    }
    if (!(user?.active && user.hasPin && user.id === session.userId)) {
      return { id: current.id, details: null };
    }
    return {
      id: current.id,
      details: { ...current, username: user.username, name: user.fullName },
    };
  }

  Logout(id: string) {
    return this.repository.Remove(id);
  }
}
