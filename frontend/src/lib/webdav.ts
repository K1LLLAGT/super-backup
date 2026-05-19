/**
 * Minimal WebDAV client for backup uploads (Nextcloud / ownCloud / generic).
 *
 * Config (saved in storage):
 *   baseUrl    e.g. https://cloud.example.com/remote.php/dav/files/USER
 *   username
 *   password   (app password recommended)
 *   folder     e.g. "SuperBackup"   (created on first upload via MKCOL)
 *
 * Files are uploaded with PUT, optionally as base64-decoded binary.
 */

export type WebDAVConfig = {
  baseUrl: string;
  username: string;
  password: string;
  folder: string;
};

export type WebDAVEntry = {
  name: string;
  size: number;
  modifiedAt?: string;
  href: string;
};

function authHeader(c: WebDAVConfig): string {
  const cred = `${c.username}:${c.password}`;
  // btoa exists on web; on RN we have global atob/btoa from Hermes
  const b64 =
    typeof btoa === "function"
      ? btoa(cred)
      : // eslint-disable-next-line @typescript-eslint/no-var-requires
        Buffer.from(cred, "utf8").toString("base64");
  return `Basic ${b64}`;
}

function joinUrl(base: string, ...parts: string[]) {
  const trimmed = base.replace(/\/+$/, "");
  const tail = parts
    .map((p) => p.replace(/^\/+|\/+$/g, ""))
    .filter(Boolean)
    .map((p) => p.split("/").map(encodeURIComponent).join("/"))
    .join("/");
  return `${trimmed}/${tail}`;
}

export async function ensureFolder(c: WebDAVConfig): Promise<void> {
  const url = joinUrl(c.baseUrl, c.folder);
  const res = await fetch(url, {
    method: "MKCOL",
    headers: { Authorization: authHeader(c) },
  });
  // 201 created, 405 already exists → both fine. Anything else: throw.
  if (res.status !== 201 && res.status !== 405) {
    const txt = await res.text().catch(() => "");
    throw new Error(`MKCOL ${res.status}: ${txt || res.statusText}`);
  }
}

function b64ToBlob(b64: string, mime: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function uploadFile(
  c: WebDAVConfig,
  filename: string,
  payload: { text?: string; base64?: string; mime?: string },
): Promise<{ href: string; size: number }> {
  await ensureFolder(c);
  const url = joinUrl(c.baseUrl, c.folder, filename);
  let body: BodyInit;
  let size: number;
  const mime = payload.mime ?? "application/octet-stream";
  if (payload.base64 !== undefined) {
    const blob = b64ToBlob(payload.base64, mime);
    body = blob;
    size = blob.size;
  } else {
    body = payload.text ?? "";
    size = new Blob([body as string]).size;
  }
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: authHeader(c),
      "Content-Type": mime,
    },
    body,
  });
  if (!res.ok && res.status !== 201 && res.status !== 204) {
    const txt = await res.text().catch(() => "");
    throw new Error(`PUT ${res.status}: ${txt || res.statusText}`);
  }
  return { href: url, size };
}

export async function deleteRemote(c: WebDAVConfig, filename: string): Promise<void> {
  const url = joinUrl(c.baseUrl, c.folder, filename);
  const res = await fetch(url, {
    method: "DELETE",
    headers: { Authorization: authHeader(c) },
  });
  // 204 deleted, 404 already gone — both fine
  if (res.status !== 204 && res.status !== 404 && !res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`DELETE ${res.status}: ${txt || res.statusText}`);
  }
}

export async function testConnection(c: WebDAVConfig): Promise<{ ok: boolean; message?: string }> {
  try {
    const res = await fetch(joinUrl(c.baseUrl, c.folder), {
      method: "PROPFIND",
      headers: {
        Authorization: authHeader(c),
        Depth: "0",
      },
    });
    if (res.status === 401) return { ok: false, message: "Unauthorized — check credentials." };
    if (res.status === 207 || res.status === 200 || res.status === 404) {
      // 404 acceptable; folder will be created on first upload.
      return { ok: true };
    }
    return { ok: false, message: `Server replied ${res.status}` };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? "Network error" };
  }
}
