import { hashCredential, verifyCredential } from "./credentials";
import type {
  CredentialKind,
  InitialOwner,
  UpdateIdentity,
  UserRecord,
} from "./users.model";
import {
  ownerSchema,
  publicUser,
  updateIdentitySchema,
  usernameSchema,
} from "./users.model";
import type { UsersRepository } from "./users.repository";

export class UsersService {
  private readonly repository: UsersRepository;
  constructor(repository: UsersRepository) {
    this.repository = repository;
  }

  async CreateInitialOwner(input: InitialOwner) {
    const { fullName, username, password, pin } = ownerSchema.parse(input);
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
    if (!(await this.repository.InsertInitialOwner(owner))) {
      return;
    }
    return { user: publicUser(owner), recoveryCode };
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
