# AT@NewsLo

[Live reader](https://atnewslo.vercel.app/) · [Android builds](https://github.com/vaanigenz/atnewslo/actions/workflows/build-mobile.yml)

## Run on a phone

Open the live reader in a mobile browser. Use Install or Add to Home Screen for a standalone shortcut. On iPhone, use Safari’s Share menu. Fresh news requires a connection.

For Android testing, download the artifact from a successful Android build, extract the ZIP and open the APK on the phone. The debug APK loads the same HTTPS site and live feeds. It is for testing and has no persistent release signing identity. A later debug build from another runner can have a different signer. Uninstalling an old build erases its local preferences and bookmarks.

The Capacitor wrapper lives under `mobile-shell` and uses its own lockfile. To generate an Android project locally with Node 22, JDK 21, Android SDK 35 and Android Studio, run these commands from the project root.

```powershell
Set-Location .\mobile-shell
npm.cmd ci
npm.cmd run android
npx.cmd cap open android
```

Run the add step once on a clean checkout. For an existing native folder use `npm.cmd run sync` instead. Select a connected device in Android Studio and press Run. For a local debug APK, run `.\gradlew.bat assembleDebug` inside `mobile-shell\android`. Native build directories are generated and ignored by Git. A web-only release updates the reader at the hosted address. Rebuild the APK for wrapper, URL or launcher changes.

The optional iOS workflow checks a simulator build on macOS. An iPhone install through TestFlight or the App Store requires a separately signed release.

## Web development

Use an isolated database for development. Preserve any existing local environment file. On a new checkout, fill the example values privately before starting.

```powershell
Set-Location D:\GenZvani\app
npm.cmd ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd run check
npm.cmd run build
npm.cmd run dev
```

Open [localhost](http://localhost:3000). The reader, `/login`, `/reporter` and `/admin` share a backend. Keep server-only credentials out of the wrapper and public variables.

## Operations

Apply migrations in order on a fresh database. Early scripts include historical examples, so apply the cleanup migration before connecting readers. Never rerun seed scripts on the live database. Assign newsroom roles only to trusted accounts. Manual stories require two checks and a final publish step.

The scheduled GitHub workflow uses `ATNEWSLO_APP_URL` and `CRON_SECRET` to request imports and retry Telugu translations twice an hour. Execution can be delayed. Set the corresponding secret and `GEMINI_API_KEY` on the server. Telugu mode requires Telugu headlines and summaries. Markapur press links point to independent publishers. `REVIEW_ALL_IMPORTS=true` holds all imports for review. Keep the optional browser alert keys separate from the database keys.
