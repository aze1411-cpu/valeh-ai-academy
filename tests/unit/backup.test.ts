// @vitest-environment node
import { expect, it, vi } from "vitest";
import { BACKUP_TABLES, type BackupFile, pack, restoreZip, unpack } from "../../src/lib/backup";
import { sha256Hex } from "../../src/lib/files";
import { unzipSync, zipSync } from "fflate";
const mock = vi.hoisted(() => ({ upload: vi.fn(), download: vi.fn(), rpc: vi.fn() }));
vi.mock("../../src/lib/supabase", () => ({ supabase: { storage: { from: () => mock }, rpc: mock.rpc } }));
it("exports and restores actual PDF bytes with integrity, no overwrites and no integration settings", async () => {
  const owner = "owner";
  const path = "owner/doc.pdf";
  const pdf = new TextEncoder().encode("%PDF-1.4\n%%EOF");
  const tables: BackupFile["tables"] = Object.fromEntries(BACKUP_TABLES.map((t) => [t, []]));
  expect(tables.integration_settings).toBeUndefined();
  tables.attachments = [{ owner_id: owner, storage_path: path, sha256: await sha256Hex(pdf) }];
  tables.certificates = [{ owner_id: owner, file_path: path }];
  const file: BackupFile = {
    format: "valeh-ai-academy-backup",
    version: 1,
    created_at: "now",
    tables,
    manifest: {},
    sha256: await sha256Hex(JSON.stringify(tables)),
  };
  const bytes = new Uint8Array(await (await pack(owner, file, { [path]: pdf })).arrayBuffer());
  expect((await unpack(owner, bytes)).files[path]).toEqual(pdf);
  await expect(unpack("other", bytes)).rejects.toThrow();
  await expect(pack(owner, file, {})).rejects.toThrow();
  await expect(pack(owner, file, { [path]: pdf, "owner/../x.pdf": pdf })).rejects.toThrow();
  const edited = unzipSync(bytes);
  edited["files/" + path][7]++;
  await expect(unpack(owner, zipSync(edited, { level: 0 }))).rejects.toThrow();
  mock.upload.mockResolvedValue({ error: null });
  mock.rpc.mockResolvedValue({ data: true });
  await restoreZip(owner, bytes);
  expect(mock.upload).toHaveBeenCalledWith(path, pdf, { contentType: "application/pdf", upsert: false });
  mock.upload.mockResolvedValue({ error: "conflict" });
  mock.download.mockResolvedValue({ data: new Blob(["different"]) });
  await expect(restoreZip(owner, bytes)).rejects.toThrow();
  expect(mock.rpc).toHaveBeenCalledTimes(1);
});
