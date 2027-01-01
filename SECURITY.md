# Security guidance

## Scope

SealCove protects data encrypted with a secret AES-256-GCM key. It assumes a
trusted runtime, a secure random number generator and protected key storage.
It does not provide user authentication, authorization, TLS or a key store.
Validate decrypted JSON and authorize access in the application.

## Key and nonce management

Generate keys with `generateKeyBytes()` and store them in a protected secret
store. The keyring resolves IDs through application code. Restrict the resolver
to known IDs and retain old keys until their data and backups have expired.
Keep keys out of logs and source control.

Each encryption uses a random 96 bit IV. Track usage across all processes
that share a key and rotate before reaching the applicable usage bounds.
NIST SP 800-38D section 8.3 limits random IV construction to at most 2^32
encryptions per key across instances. Choose lower limits when message sizes
or your security requirements call for them. SealCove does not count usage.
Use separate keys for distinct purposes where practical.

## Files and context

The Node.js stream API authenticates the full message before releasing
plaintext to the destination. It temporarily writes plaintext to a private
directory on disk. Choose a protected temporary volume and account for
leftover files after a process crash. A failed write may leave a partial
destination. Remove it before retrying.

The atomic file helpers stage output beside the destination and create the
final path with a hard link. The directory must be trusted and the filesystem
must support hard links. A crash can leave private staging files behind.

Associated data is authenticated and must be supplied again during decryption.
Use a stable record identifier to prevent moving encrypted values between
records. Associated data is not secret.

## Review status

The 1.0 release review covered key validation, random IV generation, envelope
parsing, authentication failures, key ID and field binding, temporary file
handling and package installation. Automated checks cover round trips,
tampering, context mismatch, rotation and Node.js AES-GCM interoperability.
An independent security audit has not been performed.

## Reporting

Report suspected vulnerabilities privately to the npm package maintainer.
Do not include production keys or customer data in reports.
