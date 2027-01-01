import { createCipheriv, createDecipheriv, createSecretKey, randomBytes } from 'node:crypto';
import type { DecipherGCM, KeyObject } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { SealCoveError, type EncryptionOptions } from './index.js';

const MAGIC = Buffer.from('SC02');
const HEADER_SIZE = 16;
const TAG_SIZE = 16;
// GCM limits the plaintext length per invocation to 2^39 - 256 bits.
const MAX_BYTES = 2 ** 36 - 32;

export interface StreamDecryptionOptions extends EncryptionOptions {
  /** Parent directory for the private temporary plaintext file. */
  tempDirectory?: string;
}

function streamKey(key: Uint8Array): KeyObject {
  if (key.byteLength !== 32) throw new SealCoveError('Stream key must be exactly 32 bytes');
  return createSecretKey(key);
}

function streamAAD(options: EncryptionOptions): Buffer {
  return Buffer.concat([MAGIC, Buffer.from(options.associatedData ?? '', 'utf8')]);
}

/** Encrypt a Node.js readable stream. The destination is ended on success. */
export async function encryptStream(
  input: Readable, output: Writable, key: Uint8Array, options: EncryptionOptions = {}
): Promise<void> {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', streamKey(key), iv);
  cipher.setAAD(streamAAD(options));
  async function* encryptChunks(): AsyncGenerator<Buffer> {
    yield Buffer.concat([MAGIC, iv]);
    let size = 0;
    for await (const chunk of input) {
      const data = Buffer.from(chunk);
      size += data.length;
      if (size > MAX_BYTES) throw new SealCoveError('Stream exceeds the GCM message limit');
      yield cipher.update(data);
    }
    yield cipher.final();
    yield cipher.getAuthTag();
  }
  await pipeline(Readable.from(encryptChunks()), output);
}

/**
 * Decrypt into a private temporary file and authenticate it before writing any
 * plaintext to the destination. Temporary storage must have enough free space.
 */
export async function decryptStream(
  input: Readable, output: Writable, key: Uint8Array, options: StreamDecryptionOptions = {}
): Promise<void> {
  const secret = streamKey(key);
  const directory = await mkdtemp(join(options.tempDirectory ?? tmpdir(), 'sealcove-'));
  const temporary = join(directory, 'plaintext');
  async function* decryptChunks(): AsyncGenerator<Buffer> {
    let header = Buffer.alloc(0);
    let tail = Buffer.alloc(0);
    let decipher: DecipherGCM | undefined;
    let size = 0;
    for await (const chunk of input) {
      let data = Buffer.from(chunk);
      if (!decipher) {
        const needed = HEADER_SIZE - header.length;
        header = Buffer.concat([header, data.subarray(0, needed)]);
        data = data.subarray(needed);
        if (header.length < HEADER_SIZE) continue;
        if (!header.subarray(0, MAGIC.length).equals(MAGIC)) {
          throw new SealCoveError('Invalid stream envelope');
        }
        decipher = createDecipheriv('aes-256-gcm', secret, header.subarray(4));
        decipher.setAAD(streamAAD(options));
      }
      const combined = Buffer.concat([tail, data]);
      const length = Math.max(0, combined.length - TAG_SIZE);
      size += length;
      if (size > MAX_BYTES) throw new SealCoveError('Stream exceeds the GCM message limit');
      if (length) yield decipher.update(combined.subarray(0, length));
      tail = combined.subarray(length);
    }
    if (!decipher || tail.length !== TAG_SIZE) throw new SealCoveError('Invalid stream envelope');
    try {
      decipher.setAuthTag(tail);
      yield decipher.final();
    } catch (cause) {
      throw new SealCoveError('Stream decryption failed', { cause });
    }
  }
  try {
    await pipeline(Readable.from(decryptChunks()), createWriteStream(temporary, { flags: 'wx', mode: 0o600 }));
    await pipeline(createReadStream(temporary), output);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
