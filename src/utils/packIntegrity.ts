export interface PackIntegrityMeta {
  packId: string;
  sha256: string;
  bytes: number;
  verifiedAt: number;
  version: string;
}

export interface OfflinePackBundle {
  packId: string;
  version: string;
  payload: unknown;
}

/**
 * Computes a real SHA-256 hex digest using Web Crypto API (with deterministic
 * FNV-1a hex fallback only when crypto.subtle is unavailable).
 */
export async function computeBytesDigestHex(bytes: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const hashBuf = await crypto.subtle.digest('SHA-256', copy.buffer);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0x811c9dc5;
  let h2 = 0xcbf29ce4;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= bytes[i] ^ (i & 0xff);
    h2 = Math.imul(h2, 0x01000193) >>> 0;
  }
  return `fnv_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}_${bytes.length}`;
}

/**
 * Verifies a downloaded pack blob against its expected SHA-256 digest, exact byte length,
 * and JSON schema integrity. Throws if any byte is corrupted or truncated.
 */
export async function verifyPackIntegrity(
  bytes: Uint8Array,
  expectedSha256: string,
  expectedByteLength: number,
  expectedPackId: string
): Promise<OfflinePackBundle> {
  if (bytes.byteLength === 0 || bytes.byteLength !== expectedByteLength) {
    throw new Error(`PACK_CORRUPT_SIZE:${expectedPackId}`);
  }
  const actualSha = await computeBytesDigestHex(bytes);
  if (actualSha !== expectedSha256) {
    throw new Error(`PACK_CORRUPT_HASH:${expectedPackId}`);
  }
  const text = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(text) as OfflinePackBundle;
  if (!parsed || typeof parsed !== 'object' || !parsed.packId || !parsed.version || !('payload' in parsed)) {
    throw new Error(`PACK_CORRUPT_SCHEMA:${expectedPackId}`);
  }
  return parsed;
}
