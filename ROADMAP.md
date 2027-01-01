# SealCove release roadmap

The milestones below describe the implemented releases. See CHANGELOG.md for
installation commands and release notes.

| Version | Milestone |
| --- | --- |
| 0.1.0 | String, JSON, byte, blob and file encryption |
| 0.2.0 | Keyring, key IDs and explicit rotation |
| 0.3.0 | Node.js streams with authenticated decryption |
| 0.4.0 | Express request and response helpers |
| 0.5.0 | Selective JSON field encryption |
| 0.6.0 | Compatibility checks and release workflows |
| 1.0.0 | Stable documented APIs and internal security review |
| 1.1.0 | Authenticated key migration helpers |
| 1.2.0 | Atomic file output helpers |
| 1.3.0 | Request specific Express encryption context |

## Future work

Potential improvements include additional key store adapters, browser coverage
and an independent security audit. See SECURITY.md for current limitations.

## Release checklist

1. Update the version and changelog.
2. Build and run `npm test`.
3. Run `bash scripts/check-install.sh` with Corepack available.
4. Review package contents and security changes.
5. Publish through the authorized npm account or configured trusted publisher.
6. Check the public registry and tag the corresponding source release.
