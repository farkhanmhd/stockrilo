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
    return this.service.createInitialOwner(input);
  }
  GetUser(id: string) {
    return this.service.get(id);
  }
  FindByUsername(username: string) {
    return this.service.findByUsername(username);
  }
  UpdateIdentity(id: string, input: UpdateIdentity) {
    return this.service.updateIdentity(id, input);
  }
  VerifyCredential(id: string, kind: CredentialKind, value: string) {
    return this.service.verify(id, kind, value);
  }
}
export const usersClient = new UsersClient(db);
