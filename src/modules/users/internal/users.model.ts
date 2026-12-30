import { z } from "zod";
import type { Credential } from "./credentials";
import { credentialSchema } from "./credentials";

export const USER_TYPES = [
  "owner",
  "administrator",
  "manager",
  "cashier",
  "employee",
] as const;
export const usernameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9._-]+$/u)
  .toLowerCase();
const identitySchema = z.object({
  fullName: z.string().trim().min(1),
  username: usernameSchema,
});

export const ownerSchema = identitySchema.extend({
  password: z.string().refine((value) => value.trim().length >= 8),
  pin: z.string().regex(/^[0-9]{4}$/u),
});
export const updateIdentitySchema = identitySchema
  .partial()
  .strict()
  .refine(
    (value) => value.fullName !== undefined || value.username !== undefined
  );

const metadataSchema = identitySchema.extend({
  id: z.string().min(1),
  role: z.enum(USER_TYPES),
  active: z.boolean(),
  permissions: z.array(z.string()),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
const storedPinSchema = credentialSchema.optional();
export interface UserRecord extends z.infer<typeof metadataSchema> {
  password: Credential;
  pin?: Credential;
  recovery?: Credential;
}
export type InitialOwner = z.infer<typeof ownerSchema>;
export type UpdateIdentity = z.infer<typeof updateIdentitySchema>;
export type CredentialKind = "password" | "pin" | "recovery";

export function publicUser(record: UserRecord) {
  return {
    ...metadataSchema.parse(record),
    hasPin: storedPinSchema.parse(record.pin) !== undefined,
  };
}
export type User = ReturnType<typeof publicUser>;

export type CreateInitialOwnerResult =
  | { status: "created"; user: User; recoveryCode: string }
  | { status: "alreadyInitialized" | "invalidInput" | "storageError" };
