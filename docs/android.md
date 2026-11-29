# Kiwoun for Android

The first preview packages the classic Okoun reader in a single Android Activity
with GeckoView. It opens the native Okoun home page in a separate app profile.
Sign in through Okoun's own form. The profile has its own cookies and reading
preferences.

## Build

Use JDK 17 or newer and an Android SDK with platform 37.2 installed. Set
`ANDROID_HOME` to the SDK directory if Gradle cannot find it.

```sh
./android/gradlew -p android :app:assembleDebug :app:lintDebug
```

The APK is `android/app/build/outputs/apk/debug/app-debug.apk`. This is an ARM64
tester build for Android 8 or later, signed with the build machine's Android
debug key. For an in-place upgrade, use the same signing key and package ID
`dev.hanenashi.kiwoun`. Keep long-term signing and distribution separate from
this preview.

## Design

Gradle copies the scripts and CSS listed in the browser manifest. It derives a
Gecko manifest with a fixed extension ID and registers it using GeckoView's
`ensureBuiltIn` before the initial navigation. The browser source remains the
shared implementation. The wrapper adapts YTMNT's Gecko startup and generated
assets pattern.

The app keeps its Gecko session while its Activity survives. Android Back uses
Gecko history or backgrounds the app at the start of history. A cold start opens
Okoun home with the existing Gecko profile. Automatic draft or scroll recovery
after process death is future work.

Classic Okoun HTTPS pages open in the app. User-initiated external HTTP(S) links
go to the Android browser. HTML file inputs use Android's document picker.
Popup windows, downloads and sites requiring app-specific authentication are
outside the first preview. The wrapper uses the native profile for cookies and
has no background refresh or session keepalive.

## Device checks

Start with installation and an unauthenticated read. Check native login, reading
settings after restart, favourites, compose and reply with unsent text, file
selection, links and Back, background/resume and an in-place version upgrade.
Only use `nepotrebny_pokus` for an authorized real post. Treat an uncertain
submit result as a read-only verification task.

## First Pixel verification

On 2026-11-29 the 0.2.7-android.1 preview was installed on the Pixel 10a
(Android 17) and replaced in place during development. The final APK is about
101 MiB. Its signature verified, and the local, downloaded and installed copies
had matching SHA-256 hashes. The bundled CSS and JavaScript matched the browser
source byte for byte.

Live Okoun home, the signed-out form and a public board rendered with Kiwoun's
layout. The physical settings dropdown accepted 20 px and retained it after a
cold restart. The test restored the 18 px default. A Home/app-resume round trip
preserved the open board, and Android Back returned to Okoun home.

`assembleDebug`, `lintDebug`, and the 31 existing browser checks passed.
Authenticated login, posting, file selection and recovery of drafts after process
death still need device verification. The preview was left at Okoun home ready for
native sign-in.

## Saved Okoun login

Kiwoun shows a native save prompt when Gecko detects a submitted Okoun login.
Choose **Uložit** to save it. Starting with Android preview 0.2.7-android.3, the
signed-out form offers **Uložené přihlášení** when Kiwoun has a saved entry.
Choose **Vyplnit**, then press the site's sign-in button. **Zapomenout** removes
the saved entry. Signing out ends the web session and leaves an explicitly
saved login available for later use.

The app holds one account per allowed HTTPS Okoun host. It stores the login
encrypted with AES-GCM in app-private preferences using an Android Keystore key.
Gecko handles form detection and fills the two original inputs after confirmation.
Kiwoun checks the native POST form, its action and both fields against the current
Okoun origin before passing values to Gecko. Credentials stay on the device.
A later save for the same host replaces the entry. Starting with
0.2.7-android.4, the save prompt appears only for a new or changed login.

Verified explicit fill and deletion on the Pixel with the live signed-out Okoun
form in a separate app profile seeded with a dummy login. No form was submitted.
The regular app was upgraded in place and retained its existing encrypted entry.
