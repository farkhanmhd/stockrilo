import { z } from "zod";
import type { BaseUnit, InventoryUnit } from "./inventory-units";
import { inventoryUnits } from "./inventory-units";

const id = z.string().trim().min(1);
const quantity = z.union([z.string(), z.number()]);
const unit = z.enum(inventoryUnits);
const metadata = z.strictObject({
  name: id,
  category: z.string().trim(),
  displayUnit: unit,
  defaultSlotId: id.nullable().optional(),
  minimumStock: quantity,
});
export const createSchema = metadata.extend({
  requestId: id,
  kind: z.enum(["ingredient", "material", "finishedGood"]).optional(),
  initialStock: quantity,
});
export const updateSchema = metadata.partial();
export function validAdjustmentReason(input: {
  operation: string;
  reason?: string;
}) {
  return !input.reason || input.operation === "deduct";
}
export const adjustmentSchema = z
  .strictObject({
    requestId: id,
    operation: z.enum(["add", "deduct", "set"]),
    quantity,
    unit,
    reason: z.enum(["damaged", "expired"]).optional(),
    note: z.string().trim().optional(),
  })
  .refine(validAdjustmentReason);

export const slotNameSchema = z
  .string()
  .normalize()
  .trim()
  .toLowerCase()
  .transform((name) => name.replace(/[\s_-]+/gu, "_").replace(/^_|_$/gu, ""))
  .pipe(z.string().regex(/^[\p{L}\p{N}][\p{L}\p{N}\p{M}_]*$/u));

export type CreateInventoryItemInput = z.infer<typeof createSchema>;
export type UpdateInventoryItemInput = z.infer<typeof updateSchema>;
export type AdjustStockInput = z.infer<typeof adjustmentSchema>;

export interface InventoryItem {
  baseUnit: BaseUnit;
  category: string;
  createdAt: string;
  defaultSlotId: string | null;
  deletedAt: string | null;
  displayUnit: InventoryUnit;
  id: string;
  kind: NonNullable<CreateInventoryItemInput["kind"]>;
  minimumStock: number;
  name: string;
  quantityOnHand: number;
  updatedAt: string;
}

export interface BomSlot {
  createdAt: string;
  id: string;
  name: string;
  normalizedName: string;
  updatedAt: string;
}

export interface StockMovement {
  readonly actorId: string;
  readonly balance: number;
  readonly baseUnit: BaseUnit;
  readonly createdAt: string;
  readonly delta: number;
  readonly id: string;
  readonly inventoryItemId: string;
  readonly itemName: string;
  readonly note: string;
  readonly transactionId?: string;
  readonly type:
    | "initial"
    | "addition"
    | "adjustment"
    | "damaged"
    | "expired"
    | "sale"
    | "consumption"
    | "refund";
}
export interface MovementFilter {
  inventoryItemId?: string;
  type?: StockMovement["type"];
}
export type InventoryResult<T> =
  | { status: "success"; data: T }
  | {
      status:
        | "signedOut"
        | "invalid"
        | "notFound"
        | "storageError"
        | "duplicate"
        | "inUse"
        | "noChange";
    }
  | { status: "insufficientStock"; available: number; baseUnit: BaseUnit };
