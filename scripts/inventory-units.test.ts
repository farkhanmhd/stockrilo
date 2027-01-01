import { expect, test } from "bun:test";
import {
  baseUnits,
  convertQuantity,
  getBaseUnit,
  getCompatibleUnits,
  getStockStatus,
  inventoryUnits,
  toBaseQuantity,
} from "../src/modules/inventory/inventory.client";

const families = [
  { base: "g", units: ["kg", "g"] },
  { base: "ml", units: ["L", "ml"] },
  { base: "pcs", units: ["pcs", "portion", "pack", "box", "bottle"] },
] as const;

test("inventory exposes exactly the nine supported units and three canonical units", () => {
  expect(baseUnits).toHaveLength(3);
  expect(inventoryUnits).toHaveLength(9);
  for (const { base, units } of families) {
    expect(baseUnits).toContain(base);
    for (const unit of units) {
      expect(inventoryUnits).toContain(unit);
      expect(getBaseUnit(unit)).toBe(base);
      expect(new Set(getCompatibleUnits(unit))).toEqual(new Set(units));
    }
  }
});

for (const { base, units } of families) {
  test(`${base} quantities cannot cross measurement families`, () => {
    const incompatible = inventoryUnits.filter(
      (unit) => getBaseUnit(unit) !== base
    );
    for (const from of units) {
      for (const to of incompatible) {
        expect(convertQuantity(1, from, to)).toBeNull();
        expect(convertQuantity(0, from, to)).toBeNull();
      }
    }
  });
}

for (const [large, small] of [
  ["kg", "g"],
  ["L", "ml"],
] as const) {
  test(`${large} accepts both decimal separators and round-trips thousandths of ${small}`, () => {
    expect(toBaseQuantity(" 1,234567 ", large)).toBe(1234.567);
    expect(toBaseQuantity("1.234567", large)).toBe(1234.567);
    expect(convertQuantity(1234.567, small, large)).toBe(1.234_567);
    expect(toBaseQuantity("0.000001", large)).toBe(0.001);
    expect(convertQuantity(0.001, small, large)).toBe(0.000_001);
    expect(toBaseQuantity("0,0010", small)).toBe(0.001);
  });
  test(`${large} rejects excess precision instead of rounding`, () => {
    expect(toBaseQuantity("0.0000001", large)).toBeNull();
    expect(toBaseQuantity("1.0011", small)).toBeNull();
    expect(toBaseQuantity("0,0001", small)).toBeNull();
  });
  test(`${large} preserves the largest supported canonical quantity and rejects the next thousandth`, () => {
    expect(toBaseQuantity("2251799813.685247", large)).toBe(
      2_251_799_813_685.247
    );
    expect(convertQuantity(2_251_799_813_685.247, small, large)).toBe(
      2_251_799_813.685_247
    );
    expect(toBaseQuantity("2251799813.685248", large)).toBeNull();
    expect(toBaseQuantity("2251799813685.248", small)).toBeNull();
  });
}

const counts = families[2].units;
test("count units convert one to one, including whole decimal inputs", () => {
  for (const from of counts) {
    expect(toBaseQuantity("1,00", from)).toBe(1);
    for (const to of counts) {
      expect(convertQuantity(7, from, to)).toBe(7);
    }
  }
});
test("count units reject fractions and overflow", () => {
  for (const unit of counts) {
    expect(toBaseQuantity("0,001", unit)).toBeNull();
    expect(toBaseQuantity(1.5, unit)).toBeNull();
    expect(toBaseQuantity(2_251_799_813_685, unit)).toBe(2_251_799_813_685);
    expect(toBaseQuantity(2_251_799_813_686, unit)).toBeNull();
  }
});
test("all units accept zero and reject negative quantities", () => {
  for (const unit of inventoryUnits) {
    expect(toBaseQuantity(0, unit)).toBe(0);
    expect(toBaseQuantity(-1, unit)).toBeNull();
    expect(toBaseQuantity("-0.001", unit)).toBeNull();
  }
});
test("malformed and nonfinite quantities are rejected", () => {
  for (const input of [
    "",
    "  ",
    ".",
    "1,",
    "1.2.3",
    "1,2.3",
    "1 2",
    "1e3",
    "12g",
    "0x10",
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ]) {
    expect(toBaseQuantity(input, "g")).toBeNull();
  }
});
test("empty stock takes precedence even when the minimum is zero", () => {
  expect(getStockStatus(0, 0)).toBe("outOfStock");
  expect(getStockStatus(0, 1)).toBe("outOfStock");
  expect(getStockStatus(0.001, 0)).toBe("inStock");
});
test("positive balances are low through the minimum and in stock immediately above", () => {
  expect(getStockStatus(0.999, 1)).toBe("lowStock");
  expect(getStockStatus(1, 1)).toBe("lowStock");
  expect(getStockStatus(1.001, 1)).toBe("inStock");
});
