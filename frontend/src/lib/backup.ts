import * as FileSystem from "expo-file-system/legacy";
import * as Contacts from "expo-contacts";
import * as MediaLibrary from "expo-media-library";
import * as Calendar from "expo-calendar";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import JSZip from "jszip";

import {
  BackupFormat,
  BackupRecord,
  Category,
  getNotes,
  Note,
  uid,
} from "./store";

export const BACKUP_DIR = `${FileSystem.documentDirectory}superbackup/`;

async function ensureDir() {
  const info = await FileSystem.getInfoAsync(BACKUP_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(BACKUP_DIR, { intermediates: true });
  }
}

// ---- Collectors ----
export type CollectResult = {
  category: Category;
  data: any[];
  count: number;
  available: boolean;
  message?: string;
};

export async function collectContacts(): Promise<CollectResult> {
  try {
    const { status } = await Contacts.requestPermissionsAsync();
    if (status !== "granted")
      return {
        category: "contacts",
        data: [],
        count: 0,
        available: false,
        message: "Permission denied",
      };
    const { data } = await Contacts.getContactsAsync({
      fields: [
        Contacts.Fields.Name,
        Contacts.Fields.PhoneNumbers,
        Contacts.Fields.Emails,
        Contacts.Fields.Company,
        Contacts.Fields.JobTitle,
      ],
    });
    const cleaned = data.map((c) => ({
      id: c.id,
      name: c.name,
      firstName: c.firstName,
      lastName: c.lastName,
      company: c.company,
      jobTitle: c.jobTitle,
      phones: (c.phoneNumbers ?? []).map((p) => ({
        label: p.label,
        number: p.number,
      })),
      emails: (c.emails ?? []).map((e) => ({
        label: e.label,
        email: e.email,
      })),
    }));
    return { category: "contacts", data: cleaned, count: cleaned.length, available: true };
  } catch (e: any) {
    return { category: "contacts", data: [], count: 0, available: false, message: e?.message };
  }
}

export async function collectPhotos(limit = 200): Promise<CollectResult> {
  try {
    const { status } = await MediaLibrary.requestPermissionsAsync();
    if (status !== "granted")
      return {
        category: "photos",
        data: [],
        count: 0,
        available: false,
        message: "Permission denied",
      };
    const page = await MediaLibrary.getAssetsAsync({
      first: limit,
      sortBy: MediaLibrary.SortBy.modificationTime,
      mediaType: [MediaLibrary.MediaType.photo, MediaLibrary.MediaType.video],
    });
    const items = page.assets.map((a) => ({
      id: a.id,
      filename: a.filename,
      mediaType: a.mediaType,
      width: a.width,
      height: a.height,
      duration: a.duration,
      creationTime: a.creationTime,
      modificationTime: a.modificationTime,
      uri: a.uri,
    }));
    return {
      category: "photos",
      data: items,
      count: page.totalCount,
      available: true,
      message: items.length < page.totalCount ? `Indexed ${items.length} of ${page.totalCount}` : undefined,
    };
  } catch (e: any) {
    return { category: "photos", data: [], count: 0, available: false, message: e?.message };
  }
}

export async function collectCalendar(): Promise<CollectResult> {
  try {
    const { status } = await Calendar.requestCalendarPermissionsAsync();
    if (status !== "granted")
      return {
        category: "calendar",
        data: [],
        count: 0,
        available: false,
        message: "Permission denied",
      };
    const calendars = await Calendar.getCalendarsAsync();
    const start = new Date();
    start.setMonth(start.getMonth() - 6);
    const end = new Date();
    end.setMonth(end.getMonth() + 12);
    const events: any[] = [];
    for (const cal of calendars) {
      try {
        const ev = await Calendar.getEventsAsync([cal.id], start, end);
        events.push(
          ...ev.map((e) => ({
            id: e.id,
            calendar: cal.title,
            title: e.title,
            notes: e.notes,
            location: e.location,
            startDate: e.startDate,
            endDate: e.endDate,
            allDay: e.allDay,
          })),
        );
      } catch {}
    }
    return { category: "calendar", data: events, count: events.length, available: true };
  } catch (e: any) {
    return { category: "calendar", data: [], count: 0, available: false, message: e?.message };
  }
}

export async function collectNotes(): Promise<CollectResult> {
  const notes = await getNotes();
  return { category: "notes", data: notes, count: notes.length, available: true };
}

export async function collectFiles(): Promise<CollectResult> {
  try {
    const root = FileSystem.documentDirectory ?? "";
    const items: any[] = [];
    async function walk(dir: string, depth = 0) {
      if (depth > 2) return;
      const entries = await FileSystem.readDirectoryAsync(dir);
      for (const name of entries) {
        const path = dir + name;
        const info = await FileSystem.getInfoAsync(path);
        items.push({
          path: path.replace(root, "~/"),
          isDirectory: info.isDirectory,
          size: (info as any).size ?? 0,
          modificationTime: (info as any).modificationTime,
        });
        if (info.isDirectory) await walk(path + "/", depth + 1);
      }
    }
    await walk(root);
    return { category: "files", data: items, count: items.length, available: true };
  } catch (e: any) {
    return { category: "files", data: [], count: 0, available: false, message: e?.message };
  }
}

export async function collectSms(): Promise<CollectResult> {
  // Expo Go does not allow reading SMS/Call logs (no native module).
  return {
    category: "sms",
    data: [],
    count: 0,
    available: false,
    message: "SMS & Call Logs require a custom Android build (not supported in Expo Go).",
  };
}

export const COLLECTORS: Record<Category, () => Promise<CollectResult>> = {
  contacts: collectContacts,
  photos: collectPhotos,
  calendar: collectCalendar,
  notes: collectNotes,
  files: collectFiles,
  sms: collectSms,
};

