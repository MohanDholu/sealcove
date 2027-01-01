import { Keyring, SealCoveError, type EncryptionOptions } from './index.js';

/** Minimal structural types keep Express optional for other consumers. */
export interface EncryptedRequest {
  body: unknown;
}

export type RequestEncryptionOptions<R extends EncryptedRequest> =
  EncryptionOptions | ((request: R) => EncryptionOptions | Promise<EncryptionOptions>);

export class SealCoveRequestError extends SealCoveError {
  readonly status = 400;
  constructor(cause?: unknown) {
    super('Invalid encrypted request', { cause });
    this.name = 'SealCoveRequestError';
  }
}

/** Place after express.json() on routes that accept a keyring envelope. */
export function decryptRequestBody<R extends EncryptedRequest = EncryptedRequest>(
  ring: Keyring, options: RequestEncryptionOptions<R> = {}
) {
  return (req: R, _res: unknown, next: (error?: unknown) => void): void => {
    const body = req.body;
    if (!body || typeof body !== 'object' || !('sealed' in body) || typeof body.sealed !== 'string') {
      next(new SealCoveRequestError());
      return;
    }
    const sealed = body.sealed;
    void (async () => {
      let context: EncryptionOptions;
      try {
        context = typeof options === 'function' ? await options(req) : options;
      } catch (error) {
        next(error);
        return;
      }
      try {
        req.body = await ring.decryptJSON(sealed, context);
      } catch (cause) {
        next(new SealCoveRequestError(cause));
        return;
      }
      next();
    })();
  };
}

/** Send a JSON response containing a keyring envelope. */
export async function sendEncryptedJSON(
  res: { json: (body: unknown) => unknown }, ring: Keyring, value: unknown,
  options: EncryptionOptions = {}
): Promise<unknown> {
  return res.json({ sealed: await ring.encryptJSON(value, options) });
}
