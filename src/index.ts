/** SealCove uses AES-256-GCM with a fresh 96-bit IV for each encryption. */
const MAGIC = new Uint8Array([0x53, 0x43, 0x30, 0x31]); // SC01
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const PREFIX = 'sc1.';
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

export interface EncryptionOptions {
  /** Optional authenticated context. Supply the same value when decrypting. */
  associatedData?: string;
}

export class SealCoveError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'SealCoveError';
  }
}

/** Generate 32 random bytes. Store these securely if the key must persist. */
export function generateKeyBytes(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}

/** Import a 32-byte key as a non-exportable Web Crypto key. */
export async function importKey(bytes: Uint8Array): Promise<CryptoKey> {
  if (bytes.byteLength !== 32) throw new SealCoveError('Key must be exactly 32 bytes');
  return crypto.subtle.importKey('raw', new Uint8Array(bytes), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function checkKey(key: CryptoKey): void {
  if (key.type !== 'secret' || key.algorithm.name !== 'AES-GCM' ||
      (key.algorithm as AesKeyAlgorithm).length !== 256) {
    throw new SealCoveError('Expected an AES-256-GCM secret key');
  }
}

function aad(options: EncryptionOptions): Uint8Array<ArrayBuffer> {
  const context = encoder.encode(options.associatedData ?? '');
  const result = new Uint8Array(MAGIC.length + context.length);
  result.set(MAGIC);
  result.set(context, MAGIC.length);
  return result;
}

/** Encrypt bytes into a versioned binary envelope. */
export async function encryptBytes(data: Uint8Array, key: CryptoKey, options: EncryptionOptions = {}): Promise<Uint8Array<ArrayBuffer>> {
  checkKey(key);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad(options), tagLength: 128 }, key, new Uint8Array(data)
  );
  const result = new Uint8Array(MAGIC.length + IV_LENGTH + ciphertext.byteLength);
  result.set(MAGIC);
  result.set(iv, MAGIC.length);
  result.set(new Uint8Array(ciphertext), MAGIC.length + IV_LENGTH);
  return result;
}

/** Decrypt a binary envelope. Authentication failures reject the promise. */
export async function decryptBytes(data: Uint8Array, key: CryptoKey, options: EncryptionOptions = {}): Promise<Uint8Array<ArrayBuffer>> {
  checkKey(key);
  const input = new Uint8Array(data);
  if (input.length < MAGIC.length + IV_LENGTH + TAG_LENGTH || !MAGIC.every((v, i) => input[i] === v)) {
    throw new SealCoveError('Invalid or unsupported encrypted envelope');
  }
  const iv = input.slice(MAGIC.length, MAGIC.length + IV_LENGTH);
  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: aad(options), tagLength: 128 }, key,
      input.slice(MAGIC.length + IV_LENGTH)
    );
    return new Uint8Array(plaintext);
  } catch (cause) {
    throw new SealCoveError('Decryption failed', { cause });
  }
}

function encode64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decode64(value: string): Uint8Array {
  if (!value.startsWith(PREFIX)) throw new SealCoveError('Invalid encrypted string');
  const encoded = value.slice(PREFIX.length);
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) throw new SealCoveError('Invalid encrypted string');
  try {
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    if (encode64(bytes) !== encoded) throw new Error('Noncanonical encoding');
    return bytes;
  } catch (cause) {
    throw new SealCoveError('Invalid encrypted string', { cause });
  }
}

export async function encryptString(value: string, key: CryptoKey, options: EncryptionOptions = {}): Promise<string> {
  return PREFIX + encode64(await encryptBytes(encoder.encode(value), key, options));
}

export async function decryptString(value: string, key: CryptoKey, options: EncryptionOptions = {}): Promise<string> {
  return decoder.decode(await decryptBytes(decode64(value), key, options));
}

/** JSON serialization follows JSON.stringify semantics. */
export async function encryptJSON(value: unknown, key: CryptoKey, options: EncryptionOptions = {}): Promise<string> {
  const json = JSON.stringify(value);
  if (json === undefined) throw new SealCoveError('Value is not JSON serializable');
  return encryptString(json, key, options);
}

