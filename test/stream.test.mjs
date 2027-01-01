import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable, Writable } from 'node:stream';
import { generateKeyBytes } from '../dist/index.js';
import { encryptStream, decryptStream } from '../dist/node.js';

function collect() {
  const chunks = [];
  const output = new Writable({
    write(chunk, _encoding, callback) { chunks.push(Buffer.from(chunk)); callback(); }
  });
  return { output, bytes: () => Buffer.concat(chunks) };
}

test('streams round trip across fragmented headers and tags', async () => {
  const key = generateKeyBytes();
  const encrypted = collect();
  await encryptStream(Readable.from([Buffer.from('stream data')]), encrypted.output, key);
  const decrypted = collect();
  const fragments = Array.from(encrypted.bytes(), byte => Buffer.from([byte]));
  await decryptStream(Readable.from(fragments), decrypted.output, key);
  assert.equal(decrypted.bytes().toString(), 'stream data');
});

test('invalid stream delivers no plaintext', async () => {
  const key = generateKeyBytes();
  const encrypted = collect();
  await encryptStream(Readable.from([Buffer.from('secret')]), encrypted.output, key);
  const damaged = encrypted.bytes();
  damaged[damaged.length - 1] ^= 1;
  const decrypted = collect();
  await assert.rejects(decryptStream(Readable.from([damaged]), decrypted.output, key));
  assert.equal(decrypted.bytes().length, 0);
});
