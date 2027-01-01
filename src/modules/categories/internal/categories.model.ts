import { z } from "zod";

export const categoryNameSchema = z.string().trim().min(1);

export interface Category {
  active: boolean;
  id: string;
  name: string;
  position: number;
  productCount: number;
}

export interface CategoryRecord extends Omit<Category, "productCount"> {
  createdAt: string;
  normalizedName: string;
  updatedAt: string;
}

export type CategoryDirection = "up" | "down";

export type CategoryChangeResult =
  | { status: "success" }
  | {
      status:
        | "invalid"
        | "duplicate"
        | "missing"
        | "signedOut"
        | "inUse"
        | "storageError";
    };

export type ProductCounts = (
  ids: string[]
) => Promise<ReadonlyMap<string, number>>;
