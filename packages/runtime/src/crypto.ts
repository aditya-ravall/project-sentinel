const PBKDF2_ITERATIONS = 310_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const output = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) output[i] = binary.charCodeAt(i);
  return output;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

/** Encrypt a portable backup; the derived key and passphrase are never persisted by this function. */
export async function encryptBackup(plaintext: string, passphrase: string): Promise<string> {
  if (passphrase.length < 12) throw new Error("Use a backup passphrase of at least 12 characters.");
  if (new TextEncoder().encode(plaintext).byteLength > MAX_BACKUP_BYTES) throw new Error("Backup content exceeds the 10 MiB safety limit.");
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveAesKey(passphrase, salt);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plaintext));
  return JSON.stringify({ format: "sentinel-encrypted-backup", version: 1, kdf: "PBKDF2-SHA256", iterations: PBKDF2_ITERATIONS, cipher: "AES-256-GCM", salt: toBase64(salt), iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)) }, null, 2);
}

export async function decryptBackup(bundleJson: string, passphrase: string): Promise<string> {
  if (typeof bundleJson !== "string" || new TextEncoder().encode(bundleJson).byteLength > MAX_BACKUP_BYTES + 64 * 1024) throw new Error("Encrypted backup exceeds the supported size limit.");
  const bundle = JSON.parse(bundleJson) as Record<string, unknown>;
  if (bundle.format !== "sentinel-encrypted-backup" || bundle.version !== 1 || bundle.kdf !== "PBKDF2-SHA256" || bundle.cipher !== "AES-256-GCM" || bundle.iterations !== PBKDF2_ITERATIONS || typeof bundle.salt !== "string" || typeof bundle.iv !== "string" || typeof bundle.ciphertext !== "string") {
    throw new Error("Unsupported or malformed Sentinel encrypted backup.");
  }
  const salt = fromBase64(bundle.salt);
  const iv = fromBase64(bundle.iv);
  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES) throw new Error("Invalid backup salt or IV length.");
  const key = await deriveAesKey(passphrase, salt);
  try {
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, fromBase64(bundle.ciphertext));
    return new TextDecoder().decode(plaintext);
  } catch {
    throw new Error("Backup decryption failed. The passphrase may be incorrect or the file may be corrupted.");
  }
}
