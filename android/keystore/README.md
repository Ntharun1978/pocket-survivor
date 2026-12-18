# Throwaway test signing key — NOT A SECRET

`wickwarden-test.keystore` is a dedicated, deliberately public test key created only for
this project's personal-testing APKs. It is committed on purpose so every build (any cloud
machine, any later session, GitHub Actions) carries the same signature and installs over
the previous one without wiping saves.

- Keystore type: PKCS12
- Alias: `wickwarden-test`
- Store password / key password: `wickwarden-test`
- It protects nothing, is used for nothing else, and must never be used to publish an app.
