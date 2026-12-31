import type { TransactionRunner } from "@/db/database";
import type { SessionClientContract } from "@/modules/auth/session.client";
import { hashCredential, verifyCredential } from "./credentials";
import type {
  ProfileIdentity,
  ProfileOperation,
  ProfileResult,
  ResetPasswordResult,
  UserRecord,
} from "./users.model";
import {
  identitySchema,
  nextUpdatedAt,
  passwordSchema,
  pinSchema,
  publicUser,
  replacementPasswordSchema,
  usernameSchema,
} from "./users.model";
import type { UsersRepositoryContract } from "./users.repository";

type Change = Extract<ProfileOperation, { version: string }>;

function recoveryInput(username: string, recoveryCode: string) {
  const parsed = usernameSchema.safeParse(username);
  const code = recoveryCode.trim();
  if (parsed.success && code) {
    return { username: parsed.data, code };
  }
  return null;
}

async function checkCredential(
  record: UserRecord,
  kind: "password" | "pin",
  value: string
): Promise<ProfileResult> {
  const credential = record[kind];
  if (
    credential &&
    value &&
    (kind === "password" || pinSchema.safeParse(value).success) &&
    (await verifyCredential(value, credential))
  ) {
    return { status: "ok", version: record.updatedAt };
  }
  return { status: kind === "password" ? "incorrectPassword" : "incorrectPin" };
}

async function prepareChange(record: UserRecord, change: Change) {
  if (change.kind === "identity") {
    const parsed = identitySchema.safeParse(change.identity);
    if (!parsed.success) {
      return { status: "invalidInput" } as const;
    }
    return { status: "ready", patch: parsed.data } as const;
  }
  if (change.kind === "password") {
    if (!passwordSchema.safeParse(change.newPassword).success) {
      return { status: "invalidInput" } as const;
    }
    const password = await checkCredential(
      record,
      "password",
      change.currentPassword
    );
    if (password.status !== "ok") {
      return password;
    }
  }
  const pin = await checkCredential(
    record,
    "pin",
    change.kind === "pin" ? change.currentPin : change.pin
  );
  if (pin.status !== "ok") {
    return pin;
  }
  if (change.kind === "pin" && !pinSchema.safeParse(change.newPin).success) {
    return { status: "invalidInput" } as const;
  }
  const patch =
    change.kind === "pin"
      ? { pin: await hashCredential(change.newPin) }
      : { password: await hashCredential(change.newPassword) };
  return { status: "ready", patch } as const;
}

export interface ProfileServiceContract {
  /** After verifying the code, atomically replaces the password and recovery code and revokes the account's session. */
  ResetPassword: (
    username: string,
    recoveryCode: string,
    newPassword: string
  ) => Promise<ResetPasswordResult>;
  /** Validates, verifies, or updates the session owner's profile. Writes require a matching account version. */
  RunProfileOperation: (
    sessionId: string,
    operation: ProfileOperation
  ) => Promise<ProfileResult>;
  /** Checks the code without consuming it. Mismatches return false. Storage and Web Crypto errors reject. */
  VerifyRecoveryCode: (
    username: string,
    recoveryCode: string
  ) => Promise<boolean>;
}

export class ProfileService implements ProfileServiceContract {
  private readonly repository: UsersRepositoryContract;
  private readonly transactions: TransactionRunner;
  private readonly sessions: SessionClientContract;
  constructor(
    sessions: SessionClientContract,
    repository: UsersRepositoryContract,
    transactions: TransactionRunner
  ) {
    this.sessions = sessions;
    this.repository = repository;
    this.transactions = transactions;
  }

  private async FindRecoveryAccount(username: string, code: string) {
    const record = await this.repository.FindByUsername(username);
    if (
      record?.active &&
      record.recovery &&
      publicUser(record).hasPin &&
      (await verifyCredential(code, record.recovery))
    ) {
      return record;
    }
  }

  async VerifyRecoveryCode(username: string, recoveryCode: string) {
    const input = recoveryInput(username, recoveryCode);
    return Boolean(
      input && (await this.FindRecoveryAccount(input.username, input.code))
    );
  }

