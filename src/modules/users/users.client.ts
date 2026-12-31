import type { StockriloDatabase } from "@/db/database";
import { db } from "@/db/database";
import { createSessionClient } from "@/modules/auth/session.client";
import type { UpdateBusinessSettings } from "@/modules/settings/settings.client";
import { createSettingsClient } from "@/modules/settings/settings.client";
import type { ProfileServiceContract } from "./internal/profile.service";
import { ProfileService } from "./internal/profile.service";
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
  ProfileIdentity,
  ProfileOperation,
  ProfileResult,
  ResetPasswordResult,
  UpdateIdentity,
  User,
} from "./internal/users.model";
export {
  passwordSchema,
  USER_TYPES,
  usernameSchema,
} from "./internal/users.model";

export interface UsersClientContract extends ProfileServiceContract {
  /** Only created returns the Owner and one-time recovery code. Invalid input, an existing account and storage errors return distinct statuses. Web Crypto failures reject. */
  CreateInitialOwner: (
    input: InitialOwner,
    settings?: UpdateBusinessSettings
  ) => Promise<CreateInitialOwnerResult>;
  /** Returns a public account by normalized username or undefined if absent. Invalid usernames, invalid stored metadata or PIN records, and storage errors reject. */
  FindByUsername: (username: string) => Promise<User | undefined>;
  /** Returns public account data or undefined if missing. Storage errors and invalid stored metadata or PIN records reject. */
  GetUser: (id: string) => Promise<User | undefined>;
  /** Returns whether any account exists. Rejects if storage is unavailable. */
  HasUsers: () => Promise<boolean>;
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
  readonly ResetPassword: ProfileServiceContract["ResetPassword"];
  readonly RunProfileOperation: ProfileServiceContract["RunProfileOperation"];
  readonly VerifyRecoveryCode: ProfileServiceContract["VerifyRecoveryCode"];
  constructor(database: StockriloDatabase) {
    const repository = new UsersRepository(database);
    const profile = new ProfileService(
      createSessionClient(database),
      repository,
      database
    );
    this.ResetPassword = profile.ResetPassword.bind(profile);
    this.RunProfileOperation = profile.RunProfileOperation.bind(profile);
    this.VerifyRecoveryCode = profile.VerifyRecoveryCode.bind(profile);
    this.service = new UsersService(
      repository,
      createSettingsClient(database),
      database
    );
  }

  CreateInitialOwner(input: InitialOwner, settings?: UpdateBusinessSettings) {
    return this.service.CreateInitialOwner(input, settings);
  }
  HasUsers() {
    return this.service.HasUsers();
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
