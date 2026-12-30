import { z } from "zod";

export const credentialSchema = z.strictObject({
  version: z.literal(1),
  salt: z.string().regex(/^[0-9a-f]{32}$/u),
  hash: z.string().regex(/^[0-9a-f]{64}$/u),
});

export type Credential = z.infer<typeof credentialSchema>;

const encoder = new TextEncoder();

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
}

async function deriveHash(value: string, salt: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(value),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  // Version 1 encodes the hexadecimal salt as UTF-8, matching the prototype.
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: 600_000,
      salt: encoder.encode(salt),
    },
    key,
    256
  );
  return toHex(new Uint8Array(bits));
}

export async function hashCredential(value: string): Promise<Credential> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return { version: 1, salt, hash: await deriveHash(value, salt) };
}

export async function verifyCredential(value: string, credential: Credential) {
  const result = credentialSchema.safeParse(credential);
  if (!result.success) {
    return false;
  }
  const { hash, salt } = result.data;
  const candidate = await deriveHash(value, salt);
  let difference = 0;
  for (let index = 0; index < hash.length; index += 1) {
    difference += Math.abs(
      candidate.charCodeAt(index) - hash.charCodeAt(index)
    );
  }
  return difference === 0;
}