  async ResetPassword(
    username: string,
    recoveryCode: string,
    newPassword: string
  ): Promise<ResetPasswordResult> {
    const input = recoveryInput(username, recoveryCode);
    if (!input) {
      return { status: "invalid" };
    }
    if (!passwordSchema.safeParse(newPassword).success) {
      return { status: "invalidPassword" };
    }
    try {
      const record = await this.FindRecoveryAccount(input.username, input.code);
      if (!record) {
        return { status: "invalid" };
      }
      if (
        record.mustChangePassword &&
        !replacementPasswordSchema.safeParse(newPassword).success
      ) {
        return { status: "invalidPassword" };
      }
      return await this.CommitReset(record, newPassword);
    } catch {
      return { status: "unavailable" };
    }
  }

  private async CommitReset(
    record: UserRecord,
    newPassword: string
  ): Promise<ResetPasswordResult> {
    const recoveryCode = crypto.randomUUID();
    const [password, recovery] = await Promise.all([
      hashCredential(newPassword),
      hashCredential(recoveryCode),
    ]);
    return this.transactions.transaction(
      "rw",
      ["sessions", "users"],
      async (): Promise<ResetPasswordResult> => {
        const current = await this.repository.Get(record.id);
        if (
          !current?.active ||
          current.username !== record.username ||
          current.updatedAt !== record.updatedAt ||
          current.recovery?.hash !== record.recovery?.hash ||
          current.recovery?.salt !== record.recovery?.salt ||
          current.password.hash !== record.password.hash ||
          current.pin?.hash !== record.pin?.hash
        ) {
          return { status: "invalid" };
        }
        await this.repository.Save({
          ...current,
          password,
          ...(current.mustChangePassword ? { mustChangePassword: false } : {}),
          recovery,
          updatedAt: nextUpdatedAt(current),
        });
        await this.sessions.RevokeForUser(current.id);
        return { status: "reset", recoveryCode };
      }
    );
  }

  private async ValidateIdentity(
    record: UserRecord,
    identity: ProfileIdentity
  ): Promise<ProfileResult> {
    const parsed = identitySchema.safeParse(identity);
    if (!parsed.success) {
      return { status: "invalidInput" };
    }
    const { username, fullName } = parsed.data;
    if (username === record.username && fullName === record.fullName) {
      return { status: "unchanged" };
    }
    const match = await this.repository.FindByUsername(username);
    if (match && match.id !== record.id) {
      return { status: "duplicateUsername" };
    }
    return { status: "ok", version: record.updatedAt };
  }

  async RunProfileOperation(
    sessionId: string,
    operation: ProfileOperation
  ): Promise<ProfileResult> {
    try {
      const id = await this.sessions.GetActor(sessionId);
      const record = id ? await this.repository.Get(id) : undefined;
      if (!(record?.active && record.id === id && publicUser(record).hasPin)) {
        return { status: "stale" };
      }
      if (operation.kind === "validate") {
        return await this.ValidateIdentity(record, operation.identity);
      }
      if (operation.kind === "verify") {
        return await checkCredential(
          record,
          operation.credential,
          operation.value
        );
      }
      if (operation.version !== record.updatedAt) {
        return { status: "stale" };
      }
      return await this.CommitChange(sessionId, record, operation);
    } catch {
      return { status: "storageError" };
    }
  }

  private async CommitChange(
    sessionId: string,
    record: UserRecord,
    change: Change
  ): Promise<ProfileResult> {
    // Web Crypto cannot participate in a Dexie transaction.
    const prepared = await prepareChange(record, change);
    if (prepared.status !== "ready") {
      return prepared;
    }
    return this.transactions.transaction(
      "rw",
      ["sessions", "users"],
      async (): Promise<ProfileResult> => {
        const current = await this.repository.Get(record.id);
        if (
          !current?.active ||
          current.updatedAt !== record.updatedAt ||
          current.password.hash !== record.password.hash ||
          current.pin?.hash !== record.pin?.hash ||
          (await this.sessions.GetActor(sessionId)) !== record.id
        ) {
          return { status: "stale" };
        }
        if ("username" in prepared.patch) {
          const validation = await this.ValidateIdentity(
            current,
            prepared.patch
          );
          if (validation.status !== "ok") {
            return validation;
          }
        }
        const updatedAt = nextUpdatedAt(current);
        await this.repository.Save({
          ...current,
          ...prepared.patch,
          updatedAt,
        });
        return { status: "ok", version: updatedAt };
      }
    );
  }
}
