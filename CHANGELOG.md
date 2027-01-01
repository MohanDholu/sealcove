# Changelog

## 0.3.0

- Add Node.js stream encryption and decryption using the SC02 envelope.
- Authenticate the entire message before delivering decrypted plaintext.
- Document temporary storage requirements and stream size limits.

Install with `npm install sealcove@0.3.0` or `yarn add sealcove@0.3.0`.

## 0.2.0

- Add a keyring with an active key ID and application supplied key resolver.
- Add authenticated key IDs, JSON helpers and explicit rotation.
- Keep the original SC01 APIs available for existing encrypted data.
- Add key management examples to the README.

## 0.1.0

- Add AES-256-GCM encryption for strings, JSON, bytes, blobs and Node.js files.
- Include TypeScript declarations and ES module exports.
