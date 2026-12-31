import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto"

const VERSION = "v1"
const INFO = "tshirt-platform/shop-settings"

export class SettingsLockedError extends Error {
  constructor() {
    super("Stored keys cannot be read: SETTINGS_ENCRYPTION_KEY (or JWT_SECRET) has changed. Enter them again")
  }
}

/**
 * `info` names the purpose, so every kind of data has a key of its own. Without SETTINGS_ENCRYPTION_KEY it is
 * derived from JWT_SECRET, which production already requires
 */
export function deriveKey(info: string, env: NodeJS.ProcessEnv = process.env, salt: Uint8Array | string = ""): Buffer {
  const secret = env.SETTINGS_ENCRYPTION_KEY || env.JWT_SECRET
  if (!secret) throw new Error("Set SETTINGS_ENCRYPTION_KEY or JWT_SECRET before keys can be stored")
  return Buffer.from(hkdfSync("sha256", secret, salt, info, 32))
}

/** AES-256-GCM. The setting's name is authenticated too, so a value cannot be moved to another setting */
export function seal(name: string, secrets: Record<string, string>, env: NodeJS.ProcessEnv = process.env): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", deriveKey(INFO, env), iv).setAAD(Buffer.from(name))
  const data = Buffer.concat([cipher.update(JSON.stringify(secrets), "utf8"), cipher.final()])
  return [VERSION, iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".")
}

export function open(name: string, sealed: string, env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const [version, iv, tag, data] = sealed.split(".")
  try {
    if (version !== VERSION) throw new Error("Unknown version")
    const decipher = createDecipheriv("aes-256-gcm", deriveKey(INFO, env), Buffer.from(iv, "base64url"), { authTagLength: 16 })
      .setAAD(Buffer.from(name))
      .setAuthTag(Buffer.from(tag, "base64url"))
    const text = Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8")
    return JSON.parse(text) as Record<string, string>
  } catch {
    throw new SettingsLockedError()
  }
}

/** What the admin may see of a key: that there is one, and how it ends */
export function hint(secret: string): string {
  return secret.length >= 12 ? `••••${secret.slice(-4)}` : "••••"
}
