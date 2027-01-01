import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import type {
  CreateInventoryItemInput,
  InventoryResult,
} from "../src/modules/inventory/inventory.client";
import { InventoryClient } from "../src/modules/inventory/inventory.client";

export const sessionId = "d8e7079b-e102-4044-9219-4c587b7c143f";
export const itemInput = {
  name: "Milk",
  category: "Dairy",
  displayUnit: "L",
  initialStock: "0.5",
  minimumStock: "0.1",
  requestId: "initial",
} satisfies CreateInventoryItemInput;

const databases: StockriloDatabase[] = [];
export function closeDatabases() {
  for (const db of databases.splice(0)) {
    db.close();
  }
}

export async function fixture(indexedDB = new IDBFactory()) {
  const database = new StockriloDatabase("inventory-test", {
    indexedDB,
    IDBKeyRange,
  });
  databases.push(database);
  await database.sessions.put({
    id: sessionId,
    userId: "merchant",
    locked: false,
    lastActivity: 1,
  });
  return { database, client: new InventoryClient(database), indexedDB };
}

export function data<T>(result: InventoryResult<T>): T {
  if (result.status !== "success") {
    throw new Error(`Expected success, received ${result.status}`);
  }
  return result.data;
}
