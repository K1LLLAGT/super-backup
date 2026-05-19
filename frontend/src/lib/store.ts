import { storage } from "@/src/utils/storage";

export type Category =
  | "contacts"
  | "photos"
  | "calendar"
  | "notes"
  | "files"
  | "sms";

export type BackupFormat = "json" | "csv" | "txt";

export type Note = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
};

export type BackupRecord = {
  id: string;
  name: string;
  createdAt: string;
  categories: Category[];
  format: BackupFormat;
  zipped: boolean;
  encrypted: boolean;
  fileUri: string;
  sizeBytes: number;
  counts: Partial<Record<Category, number>>;
  cloud?: {
    provider: "webdav";
    href: string;
    filename: string;
    uploadedAt: string;
  };
};

export type Settings = {
  autoBackup: boolean;
  defaultFormat: BackupFormat;
  defaultZip: boolean;
  webdav: {
    enabled: boolean;
    baseUrl: string;
    username: string;
    password: string;
    folder: string;
  };
};

const HISTORY_KEY = "sb.history.v1";
const NOTES_KEY = "sb.notes.v1";
const SETTINGS_KEY = "sb.settings.v1";

export const defaultSettings: Settings = {
  autoBackup: false,
  defaultFormat: "json",
  defaultZip: true,
  webdav: {
    enabled: false,
    baseUrl: "",
    username: "",
    password: "",
    folder: "SuperBackup",
  },
};

// History
export async function getHistory(): Promise<BackupRecord[]> {
  const raw = await storage.getItem<string>(HISTORY_KEY, "[]");
  try {
    return JSON.parse(raw ?? "[]") as BackupRecord[];
  } catch {
    return [];
  }
}

export async function addBackup(rec: BackupRecord): Promise<void> {
  const list = await getHistory();
  list.unshift(rec);
  await storage.setItem(HISTORY_KEY, JSON.stringify(list));
}

export async function deleteBackup(id: string): Promise<void> {
  const list = await getHistory();
  const next = list.filter((b) => b.id !== id);
  await storage.setItem(HISTORY_KEY, JSON.stringify(next));
}

export async function getBackup(id: string): Promise<BackupRecord | null> {
  const list = await getHistory();
  return list.find((b) => b.id === id) ?? null;
}

// Notes
export async function getNotes(): Promise<Note[]> {
  const raw = await storage.getItem<string>(NOTES_KEY, "[]");
  try {
    return JSON.parse(raw ?? "[]") as Note[];
  } catch {
    return [];
  }
}

export async function saveNotes(notes: Note[]): Promise<void> {
  await storage.setItem(NOTES_KEY, JSON.stringify(notes));
}

export async function upsertNote(note: Note): Promise<void> {
  const list = await getNotes();
  const idx = list.findIndex((n) => n.id === note.id);
  if (idx >= 0) list[idx] = note;
  else list.unshift(note);
  await saveNotes(list);
}

export async function deleteNote(id: string): Promise<void> {
  const list = await getNotes();
  await saveNotes(list.filter((n) => n.id !== id));
}

// Settings
export async function getSettings(): Promise<Settings> {
  const raw = await storage.getItem<string>(SETTINGS_KEY, "");
  if (!raw) return defaultSettings;
  try {
    const parsed = JSON.parse(raw);
    return {
      ...defaultSettings,
      ...parsed,
      webdav: { ...defaultSettings.webdav, ...(parsed.webdav ?? {}) },
    };
  } catch {
    return defaultSettings;
  }
}

export async function updateBackup(rec: BackupRecord): Promise<void> {
  const list = await getHistory();
  const idx = list.findIndex((b) => b.id === rec.id);
  if (idx >= 0) {
    list[idx] = rec;
    await storage.setItem(HISTORY_KEY, JSON.stringify(list));
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  await storage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export function uid(): string {
  return (
    Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
  );
}

export function humanSize(bytes: number): string {
  if (!bytes || bytes < 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}
