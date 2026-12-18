import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "../env";

// Clé dérivée du pepper : changer API_KEY_PEPPER rend les mots de passe SMTP illisibles (ils sont à ressaisir).
const key = () => createHash("sha256").update(`paygame-smtp:${env().API_KEY_PEPPER}`).digest();

/** AES-256-GCM. Format : `iv.tag.chiffré`, en base64url. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

/** `null` si la valeur est vide, altérée ou chiffrée avec un autre pepper. */
export function decryptSecret(stored: string): string | null {
  const [iv, tag, data] = stored.split(".");
  if (!iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
