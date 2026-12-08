# Building the Android APK (bonus)

The APK is built on Expo's servers with **EAS Build** (free). No Android Studio is needed and no library was added to the app's code.

## Files used
- `eas.json`: one build profile, `apk`, that makes an installable `.apk` file instead of a Play Store bundle.
- `app.json`: `extra.eas.projectId` and `owner` link the app to the Expo project (added by `eas init`).
- `.easignore`: the same list as `.gitignore`, except it **does** send `.env` and `.env.local`. The APK needs the Supabase and Google keys inside it. They are never committed to GitHub.

## Download
Latest APK (built 8 December 2026): https://expo.dev/artifacts/eas/UOZXm2180QIc6tzNnJ40gX3o9DflS0B7Nvc3bgjTj40.apk

## Build it again
1. Sign in to Expo: `npx expo login`
2. Make sure `.env` and `.env.local` are in the project folder.
3. Run:

```
npx eas-cli build -p android --profile apk
```

4. Wait 10–30 minutes. When the build finishes, Expo shows a link and a QR code to download the `.apk`.

## Install it on an Android phone
1. Open the link (or scan the QR code) on the phone and download the `.apk`.
2. Open it. If Android asks, allow **Install unknown apps** for the browser.
3. Open ScanGuard. Google Drive works with the code sign-in, the same as in Expo Go.

## Notes
- Android only. An iPhone app file needs a paid Apple developer account, so iPhones use Expo Go.
- Anything named `EXPO_PUBLIC_` is readable inside the APK, so only share the APK with the team and the examiners.
