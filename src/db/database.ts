import type { DexieOptions, EntityTable } from "dexie";
import Dexie from "dexie";
import type { Session } from "@/modules/auth/auth.client";
import type { BusinessSettings } from "@/modules/settings/settings.client";

export class StockriloDatabase extends Dexie {
  sessions!: EntityTable<Session, "id">;
  settings!: EntityTable<BusinessSettings, "id">;
  constructor(name = "stockrilo", options?: DexieOptions) {
    super(name, options);

    this.version(1).stores({
      settings: "id",
    });
    this.version(2).stores({ users: "id, &username" });
    this.version(3).stores({ sessions: "id" });
    this.version(4).stores({ categories: "id, &normalizedName, position" });
    this.version(5).stores({ products: "id, categoryId" });
    this.version(6).stores({
      modifierGroups: "id, &normalizedName, createdAt",
    });
    this.version(7).stores({
      inventoryItems: "id, defaultSlotId",
      bomSlots: "id, &normalizedName",
      stockMovements: "id, inventoryItemId, createdAt",
    });
  }
}

export type TransactionRunner = Pick<StockriloDatabase, "transaction">;

export const db = new StockriloDatabase();
