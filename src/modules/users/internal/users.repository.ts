import type { StockriloDatabase } from "@/db/database";
import type { UpdateIdentity, UserRecord } from "./users.model";

import { publicUser } from "./users.model";
export class UsersRepository {
  private readonly database: StockriloDatabase;
  constructor(database: StockriloDatabase) {
    this.database = database;
  }
  private get users() {
    return this.database.table<UserRecord, string>("users");
  }
  get(id: string) {
    return this.users.get(id);
  }
  findByUsername(username: string) {
    return this.users.get({ username });
  }
  async insertInitialOwner(owner: UserRecord) {
    return await this.database.transaction("rw", this.users, async () => {
      if ((await this.users.count()) !== 0) {
        return false;
      }
      await this.users.add(owner);
      return true;
    });
  }
  async updateIdentity(id: string, changes: UpdateIdentity) {
    return await this.database.transaction("rw", this.users, async () => {
      const record = await this.get(id);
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
