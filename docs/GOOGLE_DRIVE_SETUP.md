# Google Drive Backup — setup (Hatem)

Backup & Restore uses the Google Drive REST API. To run it you need your own Google OAuth Client ID.

## 1. Create the Google Cloud project
1. Open https://console.cloud.google.com and sign in.
2. Click the project picker at the top → **New project** → name it `ScanGuard` → **Create**.
3. **APIs & Services → Library** → search **Google Drive API** → **Enable**.

## 2. OAuth consent screen
1. **APIs & Services → OAuth consent screen** (also called "Google Auth Platform").
2. User type **External** → fill in the app name (ScanGuard), support email and developer email.
3. **Data access / Scopes** → add `.../auth/drive.file`.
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

## 5. Phone (Expo Go): second client
Google does not send its answer back into Expo Go, so on the phone the app shows a short code instead. The user enters the code at google.com/device on the phone or on any computer. This needs a second client:

1. **Google Auth Platform → Clients → Create client**.
2. Application type: **TVs and Limited Input devices** → name it `ScanGuard Phone` → **Create**.
3. Copy the **Client ID** and **Client secret** into `.env`:

```
EXPO_PUBLIC_GOOGLE_TV_CLIENT_ID=1234567890-xyz.apps.googleusercontent.com
EXPO_PUBLIC_GOOGLE_TV_CLIENT_SECRET=GOCSPX-...
```

4. Restart with `npx expo start --clear` and open the app in Expo Go.

Google says the secret of an installed app is not truly secret, because it ships inside the app. Still keep it in `.env` and never commit it.
On the phone the sign-in also gives a **refresh token**, so after about 1 hour the app renews the session by itself.

## Notes
- Scope `drive.file` lets the app see **only the files it created** (its backup file), not the rest of the user's Drive. The hidden-folder scope `drive.appdata` cannot be used because Google's phone sign-in refuses it (`invalid_scope`).
- Open the app at exactly `http://localhost:8081`, not `127.0.0.1` or the LAN address Expo prints, or Google shows `redirect_uri_mismatch`.
- The web Client ID is for **web** (`npm run web`). For the phone, see step 5.
