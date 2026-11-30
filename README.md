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
| Opened and freezer date rules | Yes | Yes | Yes |
| Daily reminder notification | Yes | Yes | No |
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

## How dates work

Each item keeps the **date on the pack** separately from **when it was opened**
and **when it went in the freezer**. The real date is worked out from those
(`src/lib/expiry.ts`), so changing or undoing any of them never loses the pack date.
There's one kind of date: use by and best before are treated the same.

1. Start from the date on the pack.
2. **Opened:** eat within N days of opening (you can change N), or by the pack date if that's sooner.
3. **In the freezer:** keeps about 3 months from the day it went in, if it went in on or before its date.
   Move it out (change "Kept in") and rules 1 and 2 apply again.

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
    settings.tsx       Reminder time, places, delete data
  components/          Shared UI (buttons, day-dot sticker, calendar, tab bar)
  lib/
    store.tsx          All data, saved on the phone
    dates.ts           Date maths, labels, printed-date parser
    shelfLife.ts       Typical shelf lives and storage places
    openFoodFacts.ts   Barcode lookup
    reminders.ts       Daily digest notifications
  theme.ts             Colours (one per weekday), fonts
```

## Data and privacy

Everything is stored on the device (SQLite-backed `localStorage` from
`expo-sqlite`). The only network request is the barcode number sent to Open
Food Facts. Shelf-life suggestions are general guidance; always check the
printed date and the food itself.
