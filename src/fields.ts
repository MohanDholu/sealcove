import { Keyring, SealCoveError, type EncryptionOptions } from './index.js';

/** Object keys are strings and array positions are numbers. */
export type FieldPath = readonly (string | number)[];

function copyJSON(value: unknown): unknown {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) throw new SealCoveError('Value is not JSON serializable');
  return JSON.parse(serialized) as unknown;
}

function validatePaths(paths: readonly FieldPath[]): void {
  for (let i = 0; i < paths.length; i++) {
    const path = paths[i];
    if (!path.length || path.some(part =>
      typeof part === 'number'
        ? !Number.isSafeInteger(part) || part < 0
        : typeof part !== 'string' || ['__proto__', 'prototype', 'constructor'].includes(part)
    )) throw new SealCoveError('Invalid field path');
    for (let j = 0; j < i; j++) {
      const other = paths[j];
      if (path.slice(0, Math.min(path.length, other.length)).every((part, k) => part === other[k])) {
        throw new SealCoveError('Field paths must not overlap');
      }
    }
  }
}

function locate(root: unknown, path: FieldPath): { parent: object; key: string | number } {
  let current = root;
  for (let i = 0; i < path.length; i++) {
    const key = path[i];
    if (current === null || typeof current !== 'object' ||
        (Array.isArray(current) ? typeof key !== 'number' : typeof key !== 'string') ||
        !Object.hasOwn(current, key)) {
      throw new SealCoveError('Field path does not exist');
    }
    if (i === path.length - 1) return { parent: current, key };
    current = Reflect.get(current, key);
  }
  throw new SealCoveError('Invalid field path');
}

function fieldContext(path: FieldPath, options: EncryptionOptions): EncryptionOptions {
  return { associatedData: JSON.stringify(['sealcove:field:1', path, options.associatedData ?? null]) };
}

/** Return a JSON copy with the selected fields replaced by encrypted envelopes. */
export async function encryptFields(
  value: unknown, paths: readonly FieldPath[], ring: Keyring, options: EncryptionOptions = {}
): Promise<unknown> {
  validatePaths(paths);
  const result = copyJSON(value);
  for (const path of paths) {
    const { parent, key } = locate(result, path);
    const sealed = await ring.encryptJSON(Reflect.get(parent, key), fieldContext(path, options));
    Reflect.set(parent, key, { $sealcove: sealed });
  }
  return result;
}

/** Decrypt selected fields. Validate the returned JSON shape in your application. */
export async function decryptFields<T = unknown>(
  value: unknown, paths: readonly FieldPath[], ring: Keyring, options: EncryptionOptions = {}
): Promise<T> {
  validatePaths(paths);
  const result = copyJSON(value);
  for (const path of paths) {
    const { parent, key } = locate(result, path);
    const envelope: unknown = Reflect.get(parent, key);
    if (!envelope || typeof envelope !== 'object' || !('$sealcove' in envelope) ||
        typeof envelope.$sealcove !== 'string' || Object.keys(envelope).length !== 1) {
      throw new SealCoveError('Invalid encrypted field');
    }
    Reflect.set(parent, key, await ring.decryptJSON(envelope.$sealcove, fieldContext(path, options)));
  }
  return result as T;
}
