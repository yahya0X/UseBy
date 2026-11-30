// Reading text from a photo, on the phone (Google ML Kit on Android, Apple
// Vision on iOS) through expo-text-extractor.
//
// That library has native code, so it only exists in a development or store
// build. Expo Go doesn't include it, and importing it there throws, so it's
// loaded lazily and everything falls back to picking the date by hand.

import { Platform } from 'react-native';

type TextExtractor = { isSupported: boolean; extractTextFromImage(uri: string): Promise<string[]> };

let extractor: TextExtractor | null = null;
if (Platform.OS === 'ios' || Platform.OS === 'android') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    extractor = require('expo-text-extractor') as TextExtractor;
  } catch {
    extractor = null; // Running in Expo Go
  }
}

export const dateScanSupported = !!extractor?.isSupported;

/** All text found in the photo, one line per entry, joined with newlines. */
export async function readTextFromPhoto(uri: string): Promise<string> {
  if (!extractor) return '';
  const lines = await extractor.extractTextFromImage(uri);
  return lines.join('\n');
}
