# UseBy

Track the food in your fridge, freezer and pantry, sorted by the day it expires.
No account, no API key, works offline. Product names come from
[Open Food Facts](https://world.openfoodfacts.org), a free open food database.

Built with Expo SDK 58, Expo Router and TypeScript.

## Run it on your phone (easiest)

1. Install **Expo Go** from the App Store or Google Play.
2. In this folder:

   ```powershell
   npm install
   ```

   ```powershell
   npm start
   ```

3. Scan the QR code in the terminal with your phone's camera (iPhone) or the
   Expo Go app (Android). Phone and computer must be on the same Wi-Fi.

## Run it in the browser

```powershell
npm run web
```

Good for checking screens. The camera may not work, and reminders are phone-only.

## What works where

| Feature | Expo Go | Development build | Browser |
|---|---|---|---|
| Onboarding, lists, item screen, shopping, settings | Yes | Yes | Yes |
| Barcode scanning + Open Food Facts lookup | Yes | Yes | Depends on browser camera |
| Remembered products (instant, offline) | Yes | Yes | Yes |
| Freezer date rule | Yes | Yes | Yes |
| Daily reminder at any time you choose | Yes | Yes | No |
| Backup: save to a file and restore | Yes (share sheet) | Yes (share sheet) | Yes (downloads the file) |
| Reading the printed date with the camera | No (button hidden) | Yes | No |

### Reading printed dates

"Scan the date" uses `expo-text-extractor` (Google ML Kit on Android, Apple
Vision on iOS), which has native code. Expo Go doesn't include it, so the app
hides the button there and you pick the date by hand. To use it, make a
**development build**:

```powershell
npx expo run:android
```

That needs Android Studio. Or build in the cloud with no local tools:

```powershell
npx eas-cli@latest build --profile development --platform android
```

The text-to-date step (`parsePrintedDate` in `src/lib/dates.ts`) is unit-tested.
The camera + ML Kit part has not been tested on a device yet.

## Build an installable Android app (v0)

`eas.json` has a `preview` profile that builds an `.apk` you can install on any
Android phone without the Play Store. It runs in Expo's cloud, so you need a free
Expo account (you'll be asked to sign in the first time):

```powershell
npx eas-cli@latest build -p android --profile preview
```

When it finishes, open the download link on your phone to install it. This build
includes everything, including "Scan the date".

The app's ID is `com.yahya0x.useby` (in `app.json`). Change it before the first
Play Store upload if you want a different one; it can't change after that.

## How dates work

Each item keeps the **date on the pack** separately from **when it went in the freezer**. The real date is worked out from those
(`src/lib/expiry.ts`), so changing or undoing any of them never loses the pack date.
There's one kind of date: use by and best before are treated the same.

1. Start from the date on the pack.
2. **In the freezer:** keeps about 3 months from the day it went in, if it went in on or before its date.
   Move it out (change "Kept in") and it's back to the pack date.

Food past its date shows red: "if in doubt, throw it out".

## Commands

```powershell
npm run typecheck
```

```powershell
npm run lint
```

```powershell
npm test
```

## Where things are

```
src/
  app/                 Screens (every file is a route)
    _layout.tsx        Fonts, data store, navigation, reminders
    onboarding/        Welcome → how it works → places → reminder → camera
    add/               Scan barcode → date → confirm → quick add
    index.tsx          "Use soon" home screen
    shopping.tsx       Shopping list
    settings.tsx       Reminder time, places, backup, privacy, delete data
  components/          Shared UI (buttons, day-dot sticker, calendar, tab bar, reminder time)
  lib/
    store.tsx          All data, saved on the phone
    dates.ts           Date maths, labels, printed-date parser
    shelfLife.ts       Typical shelf lives and storage places
    openFoodFacts.ts   Barcode lookup
    reminders.ts       Daily digest notifications
    backup.ts          Save the list to a file and restore it
  theme.ts             Colours (one per weekday), fonts
```

## Data and privacy

Everything is stored on the device (SQLite-backed `localStorage` from
`expo-sqlite`). The only network request is the barcode number sent to Open
Food Facts. Shelf-life suggestions are general guidance; always check the
printed date and the food itself. The full note is in [PRIVACY.md](PRIVACY.md).
