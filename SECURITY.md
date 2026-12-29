# Security Policy

AreaForge is a personal study operations system that handles authentication, study records, private file uploads, release automation, and optional AI provider calls. Please report security vulnerabilities privately before opening public issues.

## Supported Versions

| Version | Supported |
|---|---|
| `1.x` | yes |

## Reporting A Vulnerability

1. Use GitHub private vulnerability reporting on `AreaSong/AreaForge` whenever available.
2. If private reporting is unavailable, open a minimal public issue asking for a private security contact. Do not include exploit details, secrets, user data, attachment contents, database URLs, API keys, or server paths.

Please include:

- Affected version or commit
- Affected surface (`auth/session`, `upload/download`, `AI provider`, `updater/release`, `backup/restore`, or dependency)
- Reproduction steps using redacted test data
- Expected impact

## Security-Sensitive Boundaries

- Web runtime must not execute Docker, backup, restore, migration, or server commands.
- Attachments must stay outside `public/` and be served only through authenticated APIs.
- AI calls use minimized context and do not send motivation vaults, full emotion records, full review text, attachment contents, secrets, or session tokens by default.
- Stable GitHub Releases verify signed checksums (`SHA256SUMS.sig`), immutable image digests, backups, and health checks.

See [Threat Model](docs/security/threat-model.md) and [File & AI Safety](docs/security/file-ai-safety.md) for details.
