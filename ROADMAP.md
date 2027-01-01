# SealCove release roadmap

Versions after 0.1.0 are proposed milestones. Dates depend on implementation and review.

## 0.1.0 — Core package

- TypeScript ES module package with declarations.
- AES-256-GCM through Web Crypto with random IVs and authenticated context.
- String, JSON, byte and Blob encryption and decryption.
- Node.js file path adapter with protection against overwriting existing files.
- Versioned binary and text formats and usage documentation.

## 0.2.0 — Key management

- Add key identifiers and a key resolver to a new envelope format.
- Support decrypting existing SC01 data during migration.
- Add explicit re-encryption helpers and examples for external secret stores.
- Document rotation, key retirement and per-key usage limits.

## 0.3.0 — Large files

- Design a chunked authenticated format with unique nonces and authenticated chunk ordering and completion.
- Add Node.js stream APIs with backpressure and cancellation.
- Define safe handling of partial output and interrupted operations.
- Review the format before enabling it for production use.

## 0.4.0 — Express integration

- Add an optional `sealcove/express` entry point.
- Provide explicit route helpers for encrypted request and response bodies.
- Document body limits, error handling, TLS and key distribution.
- Keep Express optional for core users.

## 0.5.0 — Selected JSON fields

- Add helpers for explicitly selected object paths.
- Define behavior for missing fields and arrays.
- Bind encrypted fields to their intended context using associated data.
- Document database integration and key rotation.

## 0.6.0 — Compatibility and release preparation

- Establish automated coverage for supported Node.js and browser environments.
- Add known format fixtures, tampering checks and migration coverage.
- Review dependencies, package contents and documentation.
- Configure release provenance and a private vulnerability reporting channel.

## 1.0.0 — Stable release

- Complete security review and address findings.
- Freeze documented public APIs and supported envelope formats.
- Publish compatibility and migration guarantees.
- Publish the package to npm and tag the corresponding source release.

## Release checklist

1. Review changes and update the changelog and version.
2. Build the package and run the release checks appropriate to the milestone.
3. Inspect the npm package contents and confirm the target name and owner.
4. Publish from the authorized npm account with public access.
5. Verify the published version and record the release tag.
