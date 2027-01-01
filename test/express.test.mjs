import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyBytes, importKey, Keyring } from '../dist/index.js';
import { decryptRequestBody, sendEncryptedJSON, SealCoveRequestError } from '../dist/express.js';

test('Express helpers encrypt responses and decrypt request bodies', async () => {
  const key = await importKey(generateKeyBytes());
  const ring = new Keyring({ activeKeyId: 'v1', resolveKey: () => key });
  const context = { associatedData: 'POST /profile' };
  let response;
  await sendEncryptedJSON({ json: value => { response = value; } }, ring, { name: 'Ada' }, context);
  const request = { body: response };
  await new Promise((resolve, reject) => decryptRequestBody(ring, context)(
    request, {}, error => error ? reject(error) : resolve()
  ));
  assert.deepEqual(request.body, { name: 'Ada' });
  await new Promise(resolve => decryptRequestBody(ring)(
    { body: {} }, {}, error => { assert.ok(error instanceof SealCoveRequestError); resolve(); }
  ));
});
