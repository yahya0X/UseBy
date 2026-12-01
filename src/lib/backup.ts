// Save the whole list to a file and load it back. On the phone the file goes
// through the share sheet (Drive, email, Files...). In the browser preview it
// downloads instead, because the share sheet can't send local files there.

import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { todayISO } from './dates';
import { backupText, restoreBackup, type RestoreResult } from './store';

const fileName = () => `useby-backup-${todayISO()}.json`;

/** Returns false if the file couldn't be handed over. */
export async function exportBackup(): Promise<boolean> {
  const text = backupText();
  try {
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName();
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    }
    const file = new File(Paths.cache, fileName());
    if (file.exists) file.delete();
    file.create();
    await file.write(text);
    if (!(await Sharing.isAvailableAsync())) return false;
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save your UseBy backup' });
    return true;
  } catch {
    return false;
  }
}

/** Ask for a backup file and restore it. Null when the person cancelled. */
export async function importBackup(): Promise<RestoreResult | null> {
  try {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
    if (res.canceled) return null;
    const asset = res.assets[0];
    const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : new File(asset.uri).textSync();
    return restoreBackup(text);
  } catch {
    return { ok: false, error: 'Couldn’t open that file. Try again, or pick a different one.' };
  }
}
