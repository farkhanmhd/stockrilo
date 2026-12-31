import { z } from "zod";

export const sessionSchema = z.strictObject({
  id: z.uuidv4(),
  userId: z.string().trim().min(1),
  lastActivity: z
    .number()
    .int()
    .positive()
    .refine((timestamp) => timestamp <= Date.now()),
  locked: z.literal(false),
});
export type Session = z.infer<typeof sessionSchema>;

export type LoginResult =
  | { status: "invalid" | "signedIn" }
  | {
      status: "passwordRequired";
      userId: string;
      version: string;
      needsPin: boolean;
    }
  | { status: "pinRequired"; userId: string; version: string };

export interface SessionDetails extends Session {
  name: string;
  username: string;
}
