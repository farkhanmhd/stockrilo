import type { StockriloDatabase } from "@/db/database";
import { db } from "@/db/database";
import type {
  CreateInitialOwnerResult,
  CredentialKind,
  InitialOwner,
  UpdateIdentity,
  User,
} from "./internal/users.model";
import { UsersRepository } from "./internal/users.repository";
import type { UsersServiceContract } from "./internal/users.service";
import { UsersService } from "./internal/users.service";

export type {
  CreateInitialOwnerResult,
  CredentialKind,
  InitialOwner,
  UpdateIdentity,
  User,
} from "./internal/users.model";
export { USER_TYPES } from "./internal/users.model";

export interface UsersClientContract {
  /** Only created returns the Owner and one-time recovery code. Invalid input, an existing account and storage errors return distinct statuses. Web Crypto failures reject. */
  CreateInitialOwner: (
    input: InitialOwner
  ) => Promise<CreateInitialOwnerResult>;
  /** Returns a public account by normalized username or undefined if absent. Invalid usernames, invalid stored metadata or PIN records, and storage errors reject. */
  FindByUsername: (username: string) => Promise<User | undefined>;
  /** Returns public account data or undefined if missing. Storage errors and invalid stored metadata or PIN records reject. */
  GetUser: (id: string) => Promise<User | undefined>;
  /** Returns the updated public account or undefined if missing. Invalid data, duplicate usernames and storage failures reject without committing changes. */
  UpdateIdentity: (
    id: string,
    input: UpdateIdentity
  ) => Promise<User | undefined>;
  /** Returns true for a match and false for a mismatch, missing account, absent credential or malformed credential. Storage and Web Crypto failures reject. This does not authorize access. */
  VerifyCredential: (
    id: string,
    kind: CredentialKind,
    value: string
  ) => Promise<boolean>;
}

export class UsersClient implements UsersClientContract {
  private readonly service: UsersServiceContract;
  constructor(database: StockriloDatabase) {
    this.service = new UsersService(new UsersRepository(database));
  }

  CreateInitialOwner(input: InitialOwner) {
    return this.service.CreateInitialOwner(input);
  }

  GetUser(id: string) {
    return this.service.Get(id);
  }

  FindByUsername(username: string) {
    return this.service.FindByUsername(username);
  }

  UpdateIdentity(id: string, input: UpdateIdentity) {
    return this.service.UpdateIdentity(id, input);
  }

  VerifyCredential(id: string, kind: CredentialKind, value: string) {
    return this.service.Verify(id, kind, value);
  }
}
export const usersClient: UsersClientContract = new UsersClient(db);
