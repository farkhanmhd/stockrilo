import { describe, expect, test as it } from "bun:test";
import { getStockLevels } from "../src/modules/inventory/hooks/use-inventory";
import type { InventoryItem } from "../src/modules/inventory/inventory.client";

const milk: InventoryItem = {
  id: "milk",
  name: "Milk",
  category: "Dairy",
  kind: "ingredient",
  baseUnit: "ml",
  displayUnit: "L",
  minimumStock: 100,
  quantityOnHand: 100,
  defaultSlotId: "slot",
  createdAt: "",
  updatedAt: "",
  deletedAt: null,
};
const items: InventoryItem[] = [
  milk,
  {
    ...milk,
    id: "cups",
    kind: "material",
    name: "Cups",
    category: "Packaging",
    quantityOnHand: 101,
    defaultSlotId: null,
  },
  {
    ...milk,
    id: "cream",
    name: "Cream",
    quantityOnHand: 0,
    defaultSlotId: "missing",
  },
  {
    ...milk,
    id: "latte",
    name: "Latte",
    kind: "finishedGood",
    quantityOnHand: 99,
  },
];
const slots = [
  {
    id: "slot",
    name: "milk_base",
    normalizedName: "milk_base",
    createdAt: "",
    updatedAt: "",
  },
];

describe("inventory stock levels", () => {
  it("includes raw ingredients and materials, resolving only known slot IDs", () => {
    const { rows } = getStockLevels(items, slots, "", "all");
    expect(
      rows.map(({ id, status, slotName }) => [id, status, slotName])
    ).toEqual([
      ["milk", "lowStock", "milk_base"],
      ["cups", "inStock", undefined],
      ["cream", "outOfStock", undefined],
    ]);
  });
  it("combines category and status while retaining all active item totals", () => {
    const result = getStockLevels(items, slots, "  DAIRY ", "outOfStock");
    expect(result.rows.map((item) => item.id)).toEqual(["cream"]);
    expect(result).toMatchObject({ total: 4, lowStock: 2, outOfStock: 1 });
  });
  it("searches partial names and clears filters without mutating records", () => {
    expect(
      getStockLevels(items, slots, "il", "all").rows.map((item) => item.id)
    ).toEqual(["milk"]);
    expect(getStockLevels(items, slots, "il", "inStock").rows).toEqual([]);
    expect(getStockLevels(items, slots, " ", "all").rows).toHaveLength(3);
    expect(items[0]).toEqual(milk);
  });
  it("empty inventory produces zero counts", () => {
    expect(getStockLevels([], [], "", "all")).toEqual({
      total: 0,
      lowStock: 0,
      outOfStock: 0,
      rows: [],
    });
  });
});
