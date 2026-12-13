import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
  "text/plain",
]);

export const ALLOWED_EXTENSIONS = new Set([
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".csv",
  ".txt",
]);

export function getMaxUploadBytes(): number {
  const mb = Number(process.env.MAX_UPLOAD_SIZE_MB ?? "25");
  return (Number.isFinite(mb) && mb > 0 ? mb : 25) * 1024 * 1024;
}

export function validateUploadFile(file: {
  name: string;
  type: string;
  size: number;
}): { valid: true } | { valid: false; error: string } {
  const ext = path.extname(file.name).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: false, error: `Unsupported file extension: ${ext || "unknown"}` };
  }
  if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
    return { valid: false, error: `Unsupported MIME type: ${file.type}` };
  }
  const maxBytes = getMaxUploadBytes();
  if (file.size <= 0 || file.size > maxBytes) {
    return {
      valid: false,
      error: `File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB`,
    };
  }
  return { valid: true };
}

function getLocalStorageRoot(): string {
  const configured = process.env.LOCAL_STORAGE_PATH ?? "./storage/private";
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured);
}

function resolveSafeLocalPath(storageKey: string): string {
  const root = getLocalStorageRoot();
  const normalizedKey = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.resolve(/*turbopackIgnore: true*/ root, normalizedKey);
  if (!fullPath.startsWith(root + path.sep) && fullPath !== root) {
    throw new Error("Invalid storage key path");
  }
  return fullPath;
}

/** Directory (per company) used for files that are written but not committed yet. */
export const STAGING_DIRNAME = ".staging";

export interface StagedFile {
  /** Final key, relative to the storage root. */
  storageKey: string;
  /** Temporary key the bytes currently live at. */
  stagingKey: string;
}

function newFileKey(companyId: string, originalFilename: string) {
  const ext = path.extname(originalFilename).toLowerCase();
  const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : "";
  const uniqueName = `${crypto.randomUUID()}${safeExt}`;
  return {
    uniqueName,
    storageKey: `${companyId}/${uniqueName}`,
    stagingKey: `${companyId}/${STAGING_DIRNAME}/${uniqueName}`,
  };
}

export async function savePrivateFile(
  companyId: string,
  originalFilename: string,
  buffer: Buffer
): Promise<string> {
  const { storageKey } = newFileKey(companyId, originalFilename);
  const fullPath = resolveSafeLocalPath(storageKey);

  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
  return storageKey;
}

/**
 * Writes bytes to a per-company staging directory.
 *
 * Staged files are never referenced by the database, so a crash between
 * staging and commit leaves only garbage that `npm run storage:gc` removes.
 */
export async function stagePrivateFile(
  companyId: string,
  originalFilename: string,
  buffer: Buffer
): Promise<StagedFile> {
  const { storageKey, stagingKey } = newFileKey(companyId, originalFilename);
  const stagingPath = resolveSafeLocalPath(stagingKey);

  await fs.mkdir(path.dirname(stagingPath), { recursive: true });
  await fs.writeFile(stagingPath, buffer);

  return { storageKey, stagingKey };
}

/** Moves a staged file to its final key (rename within the same volume). */
export async function commitStagedFile(file: StagedFile): Promise<void> {
  const from = resolveSafeLocalPath(file.stagingKey);
  const to = resolveSafeLocalPath(file.storageKey);

  await fs.mkdir(path.dirname(to), { recursive: true });
  await fs.rename(from, to);
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  const fullPath = resolveSafeLocalPath(storageKey);
  return fs.readFile(fullPath);
}

export async function deletePrivateFile(storageKey: string): Promise<void> {
  try {
    const fullPath = resolveSafeLocalPath(storageKey);
    await fs.unlink(fullPath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      throw err;
    }
  }
}

/**
 * Proves the private storage root can actually be written to by creating and
 * removing a probe file. Used by the health endpoint so a read-only volume or a
 * bad LOCAL_STORAGE_PATH fails loudly instead of at the first upload.
 */
export async function checkStorageWritable(): Promise<boolean> {
  const root = getLocalStorageRoot();
  const probePath = path.join(root, `.health-${crypto.randomUUID()}`);
  try {
    await fs.mkdir(root, { recursive: true });
    await fs.writeFile(probePath, "ok");
    await fs.unlink(probePath);
    return true;
  } catch {
    return false;
  }
}
