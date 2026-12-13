# Sideload signing key

`mobile-doctor-sideload.p12` is the **self-signed key used only for APK builds that are
published on GitHub Releases** (the "Install / Update" inside the app).

- Alias: `mobile-doctor`
- Store + key password: `sideload-mobile-doctor`
- Valid for 30 years, `digitalSignature` only

## Why is a key committed?

Android refuses to install an update over an existing app when the signature changes
(`INSTALL_FAILED_UPDATE_INCOMPATIBLE`). To make "one-tap update" work, every release APK
must be signed with **the same key**. This key therefore has to outlive CI runs.

It is intentionally public and used **only for free sideload builds**, never for a listing
on Google Play. Anyone can re-sign a modified APK with it; that is the normal, accepted
trade-off for self-hosted free APK distribution (same model as F-Droid-style projects).

## Google Play builds

Play requires *your own* upload key. Set these repository secrets and the workflow will
use them instead of this file:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 release.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | store password |
| `ANDROID_KEY_ALIAS` | key alias |
| `ANDROID_KEY_PASSWORD` | key password |

Generate the upload key once, back it up in a password manager, and never rotate it:

```bash
keytool -genkeypair -v -keystore release.keystore -alias upload \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storetype JKS -dname "CN=Mobile Doctor, O=Mobile Doctor, C=BD"
```

> Losing a Play upload key can be recovered through Play App Signing key reset;
> losing a *sideload* key means users must uninstall/reinstall once.
