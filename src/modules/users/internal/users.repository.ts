import type { StockriloDatabase } from "@/db/database";
import type { UpdateIdentity, User, UserRecord } from "./users.model";

import { publicUser } from "./users.model";

export interface UsersRepositoryContract {
  FindByUsername: (username: string) => Promise<UserRecord | undefined>;
  Get: (id: string) => Promise<UserRecord | undefined>;
  InsertInitialOwner: (owner: UserRecord) => Promise<boolean>;
  UpdateIdentity: (
    id: string,
    changes: UpdateIdentity
  ) => Promise<User | undefined>;
}

export class UsersRepository implements UsersRepositoryContract {
  private readonly database: StockriloDatabase;
  constructor(database: StockriloDatabase) {
    this.database = database;
  }
  private get users() {
    return this.database.table<UserRecord, string>("users");
  }
  Get(id: string) {
    return this.users.get(id);
  }
  FindByUsername(username: string) {
    return this.users.get({ username });
  }
  async InsertInitialOwner(owner: UserRecord) {
    return await this.database.transaction("rw", this.users, async () => {
      if ((await this.users.count()) !== 0) {
        return false;
      }
      await this.users.add(owner);
      return true;
    });
  }
  async UpdateIdentity(id: string, changes: UpdateIdentity) {
    return await this.database.transaction("rw", this.users, async () => {
      const record = await this.Get(id);
      if (!record) {
        return;
      }
      const updated = {
        ...record,
        fullName: changes.fullName ?? record.fullName,
        username: changes.username ?? record.username,
        updatedAt: new Date().toISOString(),
      };
      const user = publicUser(updated);
      await this.users.put(updated);
      return user;
    });
  }
}
