/**
 * Convex-backed credential storage — replaces filesystem credential files.
 *
 * Values are encrypted before storage using CREDENTIAL_ENCRYPTION_KEY.
 * If no encryption key is set, values are stored base64-encoded (dev mode).
 */
import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import { getConvexClient, api } from "./convex-client.js";

const ALGORITHM = "aes-256-gcm";

function getEncryptionKey(): Buffer | null {
  const key = process.env.CREDENTIAL_ENCRYPTION_KEY;
  if (!key) return null;
  return createHash("sha256").update(key).digest();
}

function encrypt(plaintext: string): string {
  const key = getEncryptionKey();
  if (!key) {
    return Buffer.from(plaintext, "utf8").toString("base64");
  }

  const iv = randomBytes(16);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([iv, authTag, encrypted]);
  return combined.toString("base64");
}

function decrypt(ciphertext: string): string {
  const key = getEncryptionKey();
  if (!key) {
    return Buffer.from(ciphertext, "base64").toString("utf8");
  }

  const combined = Buffer.from(ciphertext, "base64");
  const iv = combined.subarray(0, 16);
  const authTag = combined.subarray(16, 32);
  const encrypted = combined.subarray(32);
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return decipher.update(encrypted) + decipher.final("utf8");
}

export async function getCredential(
  channelType: string,
  credentialKey: string,
): Promise<string | null> {
  const client = getConvexClient();
  const encrypted = await client.query(api.credentials.get, {
    channelType,
    credentialKey,
  });
  if (!encrypted) return null;
  return decrypt(encrypted);
}

export async function getCredentialJson<T>(
  channelType: string,
  credentialKey: string,
): Promise<T | null> {
  const raw = await getCredential(channelType, credentialKey);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setCredential(
  channelType: string,
  credentialKey: string,
  value: string,
): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.credentials.set, {
    channelType,
    credentialKey,
    encryptedValue: encrypt(value),
  });
}

export async function setCredentialJson(
  channelType: string,
  credentialKey: string,
  value: unknown,
): Promise<void> {
  return setCredential(channelType, credentialKey, JSON.stringify(value));
}

export async function removeCredential(
  channelType: string,
  credentialKey: string,
): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.credentials.remove, {
    channelType,
    credentialKey,
  });
}

export async function removeChannelCredentials(
  channelType: string,
): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.credentials.removeByChannel, { channelType });
}

export async function listChannelCredentials(
  channelType: string,
): Promise<Array<{ key: string; value: string }>> {
  const client = getConvexClient();
  const entries = await client.query(api.credentials.listByChannel, { channelType });
  return entries.map((e) => ({
    key: e.credentialKey,
    value: decrypt(e.encryptedValue),
  }));
}
