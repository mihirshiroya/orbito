# Mobile security review

## Verified locally

- [x] API origin parsing rejects credentials, paths, query strings and cleartext production origins. HTTP development access is limited to loopback and the Android emulator host alias.
- [x] No privileged database configuration is needed by mobile. PostgreSQL access, SQL transactions, permission checks and rate limits stay in Go.
- [x] Refresh credentials use Expo SecureStore with an origin-specific key. Access tokens are in memory. Rotation is shared between simultaneous failures. Rejected refresh credentials clear the session. Network errors and throttling are transient.
- [x] Read snapshots stay in memory and are cleared on sign-out. Session generation prevents replay under a different account.
- [x] Password reset parameters accept only the existing Go server's 32-byte lowercase hex token format. The server checks expiration.
- [x] Local tests cover isolation, competing edits, refresh reuse, revocation, data validation and cache invalidation.

## Release blockers and device checks

- [ ] Resolve dependency advisories. npm audit --omit=dev reported 27 affected dependency entries including 6 high and 21 moderate. The underlying advisories involve css-what, decode-uri-component, glob, minimatch, semver and zod. Entries include build tooling and dependency chains. This is not a count of exploitable native vulnerabilities. npm proposes incompatible Expo, Router or React Native changes for several chains and has no automatic css-what fix. Validate coordinated SDK upgrades before release. Do not force package overrides across incompatible module formats.
- [ ] Confirm native requests omit browser cookies and that logout removes secure credentials on both platforms. Remote revocation requires connectivity. Confirm isolation after a reinstall and device restore.
- [ ] Validate rate limiting, HTTPS, embedded SDK logging and release bundle contents against a staging server. Do not include secrets in EXPO_PUBLIC variables or log account bodies, credentials or links.
- [ ] Use verified app links before routing email recovery or OAuth callbacks directly into installed production apps. Existing browser email links remain valid. Native Google uses the provider SDK. Test the registered Android signing certificates, iOS URL scheme and server audience with staging credentials. Never embed a client secret in the build.
- [ ] Test against the owner-supplied Neon development branch before production. No production access or app-store submission has been performed.
