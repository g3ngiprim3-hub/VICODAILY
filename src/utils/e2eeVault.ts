import type { DatabaseSnapshot } from '../types';

export interface EncryptedVaultEnvelope {
  format: 'vico-e2ee-vault-v1';
  algorithm: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  createdAt: string;
  zeroKnowledge: true;
}

const PBKDF2_ITERATIONS = 250_000;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveVaultKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  if (!crypto?.subtle) {
    throw new Error('WEBCRYPTO_UNAVAILABLE');
  }
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const saltBuffer = new Uint8Array(salt).buffer;
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts a full IndexedDB snapshot entirely client-side (Zero-Knowledge).
 * The passphrase and derived AES-256-GCM key never touch any server.
 */
export async function encryptSnapshotZeroKnowledge(
  snapshot: DatabaseSnapshot,
  passphrase: string
): Promise<EncryptedVaultEnvelope> {
  const trimmed = passphrase.trim();
  if (trimmed.length < 8) {
    throw new Error('PASSPHRASE_TOO_SHORT');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveVaultKey(trimmed, salt, PBKDF2_ITERATIONS);
  const plaintext = new TextEncoder().encode(JSON.stringify(snapshot));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintext
  );
  return {
    format: 'vico-e2ee-vault-v1',
    algorithm: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    saltB64: toBase64(salt),
    ivB64: toBase64(iv),
    ciphertextB64: toBase64(new Uint8Array(ciphertext)),
    createdAt: new Date().toISOString(),
    zeroKnowledge: true,
  };
}

/**
 * Decrypts a `.vico-vault` Zero-Knowledge envelope strictly on-device.
 */
export async function decryptSnapshotZeroKnowledge(
  envelope: EncryptedVaultEnvelope,
  passphrase: string
): Promise<DatabaseSnapshot> {
  if (
    !envelope ||
    envelope.format !== 'vico-e2ee-vault-v1' ||
    !envelope.saltB64 ||
    !envelope.ivB64 ||
    !envelope.ciphertextB64
  ) {
    throw new Error('INVALID_VAULT_FORMAT');
  }
  const salt = fromBase64(envelope.saltB64);
  const iv = fromBase64(envelope.ivB64);
  const ciphertext = fromBase64(envelope.ciphertextB64);
  const iterations =
    typeof envelope.iterations === 'number' && envelope.iterations >= 100_000
      ? envelope.iterations
      : PBKDF2_ITERATIONS;

  const key = await deriveVaultKey(passphrase.trim(), salt, iterations);
  const ivBuffer = new Uint8Array(iv).buffer;
  const cipherBuffer = new Uint8Array(ciphertext).buffer;
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBuffer },
    key,
    cipherBuffer
  );
  const jsonStr = new TextDecoder().decode(decrypted);
  const parsed = JSON.parse(jsonStr) as DatabaseSnapshot;
  if (!parsed || !parsed.stores) {
    throw new Error('INVALID_SNAPSHOT');
  }
  return parsed;
}
