import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  buildBackupFileName,
  createBackup,
  deserializeBackup,
  serializeBackup,
  summarizeBackup,
  type BackupDocument,
  type BackupSource,
  type BackupSummary,
} from './backup';

export const BACKUP_DIRECTORY_NAME = 'backups';

export interface BackupFileInfo {
  uri: string;
  name: string;
  sizeBytes: number;
  modifiedAtMs: number | null;
}

export interface WrittenBackup {
  uri: string;
  fileName: string;
  sizeBytes: number;
  summary: BackupSummary;
}

export interface LoadedBackup {
  uri: string;
  fileName: string;
  document: BackupDocument;
  summary: BackupSummary;
}

function requireDocumentDirectory(): string {
  const directory = FileSystem.documentDirectory;
  if (!directory) {
    throw new Error('Device storage is unavailable, so a backup cannot be written.');
  }
  return directory;
}

/** App-private backup folder. Removed when the app is uninstalled. */
export function getBackupDirectoryUri(): string {
  return `${requireDocumentDirectory()}${BACKUP_DIRECTORY_NAME}/`;
}

export async function ensureBackupDirectory(): Promise<string> {
  const directory = getBackupDirectoryUri();
  const info = await FileSystem.getInfoAsync(directory);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  }
  return directory;
}

async function writeVerifiedFile(uri: string, content: string): Promise<void> {
  await FileSystem.writeAsStringAsync(uri, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const written = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  if (written !== content) {
    throw new Error('The backup file did not match what was written.');
  }
}

/**
 * Create a backup in app-private storage. The JSON is written to a temporary
 * `.part` file, read back for verification, and only then moved into place, so
 * an interrupted write never replaces a usable backup.
 */
export async function writeBackupFile(
  db: SQLiteDatabase,
  source: BackupSource = 'manual',
  now: Date = new Date(),
): Promise<WrittenBackup> {
  const document = await createBackup(db, source);
  const content = serializeBackup(document);
  const directory = await ensureBackupDirectory();
  const fileName = buildBackupFileName(now, source);
  const finalUri = `${directory}${fileName}`;
  const temporaryUri = `${directory}.${fileName}.part`;

  try {
    await writeVerifiedFile(temporaryUri, content);
    await FileSystem.deleteAsync(finalUri, { idempotent: true });
    await FileSystem.moveAsync({ from: temporaryUri, to: finalUri });
  } catch (error) {
    await FileSystem.deleteAsync(temporaryUri, { idempotent: true }).catch(() => undefined);
    throw error;
  }

  return {
    uri: finalUri,
    fileName,
    sizeBytes: content.length,
    summary: summarizeBackup(document),
  };
}

/**
 * Write a copy into a folder the user picked through Android's Storage Access
 * Framework. Files in that folder are outside app-private storage, so they can
 * survive an uninstall when Android keeps the folder intact.
 */
export async function exportBackupToDirectory(
  db: SQLiteDatabase,
  directoryUri: string,
  now: Date = new Date(),
): Promise<WrittenBackup> {
  const document = await createBackup(db, 'manual');
  const content = serializeBackup(document);
  const fileName = buildBackupFileName(now, 'manual');
  const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(
    directoryUri,
    fileName,
    'application/json',
  );

  try {
    await writeVerifiedFile(fileUri, content);
  } catch (error) {
    await FileSystem.deleteAsync(fileUri, { idempotent: true }).catch(() => undefined);
    throw error;
  }

  return {
    uri: fileUri,
    fileName,
    sizeBytes: content.length,
    summary: summarizeBackup(document),
  };
}

/** Ask the user for an export folder. Returns null when they cancel. */
export async function requestBackupDirectory(): Promise<string | null> {
  const permission =
    await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  return permission.granted ? permission.directoryUri : null;
}

/** Let the user pick a backup file from any location. Returns null on cancel. */
export async function pickBackupFile(): Promise<{ uri: string; fileName: string } | null> {
  // The file is read straight from the picked document. Copying it into the
  // app cache first can produce a path outside the app's own storage scope,
  // which the file system layer refuses to read on Android.
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: false,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets?.[0];
  if (!asset) return null;
  return { uri: asset.uri, fileName: asset.name ?? 'backup.json' };
}

/** Read a text document from a file:// or content:// URI. */
export async function readBackupText(uri: string): Promise<string> {
  if (uri.startsWith('content://')) {
    return FileSystem.StorageAccessFramework.readAsStringAsync(uri);
  }
  // The picker copies the chosen document into the app cache, which sits
  // outside the legacy file-system sandbox. The modern File API reads it.
  return new File(uri).text();
}

/** Read and validate a backup file, including its checksum. */
export async function loadBackupFromUri(
  uri: string,
  fileName = 'backup.json',
): Promise<LoadedBackup> {
  const content = await readBackupText(uri);
  const document = deserializeBackup(content);
  return { uri, fileName, document, summary: summarizeBackup(document) };
}

/** List on-device backups, newest first. */
export async function listBackupFiles(): Promise<BackupFileInfo[]> {
  const directory = getBackupDirectoryUri();
  const directoryInfo = await FileSystem.getInfoAsync(directory);
  if (!directoryInfo.exists) return [];

  const names = await FileSystem.readDirectoryAsync(directory);
  const backups = await Promise.all(
    names
      .filter((name) => name.endsWith('.json'))
      .map(async (name): Promise<BackupFileInfo> => {
        const uri = `${directory}${name}`;
        const info = await FileSystem.getInfoAsync(uri);
        return {
          uri,
          name,
          sizeBytes: info.exists ? info.size : 0,
          modifiedAtMs:
            info.exists && typeof info.modificationTime === 'number'
              ? info.modificationTime * 1000
              : null,
        };
      }),
  );

  return backups.sort((left, right) => right.name.localeCompare(left.name));
}
