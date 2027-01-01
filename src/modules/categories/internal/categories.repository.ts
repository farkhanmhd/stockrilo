import type { StockriloDatabase } from "@/db/database";
import type { CategoryRecord } from "./categories.model";

export interface CategoriesRepositoryContract {
  /** Returns the next position in the contiguous, zero-based list. */
  Count: () => Promise<number>;
  /** Permanently deletes a category and shifts all later positions down one. */
  Delete: (record: CategoryRecord) => Promise<void>;
  /** Returns a category by ID or undefined when absent. */
  Get: (id: string) => Promise<CategoryRecord | undefined>;
  /** Checks the unique name index across visible and hidden categories. */
  HasName: (normalizedName: string) => Promise<boolean>;
  /** Adds a record and rejects ID or name conflicts. */
  Insert: (record: CategoryRecord) => Promise<void>;
  /** Lists all rows in display order, including hidden categories. */
  List: () => Promise<CategoryRecord[]>;
  /** Updates just the visibility and modification time of an existing category. */
  SetActive: (id: string, active: boolean) => Promise<void>;
  /** Swaps two adjacent positions, leaving a boundary move unchanged. */
  Swap: (record: CategoryRecord, position: number) => Promise<void>;
}

export class CategoriesRepository implements CategoriesRepositoryContract {
  private readonly database: StockriloDatabase;
  constructor(database: StockriloDatabase) {
    this.database = database;
  }
  private get categories() {
    return this.database.table<CategoryRecord, string>("categories");
  }
  List() {
    return this.categories.orderBy("position").toArray();
  }
  Get(id: string) {
    return this.categories.get(id);
  }
  async HasName(normalizedName: string) {
    return Boolean(await this.categories.get({ normalizedName }));
  }
  Count() {
    return this.categories.count();
  }
  async Insert(record: CategoryRecord) {
    await this.categories.add(record);
  }
  async SetActive(id: string, active: boolean) {
    await this.categories.update(id, {
      active,
      updatedAt: new Date().toISOString(),
    });
  }
  async Swap(record: CategoryRecord, position: number) {
    const neighbor = await this.categories.get({ position });
    if (!neighbor) {
      return;
    }
    const updatedAt = new Date().toISOString();
    await this.categories.bulkPut([
      { ...record, position, updatedAt },
      { ...neighbor, position: record.position, updatedAt },
    ]);
  }
  async Delete(record: CategoryRecord) {
    await this.categories.delete(record.id);
    const updatedAt = new Date().toISOString();
    await this.categories
      .where("position")
      .above(record.position)
      .modify((row) => {
        row.position -= 1;
        row.updatedAt = updatedAt;
      });
  }
}
