export const baseUnits = ["g", "ml", "pcs"] as const;
export type BaseUnit = (typeof baseUnits)[number];

const families = {
  g: ["kg", "g"],
  ml: ["L", "ml"],
  pcs: ["pcs", "portion", "pack", "box", "bottle"],
} as const;

export const inventoryUnits = [
  ...families.g,
  ...families.ml,
  ...families.pcs,
] as const;
export type InventoryUnit = (typeof inventoryUnits)[number];
export type StockStatus = "outOfStock" | "lowStock" | "inStock";

export function getBaseUnit(unit: InventoryUnit): BaseUnit {
  if (unit === "kg" || unit === "g") {
    return "g";
  }
  if (unit === "L" || unit === "ml") {
    return "ml";
  }
  return "pcs";
}

export function getCompatibleUnits(
  unit: InventoryUnit
): readonly InventoryUnit[] {
  return families[getBaseUnit(unit)];
}

const decimalPattern = /^(?<whole>\d+)(?:[.,](?<fraction>\d+))?$/u;
const nonZeroDigit = /[1-9]/u;

function decimalPlaces(unit: InventoryUnit) {
  if (getBaseUnit(unit) === "pcs") {
    return 0;
  }
  return unit === "kg" || unit === "L" ? 6 : 3;
}

export function convertQuantity(
  value: string | number,
  from: InventoryUnit,
  to: InventoryUnit
): number | null {
  if (
    !(getCompatibleUnits(from).includes(to) && inventoryUnits.includes(from))
  ) {
    return null;
  }
  const match = decimalPattern.exec(String(value).trim());
  if (!match?.groups) {
    return null;
  }

  // Parse into whole pieces or thousandths of a gram/milliliter before scaling.
  const { whole = "", fraction = "" } = match.groups;
  const places = decimalPlaces(from);
  if (nonZeroDigit.test(fraction.slice(places))) {
    return null;
  }
  const digits = fraction.slice(0, places);
  const scaled = Number(whole + digits.padEnd(places, "0"));
  // Leave room for rounding back to thousandths after display conversion.
  const thousandths = places === 0 ? scaled * 1000 : scaled;
  if (thousandths > Number.MAX_SAFE_INTEGER / 4) {
    return null;
  }
  return scaled / 10 ** decimalPlaces(to);
}

export function toBaseQuantity(value: string | number, unit: InventoryUnit) {
  return convertQuantity(value, unit, getBaseUnit(unit));
}

export function getStockStatus(quantity: number, minimum: number): StockStatus {
  if (quantity === 0) {
    return "outOfStock";
  }
  return quantity <= minimum ? "lowStock" : "inStock";
}
