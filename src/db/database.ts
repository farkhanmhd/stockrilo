import type { EntityTable } from "dexie";
import Dexie from "dexie";
import type { BusinessSettings } from "@/modules/settings/settings.client";

export class StockriloDatabase extends Dexie {
  settings!: EntityTable<BusinessSettings, "id">;
  constructor() {
    super("stockrilo");

    this.version(1).stores({
      settings: "id",
    });
  }
}

export const db = new StockriloDatabase();
