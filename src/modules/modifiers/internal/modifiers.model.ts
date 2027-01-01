import { z } from "zod";

export const modifierGroupNameSchema = z.string().trim().min(1);

export const createModifierGroupSchema = z.object({
  name: modifierGroupNameSchema,
  selection: z.enum(["single", "multiple"]),
  required: z.boolean(),
});

export type CreateModifierGroupInput = z.infer<
  typeof createModifierGroupSchema
>;

export interface ModifierGroup extends CreateModifierGroupInput {
  createdAt: string;
  id: string;
  updatedAt: string;
}

export interface CreateModifierGroupResult {
  status: "success" | "invalid" | "duplicate" | "signedOut" | "storageError";
}
