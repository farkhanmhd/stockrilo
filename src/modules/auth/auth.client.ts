import type { StockriloDatabase } from "@/db/database";
import { db } from "@/db/database";
import type {
  LoginSetup,
  ProfileIdentity,
  ProfileResult,
  UsersClientContract,
} from "@/modules/users/users.client";
import { usersClient } from "@/modules/users/users.client";
import type { SessionDetails } from "./internal/auth.model";
import { AuthRepository } from "./internal/auth.repository";
import type {
  AccountReader,
  AuthServiceContract,
} from "./internal/auth.service";
import { AuthService } from "./internal/auth.service";

export type {
  LoginSetup,
  ProfileIdentity,
  ProfileResult,
} from "@/modules/users/users.client";

export type {
  LoginResult,
  Session,
  SessionDetails,
} from "./internal/auth.model";

export interface AuthClientContract {
  /** Only a verified, active account can request credential setup. No session exists for this login until setup completes. */
  BeginLogin: AuthServiceContract["BeginLogin"];
  /** Updates the signed-in account at the supplied version after verifying both its current password and PIN. */
  ChangePassword: (
    sessionId: string,
    version: string,
    currentPassword: string,
    newPassword: string,
    pin: string
  ) => Promise<ProfileResult>;
  /** Verifies the current PIN and saves a four-digit replacement if the account version still matches. */
  ChangePin: (
    sessionId: string,
    version: string,
    currentPin: string,
    newPin: string
  ) => Promise<ProfileResult>;
  /** Rechecks credentials and saves required credentials and the session atomically. */
  CompleteLogin: AuthServiceContract["CompleteLogin"];
  /** Reads the current session and account without writing. Returns null if either is unavailable or no longer eligible. */
  GetActiveSession: () => Promise<SessionDetails | null>;
  /** Returns the active session ID or null without removing stale records. */
  GetActiveSessionId: () => Promise<string | null>;
  /** Returns the active session or null. Removes the matching session if its account is missing, disabled, or lacks a PIN. */
  GetSession: () => Promise<SessionDetails | null>;
  /** Returns false for invalid credentials and accounts still requiring credential setup. */
  Login: (username: string, password: string) => Promise<boolean>;
  /** Deletes only the supplied session ID so a later login stays signed in. */
  Logout: (id: string) => Promise<void>;
  /** Saves the normalized name and username for the signed-in account. Reports stale versions and duplicate usernames without writing. */
  UpdateProfile: (
    sessionId: string,
    version: string,
    identity: ProfileIdentity
  ) => Promise<ProfileResult>;
  /** Checks the proposed name and username without saving. Returns the current version when the change is valid and available. */
  ValidateIdentity: (
    sessionId: string,
    identity: ProfileIdentity
  ) => Promise<ProfileResult>;
  /** Checks the signed-in user's PIN or password without changing it. A match returns the version for the subsequent update. */
  VerifyProfileCredential: (
    sessionId: string,
    credential: "password" | "pin",
    value: string
  ) => Promise<ProfileResult>;
}

export class AuthClient implements AuthClientContract {
  private readonly service: AuthServiceContract;
  constructor(
    users: AccountReader | UsersClientContract,
    database: StockriloDatabase
  ) {
    this.service = new AuthService(
      new AuthRepository(database),
      users,
      database
    );
  }

  ValidateIdentity(sessionId: string, identity: ProfileIdentity) {
    return this.service.RunProfileOperation(sessionId, {
      kind: "validate",
      identity,
    });
  }
  VerifyProfileCredential(
    sessionId: string,
    credential: "password" | "pin",
    value: string
  ) {
    return this.service.RunProfileOperation(sessionId, {
      kind: "verify",
      credential,
      value,
    });
  }
  UpdateProfile(sessionId: string, version: string, identity: ProfileIdentity) {
    return this.service.RunProfileOperation(sessionId, {
      kind: "identity",
      version,
      identity,
    });
  }
  ChangePassword(
    sessionId: string,
    version: string,
    currentPassword: string,
    newPassword: string,
    pin: string
  ) {
    return this.service.RunProfileOperation(sessionId, {
      kind: "password",
      version,
      currentPassword,
      newPassword,
      pin,
    });
  }
  ChangePin(
    sessionId: string,
    version: string,
    currentPin: string,
    newPin: string
  ) {
    return this.service.RunProfileOperation(sessionId, {
      kind: "pin",
      version,
      currentPin,
      newPin,
    });
  }

  BeginLogin(username: string, password: string) {
    return this.service.BeginLogin(username, password);
  }

  CompleteLogin(
    id: string,
    username: string,
    password: string,
    setup: LoginSetup
  ) {
    return this.service.CompleteLogin(id, username, password, setup);
  }

  async Login(username: string, password: string) {
    return (await this.BeginLogin(username, password)).status === "signedIn";
  }

  GetActiveSession() {
    return this.service.GetActiveSession();
  }

  GetActiveSessionId() {
    return this.service.GetActiveSessionId();
  }

  GetSession() {
    return this.service.GetSession();
  }

  Logout(id: string) {
    return this.service.Logout(id);
  }
}

export const authClient: AuthClientContract = new AuthClient(usersClient, db);
