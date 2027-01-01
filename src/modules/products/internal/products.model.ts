import { z } from "zod";

export interface Product {
  categoryId: string;
  createdAt: string;
  id: string;
  image?: File;
  name: string;
  price: number;
  sku?: string;
  updatedAt: string;
}

export interface ProductInput {
  categoryId: string;
  image?: File;
  name: string;
  price: string;
  sku?: string;
}

export type ProductReadResult =
  | { status: "success"; product: Product }
  | { status: "notFound" | "signedOut" | "storageError" };

export interface ProductChangeResult {
  status:
    | "success"
    | "notFound"
    | "invalid"
    | "categoryUnavailable"
    | "signedOut"
    | "storageError";
}

export const productImageTypes = ["image/png", "image/jpeg", "image/webp"];
export const productImageSchema = z
  .file()
  .mime(productImageTypes)
  .min(1)
  .max(5 * 1024 * 1024);

export const productNameSchema = z.string().trim().min(1);

export function currencyPrecision(currency: string) {
  return (
    new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2
  );
}

const decimalPrice = /^\d+(?:[.,]\d+)?$/u;
const leadingZeros = /^0+(?=\d)/u;

export function productPriceSchema(currency: string) {
  const digits = currencyPrecision(currency);
  return z
    .string()
    .trim()
    .regex(decimalPrice)
    .transform((input) => input.replace(",", "."))
    .refine((value) => {
      const [whole, fraction = ""] = value.split(".");
      if (fraction.length > digits) {
        return false;
      }
      // Require a lossless round trip before storing the price as a number.
      const minorUnits =
        whole.replace(leadingZeros, "") + fraction.padEnd(digits, "0");
      return (
        Number.isSafeInteger(Number(minorUnits)) &&
        Number(value).toFixed(digits).replace(".", "") === minorUnits
      );
    })
    .transform(Number);
}

export function productSchema(currency: string) {
  return z.object({
    categoryId: z.string().min(1),
    image: productImageSchema.optional(),
    name: productNameSchema,
    price: productPriceSchema(currency),
    sku: z
      .string()
      .trim()
      .optional()
      .transform((value) => value || undefined),
  });
}