/** The caller is responsible for validating the returned JSON shape. */
export async function decryptJSON<T = unknown>(value: string, key: CryptoKey, options: EncryptionOptions = {}): Promise<T> {
  return JSON.parse(await decryptString(value, key, options)) as T;
}

/** Encrypt a browser File or Blob in memory. File metadata is not included. */
export async function encryptBlob(value: Blob, key: CryptoKey, options: EncryptionOptions = {}): Promise<Blob> {
  const bytes = await encryptBytes(new Uint8Array(await value.arrayBuffer()), key, options);
  return new Blob([bytes], { type: 'application/octet-stream' });
}

export async function decryptBlob(value: Blob, key: CryptoKey, options: EncryptionOptions = {}): Promise<Blob> {
  const bytes = await decryptBytes(new Uint8Array(await value.arrayBuffer()), key, options);
  return new Blob([bytes]);
}

export interface KeyringOptions {
  activeKeyId: string;
  /** Resolve a key from your own secret store. Never return key bytes from a public API. */
  resolveKey: (id: string) => CryptoKey | Promise<CryptoKey>;
}

function validateKeyId(id: string): void {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new SealCoveError('Invalid key ID');
}

function keyContext(id: string, options: EncryptionOptions): EncryptionOptions {
  return { associatedData: JSON.stringify(['sealcove:keyring:1', id, options.associatedData ?? null]) };
}

/** Encrypt with the active key and decrypt using the authenticated key ID. */
export class Keyring {
  private readonly activeKeyId: string;
  private readonly resolveKey: KeyringOptions['resolveKey'];

  constructor(options: KeyringOptions) {
    validateKeyId(options.activeKeyId);
    this.activeKeyId = options.activeKeyId;
    this.resolveKey = options.resolveKey;
  }

  async encryptString(value: string, options: EncryptionOptions = {}): Promise<string> {
    const key = await this.resolveKey(this.activeKeyId);
    const sealed = await encryptString(value, key, keyContext(this.activeKeyId, options));
    return `sc2.${this.activeKeyId}.${sealed}`;
  }

  async decryptString(value: string, options: EncryptionOptions = {}): Promise<string> {
    const match = /^sc2[.]([A-Za-z0-9_-]{1,64})[.](sc1[.].+)$/.exec(value);
    if (!match) throw new SealCoveError('Invalid keyring envelope');
    const [, id, sealed] = match;
    return decryptString(sealed, await this.resolveKey(id), keyContext(id, options));
  }

  async encryptJSON(value: unknown, options: EncryptionOptions = {}): Promise<string> {
    const json = JSON.stringify(value);
    if (json === undefined) throw new SealCoveError('Value is not JSON serializable');
    return this.encryptString(json, options);
  }

  async decryptJSON<T = unknown>(value: string, options: EncryptionOptions = {}): Promise<T> {
    return JSON.parse(await this.decryptString(value, options)) as T;
  }

  /** Decrypt using the envelope's key and encrypt using this keyring's active key. */
  async rotate(value: string, options: EncryptionOptions = {}): Promise<string> {
    return this.encryptString(await this.decryptString(value, options), options);
  }

  /** Authenticate the envelope before checking whether it uses the active key. */
  async needsRotation(value: string, options: EncryptionOptions = {}): Promise<boolean> {
    await this.decryptString(value, options);
    return value.split('.')[1] !== this.activeKeyId;
  }

  /** Keep an authenticated current envelope or re-encrypt it with the active key. */
  async rotateIfNeeded(value: string, options: EncryptionOptions = {}): Promise<{ value: string; rotated: boolean }> {
    const plaintext = await this.decryptString(value, options);
    if (value.split('.')[1] === this.activeKeyId) return { value, rotated: false };
    return { value: await this.encryptString(plaintext, options), rotated: true };
  }
}
