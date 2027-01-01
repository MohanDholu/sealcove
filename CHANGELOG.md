# Changelog

## 1.3.1

- Add MohanDholu as the package author.
- Link the GitHub repository, project homepage and issue tracker in package metadata.

Install with `npm install sealcove@1.3.1` or `yarn add sealcove@1.3.1`.

## 1.3.0

- Allow Express request decryption options to be resolved per request.
- Support synchronous and asynchronous context resolvers.
- Forward context resolver errors to the Express error handler.

Install with `npm install sealcove@1.3.0` or `yarn add sealcove@1.3.0`.

## 1.2.0

- Add `encryptFileAtomic` and `decryptFileAtomic` for Node.js streaming files.
- Stage output privately and create the destination without overwriting it.
- Document filesystem requirements and temporary storage.

Install with `npm install sealcove@1.2.0` or `yarn add sealcove@1.2.0`.

## 1.1.0

- Add `Keyring.needsRotation` to authenticate an envelope and check its key ID.
- Add `Keyring.rotateIfNeeded` to skip re-encryption for current keys.
- Document safe use during database migrations.

Install with `npm install sealcove@1.1.0` or `yarn add sealcove@1.1.0`.

## 1.1.0

- Add `Keyring.needsRotation` to authenticate an envelope and check its key ID.
- Add `Keyring.rotateIfNeeded` to skip re-encryption for current keys.
- Document safe use during database migrations.

Install with `npm install sealcove@1.1.0` or `yarn add sealcove@1.1.0`.

## 1.0.0

- Stabilize the documented core, keyring, Node.js, Express and field APIs.
- Add security guidance and document the scope of the release review.
- Add AES-GCM interoperability and stream failure checks.

Install with `npm install sealcove@1.0.0` or `yarn add sealcove@1.0.0`.

## 0.6.0

- Add automated Node.js compatibility and encryption checks.
- Add npm and Yarn package installation checks.
- Add GitHub Actions workflows for checks and manual npm releases.
- Document how maintainers configure trusted publishing.

Install with `npm install sealcove@0.6.0` or `yarn add sealcove@0.6.0`.

## 0.5.0

- Add selective JSON field encryption and decryption through `sealcove/fields`.
- Bind each encrypted field to its path and optional record context.
- Reject missing, overlapping and unsafe paths.

Install with `npm install sealcove@0.5.0` or `yarn add sealcove@0.5.0`.

## 0.4.0

- Add the optional Express entry point with request decryption middleware.
- Add an explicit encrypted JSON response helper.
- Document body limits, error handling and authenticated context.

Install with `npm install sealcove@0.4.0` or `yarn add sealcove@0.4.0`.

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

Install with `npm install sealcove@0.2.0` or `yarn add sealcove@0.2.0`.

## 0.1.0

- Add AES-256-GCM encryption for strings, JSON, bytes, blobs and Node.js files.
- Include TypeScript declarations and ES module exports.

Install with `npm install sealcove@0.1.0` or `yarn add sealcove@0.1.0`.
