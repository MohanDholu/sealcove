import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateKeyBytes, importKey, encryptString, decryptString,
  encryptBytes, decryptBytes, Keyring
} from '../dist/index.js';

test('strings and bytes authenticate ciphertext and context', async () => {
  const key = await importKey(generateKeyBytes());
  const context = { associatedData: 'record:1' };
  const sealed = await encryptString('hello 🌍', key, context);
  assert.equal(await decryptString(sealed, key, context), 'hello 🌍');
  await assert.rejects(decryptString(sealed, key, { associatedData: 'record:2' }));
  const bytes = await encryptBytes(new Uint8Array([1, 2, 3]), key);
  bytes[bytes.length - 1] ^= 1;
  await assert.rejects(decryptBytes(bytes, key));
});

test('keyring rotates and authenticates key IDs', async () => {
  const keys = new Map([
    ['old', await importKey(generateKeyBytes())],
    ['new', await importKey(generateKeyBytes())]
  ]);
  const resolveKey = id => {
    const key = keys.get(id);
    if (!key) throw new Error('Unknown key');
    return key;
  };
  const old = new Keyring({ activeKeyId: 'old', resolveKey });
  const next = new Keyring({ activeKeyId: 'new', resolveKey });
  const sealed = await old.encryptJSON({ n: 1 });
  const rotated = await next.rotate(sealed);
  assert.match(rotated, /^sc2[.]new[.]/);
  assert.deepEqual(await next.decryptJSON(rotated), { n: 1 });
  await assert.rejects(next.decryptString(rotated.replace('sc2.new.', 'sc2.old.')));
});
