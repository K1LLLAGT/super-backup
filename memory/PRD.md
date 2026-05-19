# Super Backup — Product Requirements

## Overview
A local-first Android mobile app (Expo + React Native) that backs up the user's contacts, calendar events, photo/video metadata, in-app notes, and app-accessible filesystem into JSON / CSV / TXT files. Backups stay on the device by default; they can be **AES-256 password encrypted**, exported as ZIP, shared to any app via the system share sheet, previewed/transferred via a QR manifest, and optionally pushed to a **WebDAV** server (Nextcloud / ownCloud) on a per-backup opt-in basis.

## Users
Single-device user. No authentication. No cloud account required.

## Core Flows
1. **Dashboard (Vault)** — Last backup, snapshot count, storage used, category tiles, "Create New Backup".
2. **Create New Backup** — Name, categories, format (JSON/CSV/TXT), ZIP toggle, optional password (AES-256), optional WebDAV upload.
3. **Backup History** — Snapshots with size/format/ZIP badges; row-level Share / Delete; tap for detail.
4. **Backup Detail** — Stats, AES-256 + cloud badges, Share / QR / Upload / Restore / Delete actions.
5. **Notes** — Create / edit / delete notes included in every backup.
6. **Settings** — Defaults (format / ZIP / weekly reminder), Storage usage + Delete All, **Cloud (WebDAV)** config with test connection.

## Encryption (AES-256, pure JS via `crypto-js`)
- PBKDF2-SHA256, 100k iterations, 16B salt, 16B IV, AES-256-CBC + PKCS7.
- Envelope on disk: `SBENCv1\n<base64(salt|iv|ciphertext)>`. File saved as `<name>.zip.enc`.
- Restore prompts for password; wrong password reported clearly. Trade-off: not openable with WinZip/7-Zip.

## Cloud Upload (WebDAV — opt-in)
- Settings collects base URL + user + (app) password + folder. PROPFIND for connection test.
- Per-backup `cloud-toggle` triggers a PUT after local write. Delete also removes remote copy.
- Local file remains canonical on upload failure (BackupCloudError carries the local record).

## SMS / Call Logs (prepared for Publish)
- `READ_SMS` and `READ_CALL_LOG` declared in `app.json`.
- `collectSms()` is a placeholder in Expo Go; a native module (e.g. `react-native-get-sms-android`) plugs in post-Publish without user-facing changes.

## Tech Stack
Expo SDK 54, expo-router, expo-{contacts,calendar,media-library,file-system,sharing}, jszip, crypto-js, react-native-qrcode-svg, react-native-svg, lucide-react-native, AsyncStorage via `@/src/utils/storage`.

## Out of Scope
- Google Drive / iCloud (Emergent-managed Google Auth doesn't currently grant Drive scope).
- Restoring contacts/calendar/photos into system stores (only Notes restore is implemented).
- WinZip-AES interop.
