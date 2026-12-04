# ScanGuard

ScanGuard is a React Native app for previewing QR codes and EAN-13 product barcodes. It uses Expo SDK 58, Supabase for authentication and storage, and Google Safe Browsing for URL threat checks.

## Features

- Choose QR code or EAN-13 product barcode mode for the phone camera. Preview website links and plain text, or search for a product by its barcode number.
- Use **Scan from gallery** to read either a QR code or an EAN-13 barcode from a photo or screenshot and open it in Scan Result.
- Check website links against Google Safe Browsing. Security Report shows the verdict, any matched threat categories, and a retry option when the check fails. The lookup covers the scanned URL. Redirect destinations are outside the current check.
- Review local link warnings for clues such as plain HTTP, known link shorteners, and look-alike domain names.
- Review and remove known tracking parameters such as `utm_source`, `fbclid`, and `gclid`, then copy the cleaned link.
- Save scans to your account. Search History by title, scanned content, or format, then filter by website link, text, or barcode. Open a saved scan to view its details or confirm deletion.
- Generate QR codes from text or a link. Reopen or reuse saved codes, and save or share PNG images on supported devices.
- Register, sign in, and sign out. From Home, open Account to view your profile and optionally add or remove a photo.

**In progress:** Backup & Restore currently runs as a demo. Google Drive backup and restore are pending.

## Team contributions

| Team member | Coursework screens |
| --- | --- |
| Ahmed Ramadan | Home, Scanner, Scan Result |
| Abdelrahman Wael (Abood) | History, QR Generator, Security Report |
| Hatem Ahmed | Scan Details, Clean Link, Backup & Restore |

Ahmed also connected registration and sign-out to Supabase, added the Account screen and profile photos, and integrated Google Safe Browsing for Scan Result and Security Report.

Abood added local URL warnings and readable threat labels to Security Report, expanded History search and filters, and built the saved QR list and PNG saving and sharing.

Hatem built the Scan Details and Clean Link screens and the Backup & Restore prototype.

## Run locally

Clone the repository, open the project folder in VS Code, and install the dependencies.

```sh
npm ci
```

Create `.env.local` in the project root with the team's Supabase project URL and publishable key.

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

Start the app.

```sh
npm start
```

Scan the terminal QR code with an Expo Go version compatible with SDK 58. Use `npm run web` for the browser version.

## Supabase setup

The app uses Supabase Auth and three application tables: `scan_records`, `url_analyses`, and `generated_qrs`. Teammates can use the existing team Supabase project. A fresh project needs those tables and their per-user access policies before applying the included migrations.

- Apply the [URL check cache migration](supabase/migrations/20261204000100_add_url_check_cache.sql) for the Security Report.
- Apply the [avatar storage migration](supabase/migrations/20261204000200_create_avatar_storage.sql) for optional profile photos. It creates a private bucket and limits each user to their own photo.
- Deploy the [`check-url` Edge Function](supabase/functions/check-url/index.ts) and set `GOOGLE_SAFE_BROWSING_KEY` as a Supabase Edge Function secret. Keep the key on the server.

## Project structure

ScanGuard uses MVVM. Screens and shared components are in `src/views/`, state and user actions are in `src/viewmodels/`, and the data types and local rules are in `src/model/`. The Supabase client and data calls are in `src/services/`. `src/navigation/AppNavigator.tsx` handles navigation and the signed-in session.

See the [learning guide](LEARNING_GUIDE.md) for the original prototype walkthrough and the [AI log](AI_LOG.md) for recording AI-assisted work.

## Checks

```sh
npm run typecheck
npm run export:web
```

Test the camera, barcode capture, photo picker, and QR image sharing on a phone. For the URL check, try a normal link, a [Google Safe Browsing test link](https://testsafebrowsing.appspot.com/), and an offline check followed by a retry.
