import type { StockriloDatabase } from "@/db/database";
import type { UserRecord } from "./users.model";

export interface UsersRepositoryContract {
  /** Looks up the exact username index key and returns undefined if absent. */
  FindByUsername: (username: string) => Promise<UserRecord | undefined>;
  /** Reads the complete stored record by ID or returns undefined if missing. */
  Get: (id: string) => Promise<UserRecord | undefined>;
  /** Checks whether an active owner would remain after excluding the supplied account. */
  HasOtherActiveOwner: (id: string) => Promise<boolean>;
  /** Returns whether any account exists, including inactive accounts. */
  HasUsers: () => Promise<boolean>;
  /** Adds an account and rejects duplicate IDs or usernames. */
  Insert: (record: UserRecord) => Promise<void>;
  /** Reads all stored accounts, including inactive ones. */
  List: () => Promise<UserRecord[]>;
  /** Replaces the full record by ID or inserts it if absent. */
  Save: (record: UserRecord) => Promise<void>;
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
  async HasUsers() {
    return (await this.users.count()) > 0;
  }
  List() {
    return this.users.toArray();
  }
  async HasOtherActiveOwner(id: string) {
    const other = await this.users
      .filter((user) => user.id !== id && user.active && user.role === "owner")
      .first();
    return Boolean(other);
  }
  async Insert(record: UserRecord) {
    await this.users.add(record);
  }
  async Save(record: UserRecord) {
    await this.users.put(record);
  }
}
