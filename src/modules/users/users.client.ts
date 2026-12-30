import type { StockriloDatabase } from "@/db/database";
import { db } from "@/db/database";
import type {
  CredentialKind,
  InitialOwner,
  UpdateIdentity,
} from "./internal/users.model";
import { UsersRepository } from "./internal/users.repository";
import { UsersService } from "./internal/users.service";

export type {
  CredentialKind,
  InitialOwner,
  UpdateIdentity,
  User,
} from "./internal/users.model";
export { USER_TYPES } from "./internal/users.model";

// Missing records return undefined. Storage and validation failures reject.
export class UsersClient {
  private readonly service: UsersService;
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
export const usersClient = new UsersClient(db);
