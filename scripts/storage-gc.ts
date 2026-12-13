import "dotenv/config";
import fs from "fs/promises";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

/**
 * Storage garbage collector.
 *
 * Compares files on disk with the keys referenced by `Document` / 
 * `DocumentVersion` and reports:
 *   - orphan files: bytes on disk that no row points at (left behind by a
 *     crash between committing files and committing the DB transaction)
 *   - stale staging files: uploads staged more than 24h ago that never made it
 *     into the database
 *
 * Dry-run by default. Pass `--apply` to delete.
 */

const STAGING = ".staging";
const STAGING_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const root = path.resolve(
  process.cwd(),
  process.env.LOCAL_STORAGE_PATH ?? "./storage/private"
);

const apply = process.argv.includes("--apply");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

interface DiskFile {
  /** Path relative to the storage root, always with forward slashes. */
  key: string;
  absolutePath: string;
  size: number;
  mtimeMs: number;
}

async function walk(dir: string, base = dir): Promise<DiskFile[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: DiskFile[] = [];

  for (const entry of entries) {
    const absolutePath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(absolutePath, base)));
      continue;
    }
    const stat = await fs.stat(absolutePath);
    files.push({
      key: path.relative(base, absolutePath).split(path.sep).join("/"),
      absolutePath,
      size: stat.size,
      mtimeMs: stat.mtimeMs,
    });
  }

  return files;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function main() {
  console.log(`[storage-gc] root: ${root}`);
  console.log(`[storage-gc] mode: ${apply ? "APPLY (files will be deleted)" : "dry run"}`);

  let files: DiskFile[];
  try {
    files = await walk(root);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      console.log("[storage-gc] storage root does not exist yet. Nothing to do.");
      return;
    }
    throw error;
  }

  const [documents, versions] = await Promise.all([
    prisma.document.findMany({ select: { storageKey: true } }),
    prisma.documentVersion.findMany({ select: { storageKey: true } }),
  ]);

  const known = new Set<string>();
  for (const row of documents) known.add(row.storageKey);
  for (const row of versions) known.add(row.storageKey);

  const orphans: DiskFile[] = [];
  const staleStaging: DiskFile[] = [];
  const now = Date.now();

  for (const file of files) {
    if (path.basename(file.key).startsWith(".health-")) {
      continue;
    }

    const inStaging = file.key.split("/").includes(STAGING);
    if (inStaging) {
      if (now - file.mtimeMs > STAGING_MAX_AGE_MS) {
        staleStaging.push(file);
      }
      continue;
    }

    if (!known.has(file.key)) {
      orphans.push(file);
    }
  }

  const orphanBytes = orphans.reduce((sum, f) => sum + f.size, 0);
  const stagingBytes = staleStaging.reduce((sum, f) => sum + f.size, 0);

  console.log(
    `[storage-gc] ${files.length} file(s) on disk, ${known.size} referenced by the database`
  );
  console.log(
    `[storage-gc] orphan files: ${orphans.length} (${formatBytes(orphanBytes)})`
  );
  console.log(
    `[storage-gc] stale staging files (>24h): ${staleStaging.length} (${formatBytes(stagingBytes)})`
  );

  for (const file of [...orphans, ...staleStaging].slice(0, 50)) {
    console.log(`  - ${file.key}`);
  }
  if (orphans.length + staleStaging.length > 50) {
    console.log(`  … and ${orphans.length + staleStaging.length - 50} more`);
  }

  if (!apply) {
    if (orphans.length + staleStaging.length > 0) {
      console.log("[storage-gc] re-run with --apply to delete these files.");
    }
    return;
  }

  let deleted = 0;
  for (const file of [...orphans, ...staleStaging]) {
    try {
      await fs.unlink(file.absolutePath);
      deleted += 1;
    } catch (error) {
      console.error(`[storage-gc] failed to delete ${file.key}:`, error);
    }
  }
  console.log(`[storage-gc] deleted ${deleted} file(s).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
