import type { TransactionRunner } from "@/db/database";
import type { SessionClientContract } from "@/modules/auth/session.client";
import type {
  SettingsClientContract,
  UpdateBusinessSettings,
} from "@/modules/settings/settings.client";
import { updateBusinessSettingsSchema } from "@/modules/settings/settings.client";
import { hashCredential, verifyCredential } from "./credentials";
import type {
  CreateInitialOwnerResult,
  CreateUserInput,
  CredentialKind,
  InitialOwner,
  LoginSetup,
  LoginSetupResult,
  ResetUserCredentialResult,
  UpdateIdentity,
  UpdateUserInput,
  UpdateUserResult,
  User,
  UserChangeResult,
  UserRecord,
} from "./users.model";
import {
  createUserSchema,
  nextUpdatedAt,
  ownerSchema,
  pinSchema,
  publicUser,
  replacementPasswordSchema,
  USER_RESET_PASSWORD,
  updateIdentitySchema,
  updateUserSchema,
  usernameSchema,
} from "./users.model";
import type { UsersRepositoryContract } from "./users.repository";

function matchesActor(current: UserRecord | undefined, verified: UserRecord) {
  return (
    current?.id === verified.id &&
    current.updatedAt === verified.updatedAt &&
    current.pin?.hash === verified.pin?.hash &&
    current.pin?.salt === verified.pin?.salt
  );
}

async function validActorPin(actor: UserRecord, pin: string) {
  return (
    actor.pin &&
    pinSchema.safeParse(pin).success &&
    (await verifyCredential(pin, actor.pin))
  );
}

export interface UserManagementContract {
  /** Verifies the pending account and saves required credentials and the session in one transaction. */
  CompleteLoginSetup: (
    id: string,
    username: string,
    password: string,
    setup: LoginSetup,
    startSession: (user: User) => Promise<void>
  ) => Promise<LoginSetupResult>;
  /** Creates an account for a signed-in actor after validating the identity, role and password. */
  CreateUser: (
    sessionId: string,
    input: CreateUserInput
  ) => Promise<UserChangeResult>;
  /** Returns public details for active and inactive accounts. */
  ListUsers: () => Promise<User[]>;
  /** Verify the signed-in user's PIN before resetting another account at its displayed version. */
  ResetUserCredential: (
    sessionId: string,
    userId: string,
    kind: "pin" | "password",
    actorPin: string,
    version: string
  ) => Promise<ResetUserCredentialResult>;
  /** Changes account access only if the displayed version is still current. */
  SetUserActive: (
    sessionId: string,
    id: string,
    active: boolean,
    version: string
  ) => Promise<UserChangeResult>;
  /** Verify the signed-in user's PIN and update the displayed version of the target account. */
  UpdateUser: (
    sessionId: string,
    id: string,
    input: UpdateUserInput,
    actorPin: string,
    version: string
  ) => Promise<UpdateUserResult>;
}

export interface UsersServiceContract extends UserManagementContract {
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
  private readonly sessions: SessionClientContract;
  HasUsers() {
    return this.repository.HasUsers();
  }
  constructor(
    repository: UsersRepositoryContract,
    settingsClient: SettingsClientContract,
    transactions: TransactionRunner,
    sessions: SessionClientContract
  ) {
    this.settingsClient = settingsClient;
    this.transactions = transactions;
    this.repository = repository;
    this.sessions = sessions;
  }

  async ListUsers() {
    const records = await this.repository.List();
    return records.map(publicUser);
  }

  private async GetActor(sessionId: string) {
    const id = await this.sessions.GetActor(sessionId);
    const actor = id ? await this.repository.Get(id) : undefined;
    if (actor?.active && actor.id === id && publicUser(actor).hasPin) {
      return actor;
    }
  }

  private async WithActor(
    sessionId: string,
    write: (actor: UserRecord) => Promise<UserChangeResult>
  ): Promise<UserChangeResult> {
    try {
      return await this.transactions.transaction(
        "rw",
        ["users", "sessions"],
        async (): Promise<UserChangeResult> => {
          const actor = await this.GetActor(sessionId);
          if (!actor) {
            return { status: "stale" };
          }
          return write(actor);
        }
      );
    } catch {
      return { status: "storageError" };
    }
  }

  async ResetUserCredential(
    sessionId: string,
    userId: string,
    kind: "pin" | "password",
    actorPin: string,
    version: string
  ): Promise<ResetUserCredentialResult> {
    if (kind !== "pin" && kind !== "password") {
      return { status: "invalidInput" };
    }
    try {
      const actor = await this.GetActor(sessionId);
      if (!actor?.pin) {
        return { status: "stale" };
      }
      if (actor.id === userId) {
        return { status: "invalidInput" };
      }
      if (!(await validActorPin(actor, actorPin))) {
        return { status: "incorrectPin" };
      }
      const password =
        kind === "password"
          ? await hashCredential(USER_RESET_PASSWORD)
          : undefined;
      return await this.transactions.transaction(
        "rw",
        ["users", "sessions"],
        async (): Promise<ResetUserCredentialResult> => {
          const current = await this.GetActor(sessionId);
          if (!matchesActor(current, actor)) {
            return { status: "stale" };
          }
          const target = await this.repository.Get(userId);
          if (!target) {
            return { status: "notFound" };
          }
          if (target.updatedAt !== version) {
            return { status: "stale" };
          }
          const { pin, ...withoutPin } = target;
          if (!(password || pin)) {
            return { status: "invalidInput" };
          }
          const updated = password
            ? { ...target, password, mustChangePassword: true }
            : withoutPin;
          await this.repository.Save({
            ...updated,
            updatedAt: nextUpdatedAt(target),
          });
          return { status: "ok" };
        }
      );
    } catch {
      return { status: "storageError" };
    }
  }