// ---- Formatters ----
function toCSV(rows: any[]): string {
  if (!rows.length) return "";
  const cols = Array.from(
    rows.reduce<Set<string>>((s, r) => {
      Object.keys(flatten(r)).forEach((k) => s.add(k));
      return s;
    }, new Set()),
  );
  const escape = (v: any) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = cols.join(",");
  const lines = rows.map((r) => {
    const f = flatten(r);
    return cols.map((c) => escape(f[c])).join(",");
  });
  return [header, ...lines].join("\n");
}

function flatten(obj: any, prefix = "", out: Record<string, any> = {}) {
  if (obj === null || obj === undefined) {
    if (prefix) out[prefix.slice(0, -1)] = obj;
    return out;
  }
  if (Array.isArray(obj)) {
    out[prefix.slice(0, -1) || "value"] = JSON.stringify(obj);
    return out;
  }
  if (typeof obj === "object") {
    for (const k of Object.keys(obj)) flatten(obj[k], prefix + k + ".", out);
    return out;
  }
  out[prefix.slice(0, -1)] = obj;
  return out;
}

function toTXT(category: Category, rows: any[]): string {
  if (!rows.length) return `# ${category}\n(empty)`;
  const lines: string[] = [`# ${category.toUpperCase()} — ${rows.length} items`, ""];
  for (const r of rows) {
    lines.push("----");
    for (const [k, v] of Object.entries(r)) {
      if (typeof v === "object") lines.push(`${k}: ${JSON.stringify(v)}`);
      else lines.push(`${k}: ${v ?? ""}`);
    }
  }
  return lines.join("\n");
}

function ext(format: BackupFormat) {
  return format === "json" ? "json" : format === "csv" ? "csv" : "txt";
}

function render(format: BackupFormat, category: Category, rows: any[]): string {
  if (format === "json") return JSON.stringify(rows, null, 2);
  if (format === "csv") return toCSV(rows);
  return toTXT(category, rows);
}

// ---- Backup runner ----
export type RunProgress = (p: { step: string; current: number; total: number }) => void;

export async function runBackup(opts: {
  name?: string;
  categories: Category[];
  format: BackupFormat;
  zipped: boolean;
  onProgress?: RunProgress;
}): Promise<BackupRecord> {
  await ensureDir();
  const id = uid();
  const ts = new Date();
  const stamp = ts.toISOString().replace(/[:.]/g, "-");
  const baseName = (opts.name?.trim() || `backup-${stamp}`).replace(/\s+/g, "_");
  const total = opts.categories.length + 2;
  let step = 0;
  const next = (s: string) => opts.onProgress?.({ step: s, current: ++step, total });

  const results: CollectResult[] = [];
  for (const cat of opts.categories) {
    next(`Collecting ${cat}...`);
    results.push(await COLLECTORS[cat]());
  }

  next("Encoding files...");
  const counts: Partial<Record<Category, number>> = {};
  results.forEach((r) => (counts[r.category] = r.count));

  let outUri: string;
  let sizeBytes = 0;

  if (opts.zipped) {
    const zip = new JSZip();
    for (const r of results) {
      const fname = `${r.category}.${ext(opts.format)}`;
      zip.file(fname, render(opts.format, r.category, r.data));
    }
    const manifest = {
      id,
      name: baseName,
      createdAt: ts.toISOString(),
      format: opts.format,
      categories: opts.categories,
      counts,
      issues: results.filter((r) => !r.available || r.message).map((r) => ({
        category: r.category,
        available: r.available,
        message: r.message,
      })),
      platform: Platform.OS,
    };
    zip.file("manifest.json", JSON.stringify(manifest, null, 2));
    const b64 = await zip.generateAsync({ type: "base64", compression: "DEFLATE" });
    outUri = `${BACKUP_DIR}${baseName}.zip`;
    await FileSystem.writeAsStringAsync(outUri, b64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const info = await FileSystem.getInfoAsync(outUri);
    sizeBytes = (info as any).size ?? 0;
  } else {
    // Single file fallback — combine into one text/json blob
    if (opts.format === "json") {
      const payload: any = { id, createdAt: ts.toISOString(), data: {} };
      results.forEach((r) => (payload.data[r.category] = r.data));
      outUri = `${BACKUP_DIR}${baseName}.json`;
      await FileSystem.writeAsStringAsync(outUri, JSON.stringify(payload, null, 2));
    } else {
      const parts = results.map((r) => render(opts.format, r.category, r.data));
      outUri = `${BACKUP_DIR}${baseName}.${ext(opts.format)}`;
      await FileSystem.writeAsStringAsync(outUri, parts.join("\n\n"));
    }
    const info = await FileSystem.getInfoAsync(outUri);
    sizeBytes = (info as any).size ?? 0;
  }

  next("Saving record...");
  const record: BackupRecord = {
    id,
    name: baseName,
    createdAt: ts.toISOString(),
    categories: opts.categories,
    format: opts.format,
    zipped: opts.zipped,
    fileUri: outUri,
    sizeBytes,
    counts,
  };
  return record;
}

export async function shareBackupFile(uri: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri);
  return true;
}

export async function deleteBackupFile(uri: string): Promise<void> {
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {}
}

export async function restoreNotesFromBackup(uri: string): Promise<Note[] | null> {
  try {
    if (uri.endsWith(".json")) {
      const txt = await FileSystem.readAsStringAsync(uri);
      const parsed = JSON.parse(txt);
      if (parsed?.data?.notes && Array.isArray(parsed.data.notes)) return parsed.data.notes;
    }
    return null;
  } catch {
    return null;
  }
}
