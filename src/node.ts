import { readFile, writeFile } from 'node:fs/promises';
import { encryptBytes, decryptBytes, type EncryptionOptions } from './index.js';
export { encryptStream, decryptStream, type StreamDecryptionOptions } from './stream.js';

/** Encrypt a file in memory. The destination must not already exist. */
export async function encryptFile(input: string, output: string, key: CryptoKey, options: EncryptionOptions = {}): Promise<void> {
  const result = await encryptBytes(await readFile(input), key, options);
  await writeFile(output, result, { flag: 'wx', mode: 0o600 });
}

/** Decrypt a file in memory. The destination must not already exist. */
export async function decryptFile(input: string, output: string, key: CryptoKey, options: EncryptionOptions = {}): Promise<void> {
  const result = await decryptBytes(await readFile(input), key, options);
  await writeFile(output, result, { flag: 'wx', mode: 0o600 });
}
