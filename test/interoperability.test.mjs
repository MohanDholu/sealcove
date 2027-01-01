import test from 'node:test';
import assert from 'node:assert/strict';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Readable, Writable } from 'node:stream';
import { generateKeyBytes, importKey, encryptBytes, decryptBytes } from '../dist/index.js';
import { encryptStream, decryptStream } from '../dist/node.js';

test('SC01 interoperates with Node AES-GCM', async () => {
  const bytes = generateKeyBytes();
  const key = await importKey(bytes);
  const header = Buffer.from('SC01');
  const iv = randomBytes(12);
  const aad = Buffer.concat([header, Buffer.from('record:1')]);
  const cipher = createCipheriv('aes-256-gcm', bytes, iv);
  cipher.setAAD(aad);
  const payload = Buffer.concat([cipher.update('example'), cipher.final()]);
  const envelope = Buffer.concat([header, iv, payload, cipher.getAuthTag()]);
  assert.equal(Buffer.from(await decryptBytes(envelope, key, { associatedData: 'record:1' })).toString(), 'example');

  const sealed = Buffer.from(await encryptBytes(Buffer.from('example'), key, { associatedData: 'record:1' }));
  const decipher = createDecipheriv('aes-256-gcm', bytes, sealed.subarray(4, 16));
  decipher.setAAD(aad);
  decipher.setAuthTag(sealed.subarray(-16));
  assert.equal(Buffer.concat([decipher.update(sealed.subarray(16, -16)), decipher.final()]).toString(), 'example');
});

function collect() {
  const chunks = [];
  const output = new Writable({ write(chunk, _, done) { chunks.push(Buffer.from(chunk)); done(); } });
  return { output, bytes: () => Buffer.concat(chunks) };
}

test('stream rejects truncation and incorrect context without releasing plaintext', async () => {
  const key = generateKeyBytes();
  const sealed = collect();
  await encryptStream(Readable.from([Buffer.alloc(0)]), sealed.output, key, { associatedData: 'a' });
  for (const [data, context] of [[sealed.bytes().subarray(0, -1), 'a'], [sealed.bytes(), 'b']]) {
    const output = collect();
    await assert.rejects(decryptStream(Readable.from([data]), output.output, key, { associatedData: context }));
    assert.equal(output.bytes().length, 0);
  }
});
