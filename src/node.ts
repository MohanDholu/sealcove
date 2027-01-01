import { createReadStream, createWriteStream } from 'node:fs';
import { link, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { finished } from 'node:stream/promises';
import { encryptBytes, decryptBytes, type EncryptionOptions } from './index.js';
import { encryptStream, decryptStream, type StreamDecryptionOptions } from './stream.js';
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

async function* readChunks(path: string): AsyncGenerator<Buffer> {
  yield* createReadStream(path);
}

async function atomicFile(
  input: string, output: string,
  transform: (source: Readable, destination: ReturnType<typeof createWriteStream>) => Promise<void>
): Promise<void> {
  const directory = await mkdtemp(join(dirname(output), '.sealcove-'));
  const temporary = join(directory, 'payload');
  const source = Readable.from(readChunks(input));
  const destination = createWriteStream(temporary, { flags: 'wx', mode: 0o600 });
  const completion = finished(destination).catch(() => {});
  try {
    await transform(source, destination);
    // A hard link makes the complete file visible without replacing an existing destination.
    await link(temporary, output);
  } finally {
    source.destroy();
    destination.destroy();
    await completion;
    await rm(directory, { recursive: true, force: true });
  }
}

/** Stream to a private staging file and create the destination without overwriting it. */
export async function encryptFileAtomic(
  input: string, output: string, key: Uint8Array, options: EncryptionOptions = {}
): Promise<void> {
  await atomicFile(input, output, (source, destination) => encryptStream(source, destination, key, options));
}

/** Authenticate and stage plaintext before creating the destination. */
export async function decryptFileAtomic(
  input: string, output: string, key: Uint8Array, options: StreamDecryptionOptions = {}
): Promise<void> {
  await atomicFile(input, output, (source, destination) => decryptStream(source, destination, key, options));
}
