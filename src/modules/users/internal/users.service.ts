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
  ownerSchema,
  publicUser,
  updateIdentitySchema,
  usernameSchema,
} from "./users.model";
import type { UsersRepositoryContract } from "./users.repository";

export interface UsersServiceContract {
  CreateInitialOwner: (
    input: InitialOwner
  ) => Promise<CreateInitialOwnerResult>;
  FindByUsername: (username: string) => Promise<User | undefined>;
  Get: (id: string) => Promise<User | undefined>;
  UpdateIdentity: (
    id: string,
    input: UpdateIdentity
  ) => Promise<User | undefined>;
  Verify: (id: string, kind: CredentialKind, value: string) => Promise<boolean>;
}

export class UsersService implements UsersServiceContract {
  private readonly repository: UsersRepositoryContract;
  constructor(repository: UsersRepositoryContract) {
    this.repository = repository;
  }

  async CreateInitialOwner(
    input: InitialOwner
  ): Promise<CreateInitialOwnerResult> {
    const parsed = ownerSchema.safeParse(input);
    if (!parsed.success) {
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
      if (!(await this.repository.InsertInitialOwner(owner))) {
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
    return await this.repository.UpdateIdentity(
      id,
      updateIdentitySchema.parse(input)
    );
  }

  async Verify(id: string, kind: CredentialKind, value: string) {
    const record = await this.repository.Get(id);
    const credential = record?.[kind];
    return credential ? await verifyCredential(value, credential) : false;
  }
}
