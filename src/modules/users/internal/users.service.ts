import type { TransactionRunner } from "@/db/database";
import type {
  SettingsClientContract,
  UpdateBusinessSettings,
} from "@/modules/settings/settings.client";
import { updateBusinessSettingsSchema } from "@/modules/settings/settings.client";
import { hashCredential, verifyCredential } from "./credentials";
import type {
  CreateInitialOwnerResult,
  CredentialKind,
  InitialOwner,
  UpdateIdentity,
  User,
  UserRecord,
} from "./users.model";
import {
  nextUpdatedAt,
  ownerSchema,
  publicUser,
  updateIdentitySchema,
  usernameSchema,
} from "./users.model";
import type { UsersRepositoryContract } from "./users.repository";

export interface UsersServiceContract {
  /** Creates the first owner and optional settings atomically. Only success returns a recovery code. */
  CreateInitialOwner: (
    input: InitialOwner,
    settings?: UpdateBusinessSettings
  ) => Promise<CreateInitialOwnerResult>;
  /** Validates and normalizes the username, then returns the public account or undefined. */
  FindByUsername: (username: string) => Promise<User | undefined>;
  /** Returns the public account by ID or undefined if missing. */
  Get: (id: string) => Promise<User | undefined>;
  /** Returns whether setup has an existing account to preserve. */
  HasUsers: () => Promise<boolean>;
  /** Applies validated identity changes atomically and returns undefined for a missing account. */
  UpdateIdentity: (
    id: string,
    input: UpdateIdentity
  ) => Promise<User | undefined>;
  /** Checks one stored credential without opening a session. Missing credentials return false. */
  Verify: (id: string, kind: CredentialKind, value: string) => Promise<boolean>;
}

export class UsersService implements UsersServiceContract {
  private readonly transactions: TransactionRunner;
  private readonly repository: UsersRepositoryContract;
  private readonly settingsClient: SettingsClientContract;
  HasUsers() {
    return this.repository.HasUsers();
  }
  constructor(
    repository: UsersRepositoryContract,
    settingsClient: SettingsClientContract,
    transactions: TransactionRunner
  ) {
    this.settingsClient = settingsClient;
    this.transactions = transactions;
    this.repository = repository;
  }

  async CreateInitialOwner(
    input: InitialOwner,
    settings?: UpdateBusinessSettings
  ): Promise<CreateInitialOwnerResult> {
    const parsed = ownerSchema.safeParse(input);
    const patch = updateBusinessSettingsSchema.optional().safeParse(settings);
    if (!(parsed.success && patch.success)) {
      return { status: "invalidInput" };
    }
    const { fullName, username, password, pin } = parsed.data;
    const recoveryCode = crypto.randomUUID();
    // Finish Web Crypto work before opening the short IndexedDB transaction.
    const [passwordHash, pinHash, recovery] = await Promise.all([
      hashCredential(password),
      hashCredential(pin),
      hashCredential(recoveryCode),
    ]);
    const now = new Date().toISOString();
    const owner: UserRecord = {
      id: crypto.randomUUID(),
      fullName,
      username,
      password: passwordHash,
      pin: pinHash,
      recovery,
      role: "owner",
      active: true,
      permissions: ["users.manage"],
      createdAt: now,
      updatedAt: now,
    };
    const user = publicUser(owner);
    try {
      const created = await this.transactions.transaction(
        "rw",
        ["users", "settings"],
        async () => {
          if (await this.repository.HasUsers()) {
            return false;
          }
          await this.repository.Insert(owner);
          if (
            patch.data &&
            !(await this.settingsClient.UpdateSettings(patch.data))
          ) {
            throw new Error("Settings write failed");
          }
          return true;
        }
      );
      if (!created) {
        return { status: "alreadyInitialized" };
      }
    } catch {
      return { status: "storageError" };
    }
    return { status: "created", user, recoveryCode };
  }

  async FindByUsername(username: string) {
    const record = await this.repository.FindByUsername(
      usernameSchema.parse(username)
    );
    return record ? publicUser(record) : undefined;
  }

  async Get(id: string) {
    const record = await this.repository.Get(id);
    return record ? publicUser(record) : undefined;
  }

  async UpdateIdentity(id: string, input: UpdateIdentity) {
    const changes = updateIdentitySchema.parse(input);
    return await this.transactions.transaction("rw", "users", async () => {
      const record = await this.repository.Get(id);
      if (!record) {
        return;
      }
      const updated = {
        ...record,
        fullName: changes.fullName ?? record.fullName,
        username: changes.username ?? record.username,
        updatedAt: nextUpdatedAt(record),
      };
      const user = publicUser(updated);
      await this.repository.Save(updated);
      return user;
    });
  }

  async Verify(id: string, kind: CredentialKind, value: string) {
    const record = await this.repository.Get(id);
    const credential = record?.[kind];
    return credential ? await verifyCredential(value, credential) : false;
  }
}
