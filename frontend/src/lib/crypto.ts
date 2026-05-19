import CryptoJS from "crypto-js";

/**
 * AES-256 + PBKDF2 envelope.
 *
 * Wire format (string written to disk):
 *   "SBENCv1\n" + base64(salt|iv|ciphertext)
 *
 * - salt: 16 random bytes (PBKDF2)
 * - iv:    16 random bytes (CBC)
 * - ciphertext: AES-256-CBC(WordArray <- base64 of original ZIP bytes)
 * - key:   PBKDF2-SHA256 with 100_000 iterations
 *
 * Input/output are STRINGS so we can keep the existing storage paths
 * (write-as-text on web, write-as-text on native).
 */

const HEADER = "SBENCv1\n";
const ITER = 100_000;
const SALT_SIZE = 16; // bytes (=> 4 words)
const IV_SIZE = 16; // bytes (=> 4 words)
const KEY_SIZE = 32; // bytes for AES-256 (=> 8 words)

function deriveKey(password: string, salt: CryptoJS.lib.WordArray): CryptoJS.lib.WordArray {
  return CryptoJS.PBKDF2(password, salt, {
    keySize: KEY_SIZE / 4,
    iterations: ITER,
    hasher: CryptoJS.algo.SHA256,
  });
}

export function encryptString(plaintext: string, password: string): string {
  const salt = CryptoJS.lib.WordArray.random(SALT_SIZE);
  const iv = CryptoJS.lib.WordArray.random(IV_SIZE);
  const key = deriveKey(password, salt);
  const encrypted = CryptoJS.AES.encrypt(plaintext, key, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });
  const combined = salt.concat(iv).concat(encrypted.ciphertext);
  return HEADER + CryptoJS.enc.Base64.stringify(combined);
}

export function isEncryptedString(text: string): boolean {
  return typeof text === "string" && text.startsWith(HEADER);
}

export function decryptString(payload: string, password: string): string {
  if (!payload.startsWith(HEADER)) throw new Error("Not a SuperBackup encrypted file");
  const body = payload.slice(HEADER.length);
  const combined = CryptoJS.enc.Base64.parse(body);
  // Slice the WordArray into salt | iv | ciphertext
  const words = combined.words;
  const sigBytes = combined.sigBytes;
  const saltWords = words.slice(0, SALT_SIZE / 4);
  const ivWords = words.slice(SALT_SIZE / 4, (SALT_SIZE + IV_SIZE) / 4);
  const ctWords = words.slice((SALT_SIZE + IV_SIZE) / 4);
  const salt = CryptoJS.lib.WordArray.create(saltWords, SALT_SIZE);
  const iv = CryptoJS.lib.WordArray.create(ivWords, IV_SIZE);
  const ct = CryptoJS.lib.WordArray.create(ctWords, sigBytes - SALT_SIZE - IV_SIZE);
  const key = deriveKey(password, salt);
  const decrypted = CryptoJS.AES.decrypt(
    { ciphertext: ct } as CryptoJS.lib.CipherParams,
    key,
    {
      iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    },
  );
  try {
    return decrypted.toString(CryptoJS.enc.Utf8);
  } catch {
    throw new Error("Incorrect password or corrupted file");
  }
}
