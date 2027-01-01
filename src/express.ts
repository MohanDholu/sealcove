import { Keyring, SealCoveError, type EncryptionOptions } from './index.js';

/** Minimal structural types keep Express optional for other consumers. */
export interface EncryptedRequest {
  body: unknown;
}

export class SealCoveRequestError extends SealCoveError {
  readonly status = 400;
  constructor(cause?: unknown) {
    super('Invalid encrypted request', { cause });
    this.name = 'SealCoveRequestError';
  }
}

/** Place after express.json() on routes that accept a keyring envelope. */
export function decryptRequestBody(ring: Keyring, options: EncryptionOptions = {}) {
  return (req: EncryptedRequest, _res: unknown, next: (error?: unknown) => void): void => {
    const body = req.body;
    if (!body || typeof body !== 'object' || !('sealed' in body) || typeof body.sealed !== 'string') {
      next(new SealCoveRequestError());
      return;
    }
    ring.decryptJSON(body.sealed, options).then(
      value => { req.body = value; next(); },
      cause => next(new SealCoveRequestError(cause))
    );
  };
}

/** Send a JSON response containing a keyring envelope. */
export async function sendEncryptedJSON(
  res: { json: (body: unknown) => unknown }, ring: Keyring, value: unknown,
  options: EncryptionOptions = {}
): Promise<unknown> {
  return res.json({ sealed: await ring.encryptJSON(value, options) });
}
