import type { DexieOptions, EntityTable } from "dexie";
import Dexie from "dexie";
import type { BusinessSettings } from "@/modules/settings/settings.client";

export class StockriloDatabase extends Dexie {
  settings!: EntityTable<BusinessSettings, "id">;
  constructor(name = "stockrilo", options?: DexieOptions) {
    super(name, options);

    this.version(1).stores({
      settings: "id",
    });
    this.version(2).stores({ users: "id, &username" });
  }
}

export const db = new StockriloDatabase();