  async CreateUser(
    sessionId: string,
    input: CreateUserInput
  ): Promise<UserChangeResult> {
    const parsed = createUserSchema.safeParse(input);
    if (!parsed.success) {
      return { status: "invalidInput" };
    }
    const { password, ...identity } = parsed.data;
    const credential = await hashCredential(password).catch(() => null);
    if (!credential) {
      return { status: "storageError" };
    }
    return this.WithActor(sessionId, async () => {
      if (await this.repository.FindByUsername(identity.username)) {
        return { status: "duplicateUsername" };
      }
      const now = new Date().toISOString();
      const record: UserRecord = {
        ...identity,
        password: credential,
        id: crypto.randomUUID(),
        active: true,
        permissions: [],
        createdAt: now,
        updatedAt: now,
      };
      await this.repository.Insert(record);
      return { status: "ok", user: publicUser(record) };
    });
  }

  async UpdateUser(
    sessionId: string,
    id: string,
    input: UpdateUserInput,
    actorPin: string,
    version: string
  ): Promise<UpdateUserResult> {
    const parsed = updateUserSchema.safeParse(input);
    if (!parsed.success) {
      return { status: "invalidInput" };
    }
    try {
      const actor = await this.GetActor(sessionId);
      if (!actor) {
        return { status: "stale" };
      }
      if (!(await validActorPin(actor, actorPin))) {
        return { status: "incorrectPin" };
      }
      return await this.ChangeUser(sessionId, id, {
        identity: parsed.data,
        actor,
        version,
      });
    } catch {
      return { status: "storageError" };
    }
  }

  async SetUserActive(
    sessionId: string,
    id: string,
    active: boolean,
    version: string
  ): Promise<UserChangeResult> {
    if (typeof active !== "boolean") {
      return { status: "invalidInput" };
    }
    return await this.ChangeUser(sessionId, id, { active, version });
  }

  private ChangeUser(
    sessionId: string,
    id: string,
    change:
      | { identity: UpdateUserInput; actor: UserRecord; version: string }
      | { active: boolean; version: string }
  ) {
    return this.WithActor(sessionId, async (actor) => {
      const current = await this.repository.Get(id);
      if (!current) {
        return { status: "notFound" };
      }
      if (
        current.updatedAt !== change.version ||
        ("identity" in change && !matchesActor(actor, change.actor))
      ) {
        return { status: "stale" };
      }
      const updated = {
        ...current,
        ...("identity" in change ? change.identity : { active: change.active }),
        updatedAt: nextUpdatedAt(current),
      };
      if (!updated.active && actor.id === id) {
        return { status: "selfDeactivation" };
      }
      if (
        current.active &&
        current.role === "owner" &&
        (!updated.active || updated.role !== "owner") &&
        !(await this.repository.HasOtherActiveOwner(id))
      ) {
        return { status: "lastOwner" };
      }
      if (
        updated.username !== current.username &&
        (await this.repository.FindByUsername(updated.username))
      ) {
        return { status: "duplicateUsername" };
      }
      await this.repository.Save(updated);
      return { status: "ok", user: publicUser(updated) };
    });
  }

  async CompleteLoginSetup(
    id: string,
    username: string,
    password: string,
    setup: LoginSetup,
    startSession: (user: User) => Promise<void>
  ): Promise<LoginSetupResult> {
    const name = usernameSchema.safeParse(username);
    const { pin, newPassword, version } = setup;
    if (pin === undefined && newPassword === undefined) {
      return { status: "invalid" };
    }
    if (
      !name.success ||
      (pin !== undefined && !pinSchema.safeParse(pin).success) ||
      (newPassword !== undefined &&
        !replacementPasswordSchema.safeParse(newPassword).success)
    ) {
      return { status: "invalid" };
    }
    try {
      const record = await this.repository.Get(id);
      if (
        !record?.active ||
        record.updatedAt !== version ||
        record.username !== name.data ||
        (record.pin === undefined) !== (pin !== undefined) ||
        Boolean(record.mustChangePassword) !== (newPassword !== undefined) ||
        !(await verifyCredential(password, record.password))
      ) {
        return { status: "invalid" };
      }
      const nextPin =
        pin === undefined ? record.pin : await hashCredential(pin);
      const nextPassword =
        newPassword === undefined
          ? record.password
          : await hashCredential(newPassword);
      return await this.transactions.transaction(
        "rw",
        ["users", "sessions"],
        async (): Promise<LoginSetupResult> => {
          const current = await this.repository.Get(id);
          if (
            !current?.active ||
            current.username !== record.username ||
            current.updatedAt !== version ||
            current.pin?.hash !== record.pin?.hash ||
            current.mustChangePassword !== record.mustChangePassword ||
            current.password.hash !== record.password.hash ||
            current.password.salt !== record.password.salt
          ) {
            return { status: "invalid" };
          }
          const updated = {
            ...current,
            pin: nextPin,
            password: nextPassword,
            mustChangePassword: false,
            updatedAt: nextUpdatedAt(current),
          };
          const user = publicUser(updated);
          await this.repository.Save(updated);
          await startSession(user);
          return { status: "ok", user };
        }
      );
    } catch {
      return { status: "storageError" };
    }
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
