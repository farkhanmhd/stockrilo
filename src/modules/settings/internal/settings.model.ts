import { z } from "zod";

export const SETTINGS_RECORD_ID = "default" as const;
export const themeSchema = z.enum(["light", "dark", "system"]);

export const BUSINESS_TYPES = [
  "general",
  "restaurant",
  "cafe",
  "foodStall",
  "beverageShop",
  "retail",
  "grocery",
  "laundry",
  "barbershop",
  "service",
] as const;

export const businessTypeSchema = z.enum(BUSINESS_TYPES);

export const businessSettingsSchema = z.object({
  id: z.literal(SETTINGS_RECORD_ID),
  businessName: z.string().trim().min(1),
  address: z.string(),
  phone: z.string(),
  email: z.string(),
  businessType: businessTypeSchema,
  currency: z.string().min(1),
  timezone: z.string().min(1),
  receiptFooter: z.string(),
  taxEnabled: z.boolean(),
  taxName: z.string(),
  taxRate: z.number().min(0).max(100),
  taxInclusive: z.boolean(),
  theme: themeSchema,
  autoLockMinutes: z.number().int().min(0),
  updatedAt: z.string(),
});

export const updateBusinessSettingsSchema = businessSettingsSchema
  .omit({ id: true, updatedAt: true })
  .partial();

export type ThemeMode = z.infer<typeof themeSchema>;
export type BusinessType = z.infer<typeof businessTypeSchema>;
export type BusinessSettings = z.infer<typeof businessSettingsSchema>;
export type UpdateBusinessSettings = z.infer<
  typeof updateBusinessSettingsSchema
>;

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  id: SETTINGS_RECORD_ID,
  businessName: "Stockrilo Store",
  address: "",
  phone: "",
  email: "",
  businessType: "general",
  currency: "IDR",
  timezone: "Asia/Jakarta",
  receiptFooter: "",
  taxEnabled: true,
  taxName: "VAT",
  taxRate: 11,
  taxInclusive: true,
  theme: "system",
  autoLockMinutes: 5,
  updatedAt: new Date(0).toISOString(),
};
