import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyBytes, importKey, Keyring } from '../dist/index.js';
import { encryptFields, decryptFields } from '../dist/fields.js';

test('fields retain their path and record context', async () => {
  const key = await importKey(generateKeyBytes());
  const ring = new Keyring({ activeKeyId: 'v1', resolveKey: () => key });
  const value = { email: 'a@example.com', contacts: [{ phone: '123' }] };
  const paths = [['email'], ['contacts', 0, 'phone']];
  const options = { associatedData: 'user:1' };
  const sealed = await encryptFields(value, paths, ring, options);
  assert.equal(value.email, 'a@example.com');
  assert.deepEqual(await decryptFields(sealed, paths, ring, options), value);
  await assert.rejects(decryptFields(sealed, paths, ring, { associatedData: 'user:2' }));
  await assert.rejects(encryptFields(value, [['contacts'], ['contacts', 0]], ring));
  await assert.rejects(encryptFields(value, [['__proto__']], ring));
});
