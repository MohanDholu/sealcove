# SealCove

Maintained by [MohanDholu](https://github.com/MohanDholu).

SealCove is a TypeScript library for encrypting and decrypting strings, JSON, bytes and files using Web Crypto AES-256-GCM.

## Getting started

Install the package with either npm or Yarn.

```sh
npm install sealcove
# or
yarn add sealcove
```

For a source checkout, install dependencies and build locally.

```sh
npm ci
npm run build
```

Yarn can also install dependencies and build the source package.

```sh
yarn install
yarn build
```

The package uses ES modules. Node.js 22 or newer is supported. Browser use requires Web Crypto in a secure context and a bundler that resolves package imports. The `sealcove/node` entry point is for Node.js only.

## JavaScript quick start

```js
import { generateKeyBytes, importKey, encryptString, decryptString } from "sealcove";

const key = await importKey(generateKeyBytes());
const sealed = await encryptString("Hello", key);
console.log(await decryptString(sealed, key));
```

This example creates a temporary key. Store key bytes securely when data needs
to be decrypted in a later session. TypeScript consumers can use the same imports.

## Publishing

### Maintainer checks

Run `npm ci`, `npm run build` and `npm test` before a release. With Yarn
and Corepack available, run `bash scripts/check-install.sh` from the source directory to
check installation from the packed archive with both package managers.

The GitHub Actions release workflow uses npm trusted publishing. Configure
the npm package's trusted publisher for this repository and
`.github/workflows/release.yml`, and configure the `npm-release` environment
in GitHub before running it. The workflow publishes the version in
`package.json` and requires a repository hosted on GitHub.

From the package directory, sign in with an npm account authorized to publish
the package. Run the release checks described in the roadmap before publishing.

```sh
npm login
npm publish --access public
```

Modern Yarn can publish to the same npm registry using `yarn npm publish --access public`.
Publish each version only once. npm may require two-factor authentication.

## Keys

```ts
import { generateKeyBytes, importKey } from "sealcove";

const keyBytes = generateKeyBytes();
const key = await importKey(keyBytes);
```

Store the 32 key bytes in a secrets manager or another protected key store if you need to decrypt data later. Retrieve and import the same bytes for decryption. The imported key is nonexportable. Keep keys separate from ciphertext and never commit them to source control. The example creates a new key for the current session.

## Strings and JSON

```ts
import { encryptString, decryptString, encryptJSON, decryptJSON } from "sealcove";

const sealed = await encryptString("Hello", key);
const text = await decryptString(sealed, key);

const encrypted = await encryptJSON({ email: "a@example.com" }, key, {
  associatedData: "users:123"
});
const user = await decryptJSON<{ email: string }>(encrypted, key, {
  associatedData: "users:123"
});
```

The same associated data must be supplied when decrypting. It is authenticated and must be available separately. JSON follows `JSON.stringify` semantics. Validate decrypted JSON at your application boundary when its shape matters.

## Bytes and Node.js buffers

```ts
import { encryptBytes, decryptBytes } from "sealcove";

const sealed = await encryptBytes(Buffer.from("hello"), key);
const original = await decryptBytes(sealed, key);
const buffer = Buffer.from(original);
```

Both functions accept Uint8Array, including Node.js Buffer, and return Uint8Array. Store the complete encrypted envelope.

## Files

```ts
import { encryptFile, decryptFile } from "sealcove/node";

await encryptFile("report.pdf", "report.sc", key);
await decryptFile("report.sc", "restored.pdf", key);
```

The destination must not exist. Node.js creates output files with mode 0600 where supported. These functions read the entire file into memory. Browser users can use `encryptBlob` and `decryptBlob` with a File or Blob from the main entry point. File names and MIME types are not included in the encrypted data.

```ts
import { encryptBlob, decryptBlob } from "sealcove";

const sealedFile = await encryptBlob(file, key);
const restoredBlob = await decryptBlob(sealedFile, key);
```

## Key rotation

```ts
import { Keyring } from "sealcove";

// keys is a Map<string, CryptoKey> populated from your protected key store.
const ring = new Keyring({
  activeKeyId: "2027-01",
  resolveKey: (id) => {
    const key = keys.get(id);
    if (!key) throw new Error("Unknown key ID");
    return key;
  }
});

const sealed = await ring.encryptJSON({ email: "a@example.com" }, {
  associatedData: "users:123"
});
const user = await ring.decryptJSON<{ email: string }>(sealed, {
  associatedData: "users:123"
});
```

To rotate, create a keyring with the new active ID while retaining old keys in
the resolver. Call `ring.rotate(sealed, options)` and save the returned value
in your database. Retire old keys only after all dependent data and backups
have been migrated or expired. Keyring envelopes use the `sc2` prefix.
For existing `sc1` data, decrypt with the original key and encrypt with the
keyring explicitly.

For a migration, use `await ring.rotateIfNeeded(sealed, options)`. It returns
`{ value, rotated }`. Save `value` when `rotated` is true. The helper
authenticates the envelope even when the key is current. Use
`await ring.needsRotation(sealed, options)` when you only need the check.
Both operations require access to the key and the original associated data.

## Streaming files in Node.js

```ts
import { createReadStream, createWriteStream } from "node:fs";
import { encryptStream, decryptStream } from "sealcove/node";
import { generateKeyBytes } from "sealcove";

// Load this 32 byte key from your protected key store on subsequent runs.
const streamKey = generateKeyBytes();

await encryptStream(
  createReadStream("report.pdf"),
  createWriteStream("report.sc", { flags: "wx", mode: 0o600 }),
  streamKey,
  { associatedData: "report:123" }
);
await decryptStream(
  createReadStream("report.sc"),
  createWriteStream("restored.pdf", { flags: "wx", mode: 0o600 }),
  streamKey,
  { associatedData: "report:123" }
);
```

Streams use the SC02 format and support messages up to 2^36 minus 32 bytes.
The stream API accepts 32 raw key bytes. Store them securely and reuse the same
key for decryption. Use a separate key for streaming where practical.
Decryption writes plaintext to a private temporary directory and authenticates
it before sending it to the destination. Set `tempDirectory` in decryption
options to choose the parent directory. Ensure it has sufficient space and
appropriate disk protection. Temporary files are removed after completion,
including on errors. A process crash can leave temporary files behind.
The caller is responsible for removing partial destination files on failure.

For file paths, use the atomic helpers to keep incomplete output private.

```ts
import { encryptFileAtomic, decryptFileAtomic } from "sealcove/node";

await encryptFileAtomic("report.pdf", "report.sc", streamKey);
await decryptFileAtomic("report.sc", "restored.pdf", streamKey);
```

The helpers stage output in a private directory beside the destination and
create the final path with a hard link. The destination must not exist and
the filesystem must support hard links. This provides atomic visibility,
without a guarantee of durability after power loss. Decryption also needs
temporary plaintext storage as described above. A process crash may leave
staging files behind.

## Express

The Express adapter has no runtime dependency on Express. Configure a JSON
body size limit and apply the middleware only to routes that expect encryption.

```ts
import express from "express";
import { decryptRequestBody, sendEncryptedJSON } from "sealcove/express";

const app = express();
const context = { associatedData: "POST /profile" };
app.post("/profile",
  express.json({ limit: "64kb" }),
  decryptRequestBody(ring, context),
  async (req, res, next) => {
    try {
      // Validate req.body and authorize the operation before using it.
      await sendEncryptedJSON(res, ring, { received: true }, context);
    } catch (error) {
      next(error);
    }
  }
);
```

Clients send `{ "sealed": "<sc2 envelope>" }` using the same associated data.
Handle `SealCoveRequestError` in your Express error handler with a generic
400 response. The adapter wraps key resolver failures in this error as well,
so monitor your key service separately. Use TLS and normal authentication and
authorization for every protected route.

For context that varies by request, pass a resolver after your authentication
middleware. The resolver may return a promise.

```ts
import type { Request } from "express";

app.post("/profile", authenticate, express.json({ limit: "64kb" }),
  decryptRequestBody(ring, (req: Request) => {
    const user = (req as Request & { user?: { id: string } }).user;
    if (!user) throw new Error("Authentication required");
    return { associatedData: JSON.stringify(["profile", user.id]) };
  }),
  handleProfile
);
```

The client must use the same context when encrypting. Choose values from
trusted server state. Context binding alone does not prevent replay.

## Selective JSON fields

```ts
import { encryptFields, decryptFields } from "sealcove/fields";

const paths = [["email"], ["contacts", 0, "phone"]] as const;
const context = { associatedData: "users:123" };
const encrypted = await encryptFields(user, paths, ring, context);
const restored = await decryptFields(encrypted, paths, ring, context);
```

Paths use strings for object keys and numbers for array positions. All paths
must exist and must not overlap. The helpers return a JSON copy. Each field is
bound to its path and the supplied context. Use a stable record ID as context
to prevent copying encrypted fields between records.

## Format and security

The binary envelope contains the four ASCII bytes `SC01`, a random 12 byte IV, and AES-GCM ciphertext with a 16 byte authentication tag. The header and UTF-8 associated data are authenticated. String and JSON outputs use `sc1.` followed by unpadded base64url of the binary envelope.

Each encryption uses a fresh random IV. Use a cryptographically generated 32 byte key, limit the amount of data encrypted under each key, and rotate keys as your usage requires. Random IVs have a collision risk that increases with volume. A wrong key, changed ciphertext or different associated data causes decryption to reject. Handle errors without revealing sensitive details to clients.

Key rotation is explicit through the keyring. SealCove does not track per-key
usage or manage secret storage. See [SECURITY.md](SECURITY.md) for usage limits
and review scope. An independent security audit has not been performed.

## License

MIT. See [LICENSE](LICENSE).
