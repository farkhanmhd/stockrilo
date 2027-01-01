import { z } from "zod";

export interface Product {
  categoryId: string;
  createdAt: string;
  id: string;
  name: string;
  price: number;
  updatedAt: string;
}

export interface ProductInput {
  categoryId: string;
  name: string;
  price: string;
}

export interface ProductChangeResult {
  status:
    | "success"
    | "invalid"
    | "categoryUnavailable"
    | "signedOut"
    | "storageError";
}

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
    name: productNameSchema,
    price: productPriceSchema(currency),
  });
}
