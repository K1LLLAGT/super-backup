# Super Backup — Product Requirements

## Overview
A local-first Android mobile app (Expo + React Native) that backs up the user's contacts, calendar events, photo/video metadata, in-app notes, and app-accessible filesystem into JSON / CSV / TXT files. Backups are stored locally on the device, can be exported as ZIP, shared to any app via the system share sheet, and previewed/transferred via a QR code containing the backup's manifest.

## Users
- Single-device user. No authentication. No cloud sync.

## Core Flows
1. **Dashboard (Vault)** — At a glance: last backup time, snapshot count, storage used, category tiles, and "Create New Backup" CTA.
2. **Create New Backup** — Name (optional), choose categories (contacts/photos/calendar/notes/files/sms), choose format (JSON/CSV/TXT), toggle ZIP compression, run with live progress.
3. **Backup History** — Vertical list of snapshots with size, format, categories. Tap to open detail; quick Share/Delete row actions.
4. **Backup Detail** — Stats, contents, actions (Share file, Show QR, Restore notes, Delete).
5. **Notes** — Create / edit / delete in-app notes included in backups.
6. **Settings** — Default format, default ZIP toggle, weekly reminder toggle, storage used, "Delete all backups".

## Categories
| Category | Source | Notes |
| --- | --- | --- |
| Contacts | `expo-contacts` | Permission requested contextually |
| Photos & Media | `expo-media-library` | Indexes filename, dimensions, timestamps, uri (first 200 assets) |
| Calendar | `expo-calendar` | Events ±6/12 months from all calendars |
| Notes | App-internal | All notes created in the Notes tab |
| Files | `expo-file-system` | Walks 2 levels of app document directory |
| SMS & Calls | n/a | Unavailable in Expo Go; flagged in the UI as needing a custom build |

## Output
- ZIP: `manifest.json` + one file per category in chosen format
- Non-ZIP JSON: a single combined `{ data: { ...category: [...] } }` file
- Non-ZIP CSV/TXT: concatenated category sections separated by blank lines
- All saved to `<documentDirectory>/superbackup/`

## QR Sharing
A QR code encodes the backup manifest (id, name, createdAt, size, format, categories, counts) so a second device can read what's inside. The archive itself transfers via the system Share sheet.

## Tech Stack
- Expo SDK 54 (router, file-system legacy, contacts, calendar, media-library, sharing)
- `jszip` for archives
- `react-native-qrcode-svg` + `react-native-svg`
- `lucide-react-native` icons
- AsyncStorage via `@/src/utils/storage`

## Out of Scope
- Cloud backup, account sync, encrypted archive password
- Reading SMS/Call logs (requires custom native build)
- Restoring contacts/calendar/media back to device APIs (notes restore only)
