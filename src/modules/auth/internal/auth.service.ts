import type { TransactionRunner } from "@/db/database";
import type {
  LoginSetup,
  LoginSetupResult,
  ProfileOperation,
  ProfileResult,
  UsersClientContract,
} from "@/modules/users/users.client";
import type { LoginResult, SessionDetails } from "./auth.model";
import type { AuthRepositoryContract } from "./auth.repository";

export type AccountReader = Pick<
  UsersClientContract,
  "FindByUsername" | "GetUser" | "VerifyCredential"
>;

export interface AuthServiceContract {
  /** Checks the credentials and starts a session or identifies any required setup. */
  BeginLogin: (username: string, password: string) => Promise<LoginResult>;
  /** Rechecks the account and saves the required credentials and session together. */
  CompleteLogin: (
    id: string,
    username: string,
    password: string,
    setup: LoginSetup
  ) => Promise<LoginSetupResult>;
  /** Reads the current session and account without writing. Returns null if either is unavailable or no longer eligible. */
  GetActiveSession: () => Promise<SessionDetails | null>;
  /** Returns the active session ID or null without removing stale records. */
  GetActiveSessionId: () => Promise<string | null>;
  /** Returns the active session or null. Removes the matching session if its account is missing, disabled, or lacks a PIN. */
  GetSession: () => Promise<SessionDetails | null>;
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

  async BeginLogin(username: string, password: string): Promise<LoginResult> {
    if (!(usernamePattern.test(username.trim()) && password)) {
      return { status: "invalid" };
    }
    const user = await this.users.FindByUsername(username);
    if (!user?.active) {
      return { status: "invalid" };
    }
    if (!(await this.users.VerifyCredential(user.id, "password", password))) {
      return { status: "invalid" };
    }
    return this.transactions.transaction(
      "rw",
      ["users", "sessions"],
      async (): Promise<LoginResult> => {
        // A password reset can complete while the login credential is being verified.
        const current = await this.users.GetUser(user.id);
        if (!current?.active || current.updatedAt !== user.updatedAt) {
          return { status: "invalid" };
        }
        if (current.mustChangePassword) {
          return {
            status: "passwordRequired",
            userId: current.id,
            version: current.updatedAt,
            needsPin: !current.hasPin,
          };
        }
        if (!current.hasPin) {
          return {
            status: "pinRequired",
            userId: current.id,
            version: current.updatedAt,
          };
        }
        await this.StartSession(current.id);
        return { status: "signedIn" };
      }
    );
  }

  CompleteLogin(
    id: string,
    username: string,
    password: string,
    setup: LoginSetup
  ): Promise<LoginSetupResult> {
    if (!("CompleteLoginSetup" in this.users)) {
      return Promise.resolve({ status: "storageError" });
    }
    return this.users.CompleteLoginSetup(
      id,
      username,
      password,
      setup,
      (user) => this.StartSession(user.id)
    );
  }

  private async StartSession(userId: string) {
    await this.repository.Clear();
    await this.repository.Save({
      id: crypto.randomUUID(),
      userId,
      lastActivity: Date.now(),
      locked: false,
    });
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
    if (
      !(
        user?.active &&
        !user.mustChangePassword &&
        user.hasPin &&
        user.id === session.userId
      )
    ) {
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
