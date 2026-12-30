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

  async createInitialOwner(input: InitialOwner) {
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
    if (!(await this.repository.insertInitialOwner(owner))) {
      return;
    }
    return { user: publicUser(owner), recoveryCode };
  }

  async findByUsername(username: string) {
    const record = await this.repository.findByUsername(
      usernameSchema.parse(username)
    );
    return record ? publicUser(record) : undefined;
  }

  async get(id: string) {
    const record = await this.repository.get(id);
    return record ? publicUser(record) : undefined;
  }

  async updateIdentity(id: string, input: UpdateIdentity) {
    return await this.repository.updateIdentity(
      id,
      updateIdentitySchema.parse(input)
    );
  }

  async verify(id: string, kind: CredentialKind, value: string) {
    const record = await this.repository.get(id);
    const credential = record?.[kind];
    return credential ? await verifyCredential(value, credential) : false;
  }
}
