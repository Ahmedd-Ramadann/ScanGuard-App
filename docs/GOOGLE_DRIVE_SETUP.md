# Google Drive Backup — setup (Hatem)

Backup & Restore uses the Google Drive REST API. To run it you need your own Google OAuth Client ID.

## 1. Create the Google Cloud project
1. Open https://console.cloud.google.com and sign in.
2. Click the project picker at the top → **New project** → name it `ScanGuard` → **Create**.
3. **APIs & Services → Library** → search **Google Drive API** → **Enable**.

## 2. OAuth consent screen
1. **APIs & Services → OAuth consent screen** (also called "Google Auth Platform").
2. User type **External** → fill in the app name (ScanGuard), support email and developer email.
3. **Data access / Scopes** → add `.../auth/drive.appdata`.
4. **Audience / Test users** → add the Google accounts you will test with (yours and your teammates').
   The app stays in "Testing" mode. Only these accounts can sign in.

## 3. Create the Client ID (Web)
1. **APIs & Services → Credentials → Create credentials → OAuth client ID**.
2. Application type: **Web application**.
3. **Authorized JavaScript origins**: `http://localhost:8081`
4. **Authorized redirect URIs**: `http://localhost:8081`
5. **Create** → copy the **Client ID** (ends with `.apps.googleusercontent.com`).

## 4. Put it in `.env`
Copy `.env.example` to `.env` in the project root and paste the ID:

```
EXPO_PUBLIC_GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
```

`.env` is in `.gitignore`. Never commit it. Restart with `npx expo start --web --clear`.

## Notes
- Scope `drive.appdata` lets the app see **only its own hidden backup file**, not the user's Drive.
- Open the app at exactly `http://localhost:8081`, not `127.0.0.1` or the LAN address Expo prints, or Google shows `redirect_uri_mismatch`.
- Target: **web** (`npm run web`). Signing in inside Expo Go on a phone is blocked by Google for this kind of client. A phone needs a development build and an Android OAuth client, which the labs do not cover.
