import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";

/**
 * M1: files are staged away from their final key and only moved into place on
 * commit, so a failed request cannot leave a database row pointing at a file
 * that was never written.
 */

let root: string;
let adapter: typeof import("../src/lib/storage/adapter");

function absolute(key: string): string {
  return path.join(root, ...key.split("/"));
}

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "company-hub-storage-"));
  process.env.LOCAL_STORAGE_PATH = root;
  adapter = await import("../src/lib/storage/adapter");
});

afterAll(async () => {
  delete process.env.LOCAL_STORAGE_PATH;
  await fs.rm(root, { recursive: true, force: true });
});

describe("private storage staging", () => {
  it("does not expose a staged file at its final key", async () => {
    const staged = await adapter.stagePrivateFile(
      "company_1",
      "invoice.pdf",
      Buffer.from("bytes")
    );

    expect(staged.storageKey).toContain("company_1/");
    expect(staged.stagingKey).toContain("company_1/.staging/");
    await expect(fs.stat(absolute(staged.storageKey))).rejects.toMatchObject({
      code: "ENOENT",
    });

    await adapter.deletePrivateFile(staged.stagingKey);
  });

  it("moves the bytes into place on commit", async () => {
    const staged = await adapter.stagePrivateFile(
      "company_1",
      "invoice.pdf",
      Buffer.from("hello")
    );

    await adapter.commitStagedFile(staged);

    await expect(fs.readFile(absolute(staged.storageKey), "utf8")).resolves.toBe(
      "hello"
    );
    await expect(fs.stat(absolute(staged.stagingKey))).rejects.toMatchObject({
      code: "ENOENT",
    });

    await adapter.deletePrivateFile(staged.storageKey);
  });

  it("strips traversal segments instead of escaping the storage root", async () => {
    // The adapter sanitizes leading "../" segments, so this resolves inside the
    // root and simply does not exist. It must never touch a real file outside.
    await expect(
      adapter.readPrivateFile("../../etc/passwd")
    ).rejects.toMatchObject({ code: "ENOENT" });
  });
});
